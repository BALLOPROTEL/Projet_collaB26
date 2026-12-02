// Collector.shop — contrôles de lecture, sans secrets ni modification de données.
// À exécuter uniquement sur un environnement de test autorisé.
// Node >= 20 : node scripts/security-smoke.mjs
const base = new URL(process.env.API_URL || "http://localhost:3000");
if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) {
  throw new Error("API_URL doit être une URL HTTP(S) sans identifiants");
}
const checks = [
  { path: "/api/catalog", status: 200, array: true },
  { path: "/api/me", status: 401 },
  { path: "/api/me", status: 401, invalid: true },
  { path: "/api/admin/stats", status: 401 },
  { path: "/api/admin/stats", status: 401, invalid: true }
];
let failures = 0;
for (const check of checks) {
  const name = check.path + (check.invalid ? " (JWT invalide)" : " (sans jeton)");
  try {
    const response = await fetch(new URL(check.path, base), {
      headers: check.invalid ? { Authorization: "Bearer invalid-demo-token" } : {},
      redirect: "manual",
      signal: globalThis.AbortSignal.timeout(10000)
    });
    let pass = response.status === check.status;
    if (check.array && pass) pass = Array.isArray(await response.json());
    if (!pass) failures++;
    console.log(`${pass ? "PASS" : "FAIL"} ${name}: HTTP ${response.status}, attendu ${check.status}`);
  } catch (error) {
    failures++;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}
process.exitCode = failures ? 1 : 0;
