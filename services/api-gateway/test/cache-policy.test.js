import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";

let gateway;
let upstream;
let origin;
const previous = {};

before(async () => {
  upstream = createServer((req, res) => {
    if (req.url === "/listings/1/photo") {
      res.writeHead(200, { "Content-Type": "image/webp" });
      res.end(Buffer.from("fixture-webp"));
      return;
    }
    const token = req.headers.authorization;
    const isPrivate = req.url === "/me" || req.url === "/admin/stats" ||
      (req.url === "/listings" && req.method === "POST");
    let status = 200;
    if (isPrivate && !token) status = 401;
    else if (req.url === "/admin/stats" && token !== "Bearer fixture-admin") status = 403;
    else if (req.method === "POST") status = 201;
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url === "/catalog" ? [] : { status }));
  });
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  const upstreamUrl = "http://127.0.0.1:" + upstream.address().port;
  const settings = { PORT: "0", LISTING_SERVICE_URL: upstreamUrl, CATALOG_SERVICE_URL: upstreamUrl };
  for (const [key, value] of Object.entries(settings)) {
    previous[key] = process.env[key];
    process.env[key] = value;
  }
  ({ server: gateway } = await import("../src/server.js"));
  if (!gateway.listening) await once(gateway, "listening");
  origin = "http://127.0.0.1:" + gateway.address().port;
});

after(async () => {
  for (const server of [gateway, upstream]) {
    if (server?.listening) {
      const closed = once(server, "close");
      server.close();
      server.closeAllConnections();
      await closed;
    }
  }
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("gateway prevents caching of account and admin responses, including denials", async () => {
  const cases = [
    ["/api/me", undefined, 401],
    ["/api/me", "fixture-user", 200],
    ["/api/admin/stats", undefined, 401],
    ["/api/admin/stats", "fixture-user", 403],
    ["/api/admin/stats", "fixture-admin", 200]
  ];
  for (const [path, token, status] of cases) {
    const response = await fetch(origin + path, { headers: token ? { Authorization: "Bearer " + token } : {} });
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "no-store");
    await response.text();
  }
});

test("gateway prevents caching of authenticated publication and malformed JSON", async () => {
  for (const [body, status] of [["{}", 201], ["{", 400]]) {
    const response = await fetch(origin + "/api/listings", {
      method: "POST",
      headers: { Authorization: "Bearer fixture-user", "Content-Type": "application/json" },
      body
    });
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "no-store");
    await response.text();
  }
});

test("gateway preserves public photo cache and leaves catalogue policy unchanged", async () => {
  const photo = await fetch(origin + "/api/listings/1/photo");
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get("cache-control"), "public, max-age=3600");
  assert.equal(photo.headers.get("content-type"), "image/webp");
  await photo.arrayBuffer();
  const catalog = await fetch(origin + "/api/catalog");
  assert.equal(catalog.status, 200);
  assert.equal(catalog.headers.get("cache-control"), null);
  assert.deepEqual(await catalog.json(), []);
});
