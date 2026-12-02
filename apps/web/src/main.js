import Keycloak from "keycloak-js";
import "./style.css";

const API_URL =
  import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? "http://localhost:8082",
  realm: "collector",
  clientId: "collector-web"
});

const state = {
  authenticated: false,
  username: null,
  roles: [],
  authReady: false
};

const app = document.querySelector("#app");

app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">C</span>
        <span>Collector.shop</span>
      </div>
      <nav class="site-nav" aria-label="Navigation principale">
        <a href="#catalogue">Catalogue</a>
        <a id="account-link" href="#account-panel" class="hidden">Mon compte</a>
        <a id="publish-link" href="#listing-panel" class="hidden">Publier une annonce</a>
      </nav>
      <div class="actions">
        <span id="user-badge" class="muted">Visiteur</span>
        <button id="login-btn" class="btn">Se connecter</button>
        <button id="logout-btn" class="btn secondary hidden">Se déconnecter</button>
      </div>
    </header>

    <main>
      <section class="hero" aria-labelledby="page-title">
        <div>
          <div class="eyebrow">Objets de collection</div>
          <h1 id="page-title">Le catalogue</h1>
        </div>
        <p>Disques, jeux, livres et autres objets à collectionner.</p>
        <div id="auth-status" class="status" role="status"></div>
      </section>

      <section id="catalogue" class="content" aria-labelledby="catalogue-title" tabindex="-1">
        <div class="section-head">
          <h2 id="catalogue-title">Objets disponibles</h2>
          <button id="refresh-btn" class="btn secondary">Actualiser</button>
        </div>

        <p id="catalog-status" class="catalog-status" role="status"></p>
        <div id="catalog" class="grid" aria-busy="false"></div>

        <div class="panels">
          <section id="account-panel" class="panel hidden" tabindex="-1">
            <h3>Espace utilisateur</h3>
            <p class="muted">
              Cette zone prouve qu'un utilisateur authentifié peut accéder à des fonctions privées.
            </p>
            <pre id="me-output">Chargement…</pre>
          </section>

          <section id="listing-panel" class="panel hidden" tabindex="-1">
            <h3>Créer une annonce</h3>
            <form id="listing-form">
              <input name="title" placeholder="Titre de l'objet" required maxlength="120" />
              <textarea name="description" placeholder="Description" required></textarea>
              <input name="price" type="number" step="0.01" min="0" placeholder="Prix en €" required />
              <label for="listing-photo">Photo (facultative)</label>
              <input id="listing-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-help" />
              <small id="photo-help" class="muted">JPG, PNG ou WebP, 10 Mo maximum. La photo est redimensionnée avant envoi.</small>
              <button class="btn" type="submit">Publier l'annonce</button>
            </form>
            <p id="listing-message" class="muted"></p>
          </section>

          <section id="admin-panel" class="panel hidden">
            <h3>Espace administration</h3>
            <p class="muted">
              Ce bloc est visible uniquement avec le rôle ADMIN.
            </p>
            <button id="admin-check-btn" class="btn">Tester l'accès admin</button>
            <pre id="admin-output">Aucun test lancé.</pre>
          </section>
        </div>
      </section>
    </main>

    <footer>
      Collector.shop
    </footer>
  </div>
`;

const elements = {
  login: document.querySelector("#login-btn"),
  logout: document.querySelector("#logout-btn"),
  badge: document.querySelector("#user-badge"),
  authStatus: document.querySelector("#auth-status"),
  catalog: document.querySelector("#catalog"),
  catalogStatus: document.querySelector("#catalog-status"),
  refresh: document.querySelector("#refresh-btn"),
  accountLink: document.querySelector("#account-link"),
  publishLink: document.querySelector("#publish-link"),
  accountPanel: document.querySelector("#account-panel"),
  listingPanel: document.querySelector("#listing-panel"),
  adminPanel: document.querySelector("#admin-panel"),
  meOutput: document.querySelector("#me-output"),
  listingForm: document.querySelector("#listing-form"),
  listingMessage: document.querySelector("#listing-message"),
  adminCheck: document.querySelector("#admin-check-btn"),
  adminOutput: document.querySelector("#admin-output")
};

function hasRole(role) {
  return state.roles.includes(role);
}

function renderSession() {
  elements.badge.textContent = state.authenticated ? state.username : "Visiteur";

  elements.login.classList.toggle("hidden", state.authenticated);
  elements.logout.classList.toggle("hidden", !state.authenticated);
  elements.accountLink.classList.toggle("hidden", !state.authenticated);
  elements.publishLink.classList.toggle("hidden", !state.authenticated);
  elements.accountPanel.classList.toggle("hidden", !state.authenticated);
  elements.listingPanel.classList.toggle("hidden", !state.authenticated);
  elements.adminPanel.classList.toggle("hidden", !hasRole("ADMIN"));

  elements.authStatus.dataset.ready = String(state.authReady);
  elements.authStatus.textContent = state.authReady
    ? ""
    : "La connexion est indisponible pour le moment.";
}

async function ensureFreshToken() {
  if (!state.authenticated) return null;
  await keycloak.updateToken(30);
  return keycloak.token;
}

async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers ?? {});
  const token = await ensureFreshToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(body.error ?? `HTTP ${response.status}`);
  }

  return body;
}

function formatPrice(value) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR"
  }).format(value);
}

let catalogRequest = 0;

function attachCatalogPhoto(card, photoUrl) {
  if (typeof photoUrl !== "string" || !/^\/api\/listings\/[A-Za-z0-9_-]+\/photo$/.test(photoUrl)) return;

  const image = document.createElement("img");
  image.className = "card-photo";
  image.alt = "";
  image.hidden = true;
  image.decoding = "async";
  image.addEventListener("load", () => { image.hidden = false; }, { once: true });
  image.addEventListener("error", () => image.remove(), { once: true });
  card.querySelector(".card-content").append(image);
  image.src = new URL(photoUrl, new URL(API_URL, window.location.href)).href;
}

async function loadCatalog() {
  const request = ++catalogRequest;
  elements.catalog.setAttribute("aria-busy", "true");
  elements.catalogStatus.textContent = "Chargement des annonces…";

  try {
    const items = await apiFetch("/catalog");
    if (request !== catalogRequest) return;
    if (!Array.isArray(items)) throw new TypeError("Invalid catalogue");

    elements.catalog.innerHTML = items.map((item) => {
      const title = escapeHtml(item.title);
      return `
        <article class="card">
          <div class="card-content">
            <div class="card-copy">
              <h3>${title}</h3>
              <p class="muted">${escapeHtml(item.description)}</p>
            </div>
          </div>
          <div class="card-footer">
            <p class="muted">Vendeur : ${escapeHtml(item.seller)}</p>
            <div class="price">${formatPrice(item.price)}</div>
          </div>
        </article>
      `;
    }).join("");

    [...elements.catalog.children].forEach((card, index) => {
      attachCatalogPhoto(card, items[index].photoUrl);
    });
    elements.catalogStatus.textContent = items.length ? "" : "Aucune annonce pour le moment.";
  } catch {
    if (request !== catalogRequest) return;
    elements.catalog.replaceChildren();
    elements.catalogStatus.textContent = "Impossible de charger les annonces. Réessaie avec le bouton Actualiser.";
  } finally {
    if (request === catalogRequest) elements.catalog.setAttribute("aria-busy", "false");
  }
}

async function loadMe() {
  if (!state.authenticated) return;
  try {
    const me = await apiFetch("/me");
    elements.meOutput.textContent = JSON.stringify(me, null, 2);
  } catch (error) {
    elements.meOutput.textContent = error.message;
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

elements.login.addEventListener("click", () => {
  keycloak.login();
});

elements.logout.addEventListener("click", () => {
  keycloak.logout({ redirectUri: window.location.origin });
});

elements.refresh.addEventListener("click", loadCatalog);

async function prepareListingPhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("Choisis un fichier JPG, PNG ou WebP de 10 Mo maximum.");
  }
  const bitmap = await window.createImageBitmap(file).catch(() => {
    throw new Error("Impossible de lire la photo sélectionnée.");
  });
  const canvas = document.createElement("canvas");
  try {
    for (const edge of [640, 480, 320, 240]) {
      const ratio = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      canvas.getContext("2d", { alpha: false }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/webp", 0.72);
      const prefix = "data:image/webp;base64,";
      if (data.startsWith(prefix) && data.length - prefix.length <= 87380) {
        return data.slice(prefix.length);
      }
    }
    throw new Error("La photo reste trop volumineuse. Essaie une autre image.");
  } finally {
    bitmap.close();
  }
}

elements.listingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  elements.listingMessage.textContent = "Publication…";

  const data = new FormData(elements.listingForm);
  const submit = elements.listingForm.querySelector("button[type=submit]");
  if (submit.disabled) return;
  submit.disabled = true;

  try {
    const file = data.get("photo");
    const photo = file.size ? await prepareListingPhoto(file) : undefined;
    await apiFetch("/listings", {
      method: "POST",
      body: JSON.stringify({
        title: data.get("title"),
        description: data.get("description"),
        price: Number(data.get("price")),
        photo
      })
    });

    const createdTitle = String(data.get("title"));
    elements.listingForm.reset();
    elements.listingMessage.textContent =
      "Annonce créée. Propagation de l'événement vers le catalogue…";

    for (let attempt = 1; attempt <= 10; attempt += 1) {
      const items = await apiFetch("/catalog");
      if (items.some((item) => item.title === createdTitle)) {
        elements.listingMessage.textContent =
          "Annonce créée et projetée dans le catalogue via RabbitMQ.";
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }

    await loadCatalog();
  } catch (error) {
    elements.listingMessage.textContent = `Erreur : ${error.message}`;
  } finally {
    submit.disabled = false;
  }
});

elements.adminCheck.addEventListener("click", async () => {
  elements.adminOutput.textContent = "Test en cours…";
  try {
    const result = await apiFetch("/admin/stats");
    elements.adminOutput.textContent = JSON.stringify(result, null, 2);
  } catch (error) {
    elements.adminOutput.textContent = error.message;
  }
});

async function boot() {
  await loadCatalog();

  try {
    state.authenticated = await keycloak.init({
      onLoad: "check-sso",
      pkceMethod: "S256",
      checkLoginIframe: false
    });
    state.authReady = true;

    if (state.authenticated) {
      state.username =
        keycloak.tokenParsed?.preferred_username ??
        keycloak.tokenParsed?.sub ??
        "Utilisateur";
      state.roles = keycloak.tokenParsed?.realm_access?.roles ?? [];
      await loadMe();
    }
  } catch (error) {
    console.error("Keycloak initialization failed:", error);
    state.authReady = false;
  }

  renderSession();
}

boot();
