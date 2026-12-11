import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";

let gateway;
let upstream;
let origin;
let reply;
let upstreamUrl;
const previous = {};

before(async () => {
  upstream = createServer((req, res) => {
    res.writeHead(reply.status, reply.headers);
    if (reply.truncate) {
      res.flushHeaders();
      res.write("partial");
      reply.onPartial?.(res);
      return;
    }
    res.end(req.method === "HEAD" ? undefined : reply.body);
  });
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  upstreamUrl = "http://127.0.0.1:" + upstream.address().port;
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

function respond(status, contentType, body) {
  reply = { status, headers: contentType ? { "Content-Type": contentType } : {}, body };
}

function assertJson(response, status) {
  assert.equal(response.status, status);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json(?:;|$)/i);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
}

test("proxy reserializes JSON values as safe JSON without altering application data", async () => {
  const values = [{ title: "<b>fixture</b> & texte" }];
  respond(200, "Application/JSON; charset=utf-8", JSON.stringify(values));
  const response = await fetch(origin + "/api/catalog");
  assertJson(response, 200);
  const raw = await response.text();
  assert.ok(!raw.includes("<") && !raw.includes(">") && !raw.includes("&"));
  assert.deepEqual(JSON.parse(raw), values);
});

test("proxy preserves valid JSON status codes including authorization denials", async () => {
  for (const [path, status] of [["/api/me", 401], ["/api/admin/stats", 403], ["/api/listings", 400]]) {
    respond(status, "application/json", '{"error":"fixture"}');
    const response = await fetch(origin + path);
    assertJson(response, status);
    assert.deepEqual(await response.json(), { error: "fixture" });
  }
  respond(201, "application/json", '{"id":1}');
  const created = await fetch(origin + "/api/listings", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assertJson(created, 201);
  assert.deepEqual(await created.json(), { id: 1 });
});

test("proxy rejects upstream HTML or unspecified media type without forwarding the document", async () => {
  for (const media of ["text/html", "text/plain", "application/xhtml+xml", "application/jsonp", undefined]) {
    respond(200, media, "<b>fixture</b>");
    const response = await fetch(origin + "/api/catalog");
    assertJson(response, 502);
    assert.deepEqual(await response.json(), { error: "Unexpected upstream content type" });
  }
});

test("proxy rejects malformed JSON without echoing upstream content", async () => {
  respond(200, "application/json", "<b>fixture</b>");
  const response = await fetch(origin + "/api/catalog");
  assertJson(response, 502);
  assert.deepEqual(await response.json(), { error: "Invalid upstream JSON" });
});

test("proxy supports HEAD and bodyless HTTP responses", async () => {
  respond(200, "application/json", "{}");
  const head = await fetch(origin + "/api/catalog", { method: "HEAD" });
  assertJson(head, 200);
  assert.equal(await head.text(), "");
  for (const status of [204, 205, 304]) {
    respond(status, undefined, undefined);
    const response = await fetch(origin + "/api/catalog");
    assert.equal(response.status, status);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(await response.text(), "");
  }
});

test("proxy preserves binary WebP cache and rejects unexpected photo formats", async () => {
  const bytes = Buffer.from("fixture-webp");
  respond(200, "image/webp", bytes);
  const response = await fetch(origin + "/api/listings/1/photo");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/webp");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("cache-control"), "public, max-age=3600");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  respond(200, "text/html", "<b>fixture</b>");
  const rejected = await fetch(origin + "/api/listings/1/photo");
  assertJson(rejected, 502);
  assert.equal(rejected.headers.get("cache-control"), null);
  assert.deepEqual(await rejected.json(), { error: "Unexpected photo format" });
});

test("proxy preserves missing photo status with a fixed JSON response", async () => {
  respond(404, "text/plain", "Not Found");
  const response = await fetch(origin + "/api/listings/1/photo");
  assertJson(response, 404);
  assert.deepEqual(await response.json(), { error: "Photo not found" });
});

test("failed upstream photo transfer never receives public cache headers", async () => {
  const originalFetch = globalThis.fetch;
  let receivedHeaders = false;
  let bodyReadStarted = false;
  let partialResponse;
  reply = {
    status: 200,
    headers: { "Content-Type": "image/webp", "Content-Length": "50" },
    truncate: true,
    onPartial(res) { partialResponse = res; }
  };
  globalThis.fetch = async (input, options) => {
    const response = await originalFetch(input, options);
    if (!String(input).startsWith(upstreamUrl + "/")) return response;
    receivedHeaders = response.status === 200 && response.headers.get("content-type") === "image/webp";
    const read = response.arrayBuffer.bind(response);
    response.arrayBuffer = async () => {
      bodyReadStarted = true;
      const pending = read();
      partialResponse.destroy();
      return pending;
    };
    return response;
  };
  try {
    const response = await fetch(origin + "/api/listings/1/photo", { signal: globalThis.AbortSignal.timeout(5000) });
    assert.equal(receivedHeaders, true);
    assert.equal(bodyReadStarted, true);
    assertJson(response, 502);
    assert.equal(response.headers.get("cache-control"), null);
    assert.deepEqual(await response.json(), { error: "Upstream service unavailable" });
  } finally {
    globalThis.fetch = originalFetch;
    partialResponse?.destroy();
  }
});
