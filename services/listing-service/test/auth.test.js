import test, { before } from "node:test";
import assert from "node:assert/strict";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { createRequireAuth, requireRole } from "../src/auth.js";

const issuer = "https://issuer.example/realms/collector";
const audience = "collector-listing-api";
let privateKey;
let otherKey;
let jwks;
let authenticate;

before(async () => {
  const pair = await generateKeyPair("RS256");
  privateKey = pair.privateKey;
  otherKey = (await generateKeyPair("RS256")).privateKey;
  jwks = createLocalJWKSet({ keys: [await exportJWK(pair.publicKey)] });
  authenticate = createRequireAuth({ issuer, audience, jwks });
});

async function token(overrides = {}, key = privateKey) {
  return new SignJWT({
    iss: issuer,
    aud: audience,
    sub: "fixture-user",
    exp: Math.floor(Date.now() / 1000) + 60,
    realm_access: { roles: ["USER"] },
    ...overrides
  }).setProtectedHeader({ alg: "RS256" }).sign(key);
}

async function request(authorization, role) {
  const req = { headers: { authorization } };
  let status = 200;
  let nextCalled = false;
  const res = {
    status(code) { status = code; return this; },
    json() { return this; }
  };
  await authenticate(req, res, () => {
    if (role) requireRole(role)(req, res, () => { nextCalled = true; });
    else nextCalled = true;
  });
  return { status, nextCalled, user: req.user };
}

test("missing or empty audience configuration fails closed", () => {
  assert.throws(() => createRequireAuth({ issuer, jwks }), /audience is required/);
  assert.throws(() => createRequireAuth({ issuer, audience: " ", jwks }), /audience is required/);
});

test("valid JWT accepts dedicated audience as string or array", async () => {
  for (const aud of [audience, ["account", audience]]) {
    const result = await request("Bearer " + await token({ aud }));
    assert.equal(result.status, 200);
    assert.equal(result.nextCalled, true);
    assert.equal(result.user.sub, "fixture-user");
  }
});

test("invalid or absent audience is rejected even with ADMIN role", async () => {
  for (const aud of ["another-api", ["account", "another-api"], undefined]) {
    const result = await request("Bearer " + await token({ aud, realm_access: { roles: ["ADMIN"] } }), "ADMIN");
    assert.equal(result.status, 401);
    assert.equal(result.nextCalled, false);
    assert.equal(result.user, undefined);
  }
});

test("invalid issuer, expiration or signature is rejected", async () => {
  const invalid = [
    await token({ iss: "https://other.example/realms/collector" }),
    await token({ exp: 1 }),
    await token({ exp: undefined }),
    await token({}, otherKey),
    "malformed"
  ];
  for (const jwt of invalid) {
    const result = await request("Bearer " + jwt);
    assert.equal(result.status, 401);
    assert.equal(result.nextCalled, false);
    assert.equal(result.user, undefined);
  }
});

test("missing bearer token or unsupported scheme is rejected", async () => {
  for (const header of [undefined, "", "Bearer", "Basic fixture"]) {
    const result = await request(header);
    assert.equal(result.status, 401);
    assert.equal(result.nextCalled, false);
  }
});

test("valid USER is denied ADMIN while valid ADMIN is allowed", async () => {
  const user = await request("Bearer " + await token(), "ADMIN");
  assert.equal(user.status, 403);
  assert.equal(user.nextCalled, false);
  const admin = await request("Bearer " + await token({ realm_access: { roles: ["USER", "ADMIN"] } }), "ADMIN");
  assert.equal(admin.status, 200);
  assert.equal(admin.nextCalled, true);
});
