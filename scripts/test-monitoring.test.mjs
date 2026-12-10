import assert from "node:assert/strict";
import { test } from "node:test";
import { runMonitoringRecipe } from "./test-monitoring.mjs";

const env = { GITHUB_ACTIONS: "true", MONITORING_RECIPE_ISOLATED: "1", MONITORING_GRAFANA_ADMIN_PASSWORD: "fixture-password" };
const targets = [
  "http://api-gateway:3000/api/health",
  "http://catalog-service:3001/health",
  "http://listing-service:3002/health",
  "http://notification-service:3003/health",
  "http://keycloak:8080/realms/collector/.well-known/openid-configuration",
  "http://web:8080/"
];

function fixture({ badCatalog = false, badProbe = false, failWhileStopped = false, retryOnce = false, duplicateProbe = false, badDatasource = false, missingRule = false } = {}) {
  let stopped = false;
  let clock = 0;
  let requests = 0;
  const evidence = new Map();
  const commands = [];
  const logs = [];
  const rows = () => targets.map((instance, index) => ({ metric: { instance }, value: [0, stopped && index === 1 ? "0" : "1"] }));
  const options = {
    env,
    createDirectory: (path, opts) => {
      assert.equal(path, "monitoring-evidence");
      assert.deepEqual(opts, { recursive: true });
    },
    writeEvidence: (path, text) => evidence.set(path, JSON.parse(text)),
    log: message => logs.push(message),
    now: () => clock,
    delay: async () => { clock += 120000; },
    execute: (binary, args, opts) => {
      assert.equal(binary, "/usr/bin/docker");
      assert.equal(opts.env.PATH, "/usr/bin:/bin");
      assert.equal(opts.timeout, 120000);
      assert.deepEqual(args.slice(0, 5), ["compose", "-f", "compose.yaml", "-f", "compose.monitoring.yaml"]);
      assert.equal(args[6], "catalog-service");
      commands.push(args[5]);
      stopped = args[5] === "stop";
    },
    request: async (target, opts) => {
      assert.ok(["127.0.0.1"].includes(target.hostname));
      assert.equal(opts.redirect, "error");
      assert.ok(opts.signal instanceof globalThis.AbortSignal);
      if (target.port === "3004") assert.equal(opts.headers.Authorization, "Basic " + Buffer.from("admin:" + env.MONITORING_GRAFANA_ADMIN_PASSWORD).toString("base64"));
      const ok = data => ({ status: 200, json: async () => data });
      const path = target.pathname;
      if (path === "/api/v1/query") {
        const expression = target.searchParams.get("query");
        if (expression.startsWith("probe_success")) {
          requests += 1;
          if (retryOnce && requests === 1) return { status: 503 };
          const result = rows();
          if (badProbe) result[0].metric.instance = "https://unexpected.invalid/";
          if (duplicateProbe) result[0].metric.instance = result[1].metric.instance;
          if (failWhileStopped && stopped) result[1].value[1] = "1";
          return ok({ status: "success", data: { result } });
        }
        const result = expression.startsWith("probe_duration") ? rows() : [{ metric: { name: "collector-catalog-service" }, value: [0, "0.5"] }];
        return ok({ status: "success", data: { result } });
      }
      if (path === "/api/dashboards/uid/collector-monitoring") return ok({ dashboard: { uid: "collector-monitoring", panels: Array.from({ length: 5 }, (_, i) => ({ title: "panel " + i })) } });
      if (path === "/api/datasources/uid/prometheus") return ok({ url: badDatasource ? "http://other:9090" : "http://prometheus:9090" });
      if (path === "/api/v1/provisioning/alert-rules/fg69fartw2680c") return ok({ uid: "fg69fartw2680c", for: "1m" });
      if (path === "/api/prometheus/grafana/api/v1/rules") {
        const rule = { name: "Collector - Service indisponible", health: "ok", state: stopped ? "firing" : "normal", alerts: stopped ? [{ labels: { service: "catalog-service" }, state: "alerting", activeAt: "fixture-time" }] : [] };
        return ok({ status: "success", data: { groups: [{ rules: missingRule ? [] : [rule] }] } });
      }
      assert.equal(path, "/api/catalog");
      return ok(badCatalog ? {} : [{ id: 1 }]);
    }
  };
  return { options, evidence, commands, logs };
}

test("all nine monitoring checks, retry and recovery", async () => {
  const { options, evidence, commands, logs } = fixture({ retryOnce: true });
  await runMonitoringRecipe(options);
  assert.deepEqual(commands, ["stop", "start"]);
  assert.equal(evidence.size, 9);
  assert.ok([...evidence.values()].every(item => item.ok));
  assert.equal(evidence.get("monitoring-evidence/05-catalog-probe-down.json").values["catalog-service:3001/health"], 0);
  assert.equal(evidence.get("monitoring-evidence/07-all-six-probes-recovered.json").values["catalog-service:3001/health"], 1);
  assert.equal(evidence.get("monitoring-evidence/09-catalog-recovered.json").entries, 1);
  assert.equal(logs.at(-1), "MONITORING RECIPE: PASS");
});

test("reject non-isolated execution before side effects", async () => {
  for (const invalid of [{}, { ...env, MONITORING_RECIPE_ISOLATED: "0" }, { ...env, MONITORING_GRAFANA_ADMIN_PASSWORD: "" }]) {
    const { options, commands, evidence } = fixture();
    await assert.rejects(runMonitoringRecipe({ ...options, env: invalid }), { name: "AssertionError" });
    assert.equal(commands.length, 0);
    assert.equal(evidence.size, 0);
  }
});

test("restart catalog in finally if outage check fails", async () => {
  const { options, evidence, commands } = fixture({ failWhileStopped: true });
  await assert.rejects(runMonitoringRecipe(options), /05-catalog-probe-down timed out/);
  assert.deepEqual(commands, ["stop", "start"]);
  assert.ok(evidence.has("monitoring-evidence/05-catalog-probe-down-failure.json"));
});

test("reject unexpected probe protocol or duplicated identities", async () => {
  for (const settings of [{ badProbe: true }, { duplicateProbe: true }]) {
    const { options, evidence, commands } = fixture(settings);
    await assert.rejects(runMonitoringRecipe(options), /01-all-six-probes-up timed out/);
    assert.equal(commands.length, 0);
    assert.ok(evidence.has("monitoring-evidence/01-all-six-probes-up-failure.json"));
  }
});

test("reject incorrect datasource and absent alert rule", async () => {
  for (const [settings, step] of [[{ badDatasource: true }, "02-grafana-provisioned"], [{ missingRule: true }, "04-alert-normal-before-outage"]]) {
    const { options, commands } = fixture(settings);
    await assert.rejects(runMonitoringRecipe(options), new RegExp(step + " timed out"));
    assert.deepEqual(commands, []);
  }
});

test("fail if catalog does not return a collection after recovery", async () => {
  const { options, commands, evidence } = fixture({ badCatalog: true });
  await assert.rejects(runMonitoringRecipe(options), /Catalogue inaccessible/);
  assert.deepEqual(commands, ["stop", "start"]);
  assert.equal(evidence.size, 8);
});
