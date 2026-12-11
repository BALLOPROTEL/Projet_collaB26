import test from "node:test";
import assert from "node:assert/strict";
import { createBootFailureHandler } from "./boot-failure.js";

function fixture() {
  const state = { authenticated: true, username: "fixture", roles: ["ADMIN"], authReady: true };
  const expected = { authenticated: false, username: null, roles: [], authReady: false };
  const errors = [];
  const report = (...args) => errors.push(args);
  return { state, expected, errors, report };
}

test("rejected startup resets the session before rendering an unavailable state", async () => {
  const { state, expected, errors, report } = fixture();
  const failure = new Error("startup fixture");
  let renders = 0;
  await Promise.reject(failure).catch(createBootFailureHandler(state, () => {
    renders++;
    assert.deepEqual(state, expected);
  }, report));
  assert.deepEqual(state, expected);
  assert.equal(renders, 1);
  assert.deepEqual(errors, [["Application initialization failed:", failure]]);
});

test("renderer failure is recorded without rejecting the startup error handler", async () => {
  const { state, expected, errors, report } = fixture();
  const failure = new Error("startup fixture");
  const renderFailure = new Error("renderer fixture");
  await Promise.reject(failure).catch(createBootFailureHandler(state, () => {
    throw renderFailure;
  }, report));
  assert.deepEqual(state, expected);
  assert.deepEqual(errors, [
    ["Application initialization failed:", failure],
    ["Session rendering failed:", renderFailure]
  ]);
});
