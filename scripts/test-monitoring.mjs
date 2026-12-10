import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

assert.equal(process.env.GITHUB_ACTIONS, "true", "Recette de panne réservée au runner GitHub Actions isolé");
assert.equal(process.env.MONITORING_RECIPE_ISOLATED, "1");
const password = process.env.MONITORING_GRAFANA_ADMIN_PASSWORD;
assert.ok(password, "Mot de passe Grafana CI requis");
const evidence = "monitoring-evidence";
mkdirSync(evidence, { recursive: true });

const prometheus = "http://127.0.0.1:9090";
const grafana = "http://127.0.0.1:3004";
const auth = { Authorization: "Basic " + Buffer.from("admin:" + password).toString("base64") };
const catalog = "http://catalog-service:3001/health";
const compareTarget = (left, right) => left.localeCompare(right, "en");
const expected = [
  "http://api-gateway:3000/api/health",
  catalog,
  "http://listing-service:3002/health",
  "http://notification-service:3003/health",
  "http://keycloak:8080/realms/collector/.well-known/openid-configuration",
  "http://web:8080/"
].sort(compareTarget);

async function json(url, headers = {}) {
  const target = new globalThis.URL(url);
  assert.ok([prometheus, grafana, "http://127.0.0.1:3000"].includes(target.origin), "Requête hors des interfaces locales de recette interdite");
  assert.equal(target.username + target.password, "", "Identifiants dans une URL interdits");
  const response = await fetch(target, { headers, redirect: "error", signal: globalThis.AbortSignal.timeout(10000) });
  assert.equal(response.status, 200, "HTTP " + response.status + " " + url);
  return response.json();
}
async function query(expression) {
  const result = await json(prometheus + "/api/v1/query?query=" + encodeURIComponent(expression));
  assert.equal(result.status, "success");
  return result.data.result;
}
async function probes() {
  const rows = await query('probe_success{job="collector-availability"}');
  return Object.fromEntries(rows.map(row => [row.metric.instance, Number(row.value[1])]));
}
async function rule() {
  const result = await json(grafana + "/api/prometheus/grafana/api/v1/rules", auth);
  assert.equal(result.status, "success");
  const rules = result.data.groups.flatMap(group => group.rules);
  const match = rules.find(item => item.name === "Collector - Service indisponible");
  assert.ok(match, "Règle Grafana provisionnée introuvable");
  return { name: match.name, health: match.health, state: match.state, alerts: (match.alerts ?? []).map(item => ({ labels: item.labels, state: item.state, activeAt: item.activeAt })) };
}
const firing = state => ["firing", "alerting"].includes(String(state).toLowerCase());
const pending = state => String(state).toLowerCase() === "pending";
const normal = value => String(value.health).toLowerCase() === "ok" && !firing(value.state) && !pending(value.state) && value.alerts.every(alert => !firing(alert.state) && !pending(alert.state));
function record(name, data) {
  writeFileSync(evidence + "/" + name + ".json", JSON.stringify({ timestamp: new Date().toISOString(), ...data }, null, 2) + "\n");
}
async function waitFor(name, check, timeout = 240000) {
  const deadline = Date.now() + timeout;
  let last = "no result";
  do {
    try {
      const result = await check();
      last = JSON.stringify(result);
      if (result.ok) {
        record(name, result);
        console.log("PASS: " + name);
        return result;
      }
    } catch (error) {
      last = error.message;
    }
    await sleep(5000);
  } while (Date.now() < deadline);
  record(name + "-failure", { last });
  throw new Error(name + " timed out: " + last);
}
function compose(...args) {
  execFileSync("/usr/bin/docker", ["compose", "-f", "compose.yaml", "-f", "compose.monitoring.yaml", ...args], {
    env: { ...process.env, PATH: "/usr/bin:/bin" },
    stdio: "inherit",
    timeout: 120000
  });
}
function allUp(values) {
  return JSON.stringify(Object.keys(values).sort(compareTarget)) === JSON.stringify(expected) && expected.every(target => values[target] === 1);
}
let stopped = false;
try {
  await waitFor("01-all-six-probes-up", async () => {
    const values = await probes();
    return { ok: allUp(values), values };
  });
  await waitFor("02-grafana-provisioned", async () => {
    const dashboard = await json(grafana + "/api/dashboards/uid/collector-monitoring", auth);
    const datasource = await json(grafana + "/api/datasources/uid/prometheus", auth);
    const provisioned = await json(grafana + "/api/v1/provisioning/alert-rules/fg69fartw2680c", auth);
    return { ok: dashboard.dashboard.uid === "collector-monitoring" && dashboard.dashboard.panels.length === 5 && datasource.url === "http://prometheus:9090" && provisioned.uid === "fg69fartw2680c" && ["1m", "1m0s", "60s"].includes(provisioned.for), panels: dashboard.dashboard.panels.map(panel => panel.title), ruleUid: provisioned.uid, pendingPeriod: provisioned.for };
  });
  await waitFor("03-dashboard-metrics", async () => {
    const cpu = await query('sum by (name) (rate(container_cpu_usage_seconds_total{name=~"collector-.+"}[5m])) * 100');
    const ram = await query('sum by (name) (container_memory_working_set_bytes{name=~"collector-.+"}) / 1024 / 1024');
    const latency = await query('probe_duration_seconds{job="collector-availability"}');
    const valid = rows => rows.some(row => row.metric.name === "collector-catalog-service" && Number.isFinite(Number(row.value[1])));
    return { ok: valid(cpu) && valid(ram) && latency.length === 6 && latency.every(row => Number.isFinite(Number(row.value[1]))), cpu, ram, latency };
  });
  await waitFor("04-alert-normal-before-outage", async () => {
    const value = await rule();
    return { ok: normal(value), rule: value };
  });
  stopped = true;
  compose("stop", "catalog-service");
  await waitFor("05-catalog-probe-down", async () => {
    const values = await probes();
    return { ok: values[catalog] === 0, values };
  });
  await waitFor("06-catalog-alert-firing", async () => {
    const value = await rule();
    return { ok: String(value.health).toLowerCase() === "ok" && value.alerts.some(alert => alert.labels.service === "catalog-service" && firing(alert.state)), rule: value };
  });
  compose("start", "catalog-service");
  stopped = false;
  await waitFor("07-all-six-probes-recovered", async () => {
    const values = await probes();
    return { ok: allUp(values), values };
  });
  await waitFor("08-alert-normal-after-recovery", async () => {
    const value = await rule();
    return { ok: normal(value), rule: value };
  });
  const result = await json("http://127.0.0.1:3000/api/catalog");
  assert.ok(Array.isArray(result), "Catalogue inaccessible après rétablissement");
  record("09-catalog-recovered", { ok: true, entries: result.length });
  console.log("MONITORING RECIPE: PASS");
} finally {
  if (stopped) compose("start", "catalog-service");
}
