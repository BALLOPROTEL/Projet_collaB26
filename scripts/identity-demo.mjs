import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL, URLSearchParams } from "node:url";
import { createRemoteJWKSet, jwtVerify } from "jose";

export const AUDIENCE = "https://collector-shop.example/identity-demo";
const HOST = "127.0.0.1";
const PORT = 8765;
const ORIGIN = "http://" + HOST + ":" + PORT;
const KEYCLOAK = "http://" + HOST + ":8086/realms/collector-identity-demo";

export function getConfig(provider, env = process.env) {
  if (provider === "keycloak") {
    return {
      provider, origin: ORIGIN, issuer: KEYCLOAK, audience: AUDIENCE,
      clientId: "collector-identity-demo",
      authorize: KEYCLOAK + "/protocol/openid-connect/auth",
      tokenEndpoint: KEYCLOAK + "/protocol/openid-connect/token",
      jwks: KEYCLOAK + "/protocol/openid-connect/certs"
    };
  }
  if (provider !== "auth0") throw new Error("Choisir keycloak ou auth0.");
  const domain = env.AUTH0_DOMAIN ?? "";
  const clientId = env.AUTH0_CLIENT_ID ?? "";
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.auth0\.com$/.test(domain) ||
      !/^[A-Za-z0-9_-]+$/.test(clientId)) {
    throw new Error("Renseigner AUTH0_DOMAIN (domaine auth0.com) et AUTH0_CLIENT_ID (client Native).");
  }
  const issuer = "https://" + domain + "/";
  return {
    provider, origin: ORIGIN, issuer, audience: AUDIENCE, clientId,
    authorize: issuer + "authorize", tokenEndpoint: issuer + "oauth/token",
    jwks: issuer + ".well-known/jwks.json"
  };
}

export function createVerifier(config, keys = createRemoteJWKSet(new URL(config.jwks))) {
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, {
      issuer: config.issuer, audience: config.audience,
      algorithms: ["RS256"], requiredClaims: ["exp", "sub"]
    });
    if ((payload.azp ?? payload.client_id) !== config.clientId ||
        typeof payload.sub !== "string" || !payload.sub) {
      throw new Error("Invalid client or subject");
    }
    if (config.provider === "keycloak" && payload.typ !== "Bearer") {
      throw new Error("Access token required");
    }
    return payload;
  };
}

export async function authorizeRequest(config, verify, authorization, path) {
  const match = /^Bearer ([^\s]+)$/.exec(authorization ?? "");
  if (!match) return 401;
  let payload;
  try {
    payload = await verify(match[1]);
  } catch {
    return 401;
  }
  const values = config.provider === "keycloak" ? payload.realm_access?.roles : payload.permissions;
  const rights = Array.isArray(values) ? values : [];
  const admin = rights.includes(config.provider === "keycloak" ? "ADMIN" : "read:admin");
  const account = config.provider === "keycloak"
    ? admin || rights.includes("USER") : rights.includes("read:account");
  return account && (path === "/account" || admin) ? 200 : 403;
}

export function buildAuthorization(config, state, verifier) {
  const url = new URL(config.authorize);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  url.search = new URLSearchParams({
    response_type: "code", client_id: config.clientId,
    redirect_uri: config.origin + "/callback", state,
    code_challenge: challenge, code_challenge_method: "S256",
    prompt: "login",
    scope: config.provider === "auth0" ? "openid read:account read:admin" : "openid"
  }).toString();
  if (config.provider === "auth0") url.searchParams.set("audience", config.audience);
  return url.toString();
}

function reply(res, status, body, type = "text/plain; charset=utf-8", location) {
  const headers = {
    "Content-Type": type, "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
  };
  if (location) headers.Location = location;
  res.writeHead(status, headers);
  res.end(body);
}

const HOME = '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Collector Identity Demo</title>' +
  '<h1>Collector Identity Demo</h1><p>Choisir le compte fictif à utiliser dans le fournisseur.</p>' +
  '<p><a href="/anonymous">Visiteur anonyme</a></p>' +
  '<p><a href="/login/user">Connexion USER</a></p><p><a href="/login/admin">Connexion ADMIN</a></p>' +
  '<p><a href="/result">Dernier résultat</a></p></html>';

export function createDemoServer(config, {
  verify = createVerifier(config), request = globalThis.fetch,
  now = Date.now, onResult = console.log
} = {}) {
  let pending;
  let lastResult;

  async function check(path, expected, token) {
    const headers = token ? { Authorization: "Bearer " + token } : {};
    const response = await request(config.origin + path, {
      headers, redirect: "error", signal: globalThis.AbortSignal.timeout(15000)
    });
    await response.text();
    return { path, expected, actual: response.status };
  }

  async function record(profile, token) {
    const isAdmin = profile === "ADMIN";
    const anonymous = profile === "ANONYME";
    const rows = [
      await check("/account", anonymous ? 401 : 200, token),
      await check("/admin", anonymous ? 401 : isAdmin ? 200 : 403, token)
    ];
    const passed = rows.every(row => row.actual === row.expected);
    lastResult = [
      config.provider + " | " + profile + " | " + (passed ? "PASS" : "FAIL"),
      ...rows.map(row => row.path + " : " + row.actual + " (attendu " + row.expected + ")")
    ].join("\n");
    onResult(lastResult);
    return passed;
  }

  async function callback(url, res) {
    const state = url.searchParams.get("state");
    if (!pending || state !== pending.state || now() > pending.expiresAt) {
      return reply(res, 400, "Etat de connexion invalide ou expire.");
    }
    const session = pending;
    pending = undefined;
    const code = url.searchParams.get("code");
    if (!code || url.searchParams.has("error")) return reply(res, 400, "Connexion refusee ou annulee.");
    const response = await request(config.tokenEndpoint, {
      method: "POST", redirect: "error", signal: globalThis.AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code", client_id: config.clientId,
        code, code_verifier: session.verifier, redirect_uri: config.origin + "/callback"
      })
    });
    if (!response.ok) return reply(res, 502, "Echange du code refuse par le fournisseur.");
    const data = await response.json();
    if (typeof data.access_token !== "string" || data.token_type?.toLowerCase() !== "bearer") {
      return reply(res, 502, "Jeton d'acces absent ou invalide.");
    }
    await record(session.profile, data.access_token);
    return reply(res, 303, "Voir le resultat.", undefined, "/result");
  }

  async function handle(req, res) {
    // Serveur de démonstration local : ne pas accepter de Host arbitraire.
    if (req.headers.host !== new URL(config.origin).host) return reply(res, 400, "Host invalide.");
    const url = new URL(req.url, config.origin);
    if (url.origin !== config.origin) return reply(res, 400, "Origine invalide.");
    if (req.method !== "GET") return reply(res, 405, "Methode non autorisee.");
    const path = url.pathname;
    if (path === "/") return reply(res, 200, HOME, "text/html; charset=utf-8");
    if (path === "/account" || path === "/admin") {
      const status = await authorizeRequest(config, verify, req.headers.authorization, path);
      return reply(res, status, status === 200 ? "Autorise" : status === 401 ? "Non authentifie" : "Interdit");
    }
    if (path === "/anonymous") {
      const passed = await record("ANONYME");
      return reply(res, passed ? 200 : 409, lastResult);
    }
    if (path === "/result") return reply(res, lastResult ? 200 : 404, lastResult ?? "Aucun resultat.");
    if (path === "/login/user" || path === "/login/admin") {
      const state = randomBytes(32).toString("base64url");
      const verifier = randomBytes(32).toString("base64url");
      pending = { state, verifier, profile: path === "/login/user" ? "USER" : "ADMIN",
        expiresAt: now() + 300000 };
      return reply(res, 302, "Connexion au fournisseur.", undefined, buildAuthorization(config, state, verifier));
    }
    if (path === "/callback") return callback(url, res);
    return reply(res, 404, "Ressource inconnue.");
  }

  return createServer((req, res) => {
    handle(req, res).catch(() => {
      // Ne jamais journaliser une URL de callback, un code ou un jeton.
      if (!res.headersSent) reply(res, 502, "Erreur de la recette ou du fournisseur.");
      else res.end();
    });
  });
}

export function startDemo(provider, env = process.env) {
  const config = getConfig(provider, env);
  const server = createDemoServer(config);
  server.listen(PORT, HOST, () => console.log("Ouvrir " + config.origin + " | " + provider));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    startDemo(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
