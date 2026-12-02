const apiUrl = new URL(process.env.API_URL ?? "http://localhost:3000");
const catalogUrl = new URL(process.env.CATALOG_URL ?? "http://localhost:3001");
const keycloakUrl = new URL(process.env.KEYCLOAK_URL ?? "http://localhost:8082");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function json(response, label) {
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`${label}: réponse JSON invalide: ${text}`);
  }
  return body;
}

async function getCatalog() {
  const response = await fetch(new URL("/catalog", catalogUrl));
  assert(response.ok, `Catalog HTTP ${response.status}`);
  const body = await json(response, "catalog");
  assert(Array.isArray(body), "Le catalogue doit être un tableau");
  return {
    cache: response.headers.get("x-cache"),
    body
  };
}

async function tokenForUser() {
  const params = new globalThis.URLSearchParams({
    client_id: "collector-web",
    grant_type: "password",
    username: "user1",
    password: "User123!"
  });

  const response = await fetch(
    new URL("/realms/collector/protocol/openid-connect/token", keycloakUrl),
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: params
    }
  );

  assert(response.ok, `Keycloak HTTP ${response.status}`);
  const body = await json(response, "keycloak");
  assert(body.access_token, "Token USER absent");
  return body.access_token;
}

console.log("=== Redis cache targeted test ===");

await getCatalog();
const warmed = await getCatalog();
assert(warmed.cache === "HIT", `Cache attendu HIT après warmup, reçu ${warmed.cache}`);
console.log("PASS: cache warm -> HIT");

const token = await tokenForUser();
const title = `Redis invalidation ${Date.now()}`;

const createdResponse = await fetch(new URL("/api/listings", apiUrl), {
  method: "POST",
  headers: {
    authorization: `Bearer ${token}`,
    "content-type": "application/json"
  },
  body: JSON.stringify({
    title,
    description: "Annonce créée pour vérifier l'invalidation Redis",
    price: 19.99
  })
});

assert(createdResponse.status === 201, `Création listing HTTP ${createdResponse.status}`);
const created = await json(createdResponse, "listing");
assert(created.event === "listing.created", "Événement listing.created absent");
console.log("PASS: listing.created publié");

let invalidated = false;
for (let attempt = 1; attempt <= 40; attempt += 1) {
  const state = await getCatalog();
  const contains = state.body.some((item) => item.title === title);

  if (state.cache === "MISS" && contains) {
    invalidated = true;
    console.log(`PASS: invalidation Redis observée au poll ${attempt} -> MISS`);
    break;
  }

  await new Promise((resolve) => setTimeout(resolve, 500));
}

assert(invalidated, "Cache non invalidé après listing.created");

const cachedAgain = await getCatalog();
assert(cachedAgain.cache === "HIT", `Cache attendu HIT après remplissage, reçu ${cachedAgain.cache}`);
assert(cachedAgain.body.some((item) => item.title === title), "Nouvelle annonce absente du cache");
console.log("PASS: MISS -> nouveau cache -> HIT");
console.log("REDIS CACHE TEST: PASS");
