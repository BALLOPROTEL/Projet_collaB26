import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./security-smoke.mjs", import.meta.url));

async function runSmoke(apiUrl) {
  const child = spawn(process.execPath, [script], {
    env: { ...process.env, API_URL: apiUrl },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", chunk => { stdout += chunk; });
  child.stderr.on("data", chunk => { stderr += chunk; });
  const [code] = await once(child, "close");
  return { code, stdout, stderr };
}

async function fixture(t, options = {}) {
  const server = createServer((req, res) => {
    if (req.url === "/api/catalog") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(options.badCatalog ? "{}" : "[]");
      return;
    }
    if (options.disconnect) {
      req.socket.destroy();
      return;
    }
    res.writeHead(options.badStatus ? 200 : 401, options.missingHeader ? {} : { "Cache-Control": "no-store" });
    res.end("{}");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    const closed = once(server, "close");
    server.close();
    server.closeAllConnections();
    await closed;
  });
  return "http://127.0.0.1:" + server.address().port;
}

test("security smoke accepts only expected statuses and no-store", async t => {
  const result = await runSmoke(await fixture(t));
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout.match(/^PASS /gm)?.length, 5);
  assert.equal(result.stdout.match(/Cache-Control: no-store/g)?.length, 4);
});

test("security smoke fails when private cache header is missing", async t => {
  const result = await runSmoke(await fixture(t, { missingHeader: true }));
  assert.equal(result.code, 1);
  assert.equal(result.stdout.match(/^FAIL /gm)?.length, 4);
  assert.match(result.stdout, /Cache-Control: null/);
});

test("security smoke fails on incorrect status or catalogue shape", async t => {
  const result = await runSmoke(await fixture(t, { badStatus: true, badCatalog: true }));
  assert.equal(result.code, 1);
  assert.equal(result.stdout.match(/^FAIL /gm)?.length, 5);
});

test("security smoke fails on connection errors", async t => {
  const result = await runSmoke(await fixture(t, { disconnect: true }));
  assert.equal(result.code, 1);
  assert.equal(result.stderr.match(/^FAIL /gm)?.length, 4);
});

test("security smoke rejects URLs containing credentials or non-HTTP schemes", async () => {
  for (const url of ["ftp://127.0.0.1", "http://fixture:fixture@127.0.0.1"]) {
    const result = await runSmoke(url);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /API_URL doit être une URL HTTP/);
  }
});
