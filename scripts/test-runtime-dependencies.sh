#!/usr/bin/env bash
set -euo pipefail
for service in api-gateway catalog-service listing-service notification-service; do
  image="$(docker compose images -q "$service")"
  [[ -n "$image" ]]
  docker run --rm --entrypoint node "$image" --input-type=commonjs -e '
    const assert = require("node:assert/strict");
    const fs = require("node:fs");
    const path = require("node:path");
    const service = process.argv[1];
    const dir = path.join("/app/services", service);
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    for (const dep of Object.keys(manifest.dependencies)) require.resolve(dep, { paths: [dir] });
    for (const dep of ["c8", "eslint", "@playwright/test", "vite"]) {
      assert.throws(() => require.resolve(dep, { paths: [dir] }), { code: "MODULE_NOT_FOUND" });
    }
    assert.ok(!fs.existsSync("/app/package-lock.json"));
    console.log("PASS runtime dependencies:", service);
  ' "$service"
done
