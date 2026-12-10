import assert from "node:assert/strict";
import { once } from "node:events";
import { get as httpGet } from "node:http";
import { test, before } from "node:test";
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from "jose";
import { getConfig, createVerifier, authorizeRequest, buildAuthorization, createDemoServer } from "./identity-demo.mjs";

const configs = [
  getConfig("keycloak"),
  getConfig("auth0", { AUTH0_DOMAIN: "tenant.example.auth0.com", AUTH0_CLIENT_ID: "native-demo" })
];
let privateKey;
let keys;
before(async () => {
  const pair = await generateKeyPair("RS256");
  privateKey = pair.privateKey;
  keys = createLocalJWKSet({ keys: [await exportJWK(pair.publicKey)] });
});

async function signed(config, rights, overrides = {}, key = privateKey) {
  const claim = config.provider === "keycloak" ? { realm_access: { roles: rights }, typ: "Bearer" } :
    { permissions: rights };
  return new SignJWT({
    ...claim, iss: config.issuer, aud: config.audience, sub: "fixture-user",
    azp: config.clientId, exp: Math.floor(Date.now() / 1000) + 60, ...overrides
  }).setProtectedHeader({ alg: "RS256" }).sign(key);
}

test("configuration explicite et refus des domaines ou clients non valides", () => {
  assert.throws(() => getConfig("unknown"));
  for (const domain of ["http://tenant.auth0.com", "tenant.auth0.com.evil.example", "127.0.0.1", ""]) {
    assert.throws(() => getConfig("auth0", { AUTH0_DOMAIN: domain, AUTH0_CLIENT_ID: "native-demo" }));
  }
  assert.throws(() => getConfig("auth0", { AUTH0_DOMAIN: "tenant.auth0.com", AUTH0_CLIENT_ID: "bad id" }));
  assert.equal(configs[0].clientId, "collector-identity-demo");
  assert.equal(configs[1].issuer, "https://tenant.example.auth0.com/");
});

for (const config of configs) {
  test(config.provider + " : matrice 401/403/200 et validation cryptographique", async () => {
    const verify = createVerifier(config, keys);
    const user = config.provider === "keycloak" ? ["USER"] : ["read:account"];
    const admin = config.provider === "keycloak" ? ["USER", "ADMIN"] : ["read:account", "read:admin"];
    const check = (token, path) => authorizeRequest(config, verify, token ? "Bearer " + token : undefined, path);
    for (const path of ["/account", "/admin"]) assert.equal(await check(undefined, path), 401);
    const userToken = await signed(config, user);
    const adminToken = await signed(config, admin);
    assert.equal(await check(userToken, "/account"), 200);
    assert.equal(await check(userToken, "/admin"), 403);
    assert.equal(await check(adminToken, "/account"), 200);
    assert.equal(await check(adminToken, "/admin"), 200);
    assert.equal(await check(await signed(config, []), "/account"), 403);
    assert.equal(await check(await signed(config, null), "/admin"), 403);
    const wrongKey = (await generateKeyPair("RS256")).privateKey;
    const invalid = [
      "not-a-jwt",
      await signed(config, admin, { exp: 1 }),
      await signed(config, admin, { exp: undefined }),
      await signed(config, admin, { iss: configs.find(c => c !== config).issuer }),
      await signed(config, admin, { aud: "wrong-audience" }),
      await signed(config, admin, { azp: "other-client" }),
      await signed(config, admin, { sub: "" }),
      await signed(config, admin, { sub: undefined }),
      await signed(config, admin, {}, wrongKey)
    ];
    if (config.provider === "keycloak") invalid.push(await signed(config, admin, { typ: "ID" }));
    for (const token of invalid) assert.equal(await check(token, "/admin"), 401);
  });

  test(config.provider + " : PKCE S256, callback et audience", () => {
    const url = new URL(buildAuthorization(config, "fixture-state", "fixture-verifier"));
    assert.equal(url.searchParams.get("state"), "fixture-state");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(url.searchParams.get("code_challenge").length, 43);
    assert.equal(url.searchParams.get("redirect_uri"), config.origin + "/callback");
    assert.equal(url.searchParams.get("prompt"), "login");
    assert.equal(url.searchParams.get("audience"), config.provider === "auth0" ? config.audience : null);
    assert.ok(!url.searchParams.has("client_secret"));
  });
}

test("serveur HTTP : routes réelles, état PKCE à usage unique et résultats sans jetons", async t => {
  const config = { ...configs[1] };
  const verify = createVerifier(config, keys);
  let clock = 0;
  let mode = "user";
  const logs = [];
  const userToken = await signed(config, ["read:account"]);
  const adminToken = await signed(config, ["read:account", "read:admin"]);
  const request = async (url, opts) => {
    if (url !== config.tokenEndpoint) return globalThis.fetch(url, opts);
    assert.equal(opts.body.get("grant_type"), "authorization_code");
    assert.equal(opts.body.get("code_verifier").length, 43);
    assert.equal(opts.body.get("redirect_uri"), config.origin + "/callback");
    assert.ok(!opts.body.has("client_secret"));
    if (mode === "network") throw new Error("fixture");
    if (mode === "rejected") return { ok: false };
    return { ok: true, json: async () => mode === "missing" ? {} :
      { token_type: "Bearer", access_token: mode === "admin" ? adminToken : userToken } };
  };
  const server = createDemoServer(config, { verify, request, now: () => clock, onResult: x => logs.push(x) });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  config.origin = "http://127.0.0.1:" + server.address().port;
  const get = (path, opts = {}) => globalThis.fetch(config.origin + path, { redirect: "manual", ...opts });
  const start = async path => {
    const response = await get(path);
    assert.equal(response.status, 302);
    return new URL(response.headers.get("location")).searchParams.get("state");
  };
  const callback = state => get("/callback?state=" + state + "&code=fixture-code");
  assert.equal((await get("/")).status, 200);
  assert.equal((await get("/result")).status, 404);
  assert.equal((await get("/missing")).status, 404);
  assert.equal((await get("/", { method: "POST" })).status, 405);
  // fetch normalise Host : utiliser le client HTTP bas niveau pour le test de sécurité.
  const rawStatus = (path, host) => new Promise((resolve, reject) => {
    const req = httpGet(config.origin, { path, headers: { Host: host }, timeout: 5000 }, res => {
      res.resume();
      res.once("end", () => resolve(res.statusCode));
      res.once("error", reject);
    });
    req.once("error", reject);
    req.once("timeout", () => req.destroy(new Error("Fixture HTTP timeout")));
  });
  const expectedHost = new URL(config.origin).host;
  assert.equal(await rawStatus("/", expectedHost), 200);
  assert.equal(await rawStatus("/", "untrusted.example"), 400);
  assert.equal(await rawStatus("https://untrusted.example/", expectedHost), 400);
  assert.equal((await get("/account")).status, 401);
  assert.equal((await get("/admin")).status, 401);
  assert.equal((await get("/anonymous")).status, 200);
  assert.match(logs.at(-1), /ANONYME \| PASS/);
  let state = await start("/login/user");
  assert.equal((await callback("wrong-state")).status, 400);
  assert.equal((await callback(state)).status, 303);
  assert.match(await (await get("/result")).text(), /USER \| PASS/);
  assert.equal((await callback(state)).status, 400);
  mode = "admin";
  state = await start("/login/admin");
  assert.equal((await callback(state)).status, 303);
  assert.match(await (await get("/result")).text(), /ADMIN \| PASS/);
  state = await start("/login/user");
  assert.equal((await callback(state)).status, 303);
  assert.match(await (await get("/result")).text(), /USER \| FAIL/);
  state = await start("/login/user");
  assert.equal((await get("/callback?state=" + state + "&error=access_denied")).status, 400);
  state = await start("/login/user");
  assert.equal((await get("/callback?state=" + state)).status, 400);
  state = await start("/login/user");
  clock += 300001;
  assert.equal((await callback(state)).status, 400);
  for (const failure of ["rejected", "missing", "network"]) {
    mode = failure;
    state = await start("/login/user");
    assert.equal((await callback(state)).status, 502);
  }
  assert.equal(logs.length, 4);
  assert.ok(logs.every(log => !log.includes(userToken) && !log.includes(adminToken) && !log.includes("fixture-code")));
});
