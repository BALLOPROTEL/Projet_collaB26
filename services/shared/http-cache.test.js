import test from "node:test";
import assert from "node:assert/strict";
import { noStore } from "./http-cache.js";

test("private cache middleware sets no-store before continuing", () => {
  const headers = new Map();
  let called = false;
  noStore({}, {
    setHeader(name, value) { headers.set(name, value); }
  }, () => {
    assert.equal(headers.get("Cache-Control"), "no-store");
    called = true;
  });
  assert.equal(called, true);
});
