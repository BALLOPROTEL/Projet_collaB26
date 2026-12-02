import Keycloak from "keycloak-js";
import { escapeHtml, formatPrice, friendlyRoles } from "./ui-utils.js";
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
    <a class="skip-link" href="#catalogue">Aller au catalogue</a>

    <header class="topbar">
      <a class="brand" href="#top" aria-label="Collector.shop — accueil">
        <span class="brand-mark" aria-hidden="true">C</span>
        <span class="brand-lockup">
          <strong class="brand-name">Collector.shop</strong>
          <span class="brand-tagline">Objets choisis, histoires partagées</span>
        </span>
      </a>

      <nav class="site-nav" aria-label="Navigation principale">
        <a href="#catalogue">Catalogue</a>
      </nav>

      <div class="actions">
        <button id="login-btn" class="btn btn-primary">Se connecter</button>

        <div id="profile-menu-wrap" class="profile-menu-wrap hidden">
          <button
            id="profile-trigger"
            class="profile-trigger"
            type="button"
            aria-haspopup="menu"
            aria-expanded="false"
            aria-controls="profile-menu"
          >
            <span id="profile-trigger-avatar" class="profile-trigger-avatar" aria-hidden="true">U</span>
            <span id="profile-trigger-label" class="profile-trigger-label">Mon profil</span>
            <span class="profile-trigger-chevron" aria-hidden="true">⌄</span>
          </button>

          <div id="profile-menu" class="profile-menu hidden" role="menu" aria-label="Menu du profil">
            <div class="profile-menu-header">
              <span class="profile-menu-overline">Compte connecté</span>
              <strong id="profile-menu-username">Utilisateur</strong>
            </div>

            <a href="#account-panel" role="menuitem">Mon profil</a>
            <a href="#listing-panel" role="menuitem">Publier une annonce</a>
            <a id="profile-admin-link" href="#admin-panel" class="hidden" role="menuitem">Administration</a>

            <div class="profile-menu-separator" aria-hidden="true"></div>
            <button id="profile-logout" type="button" role="menuitem">Se déconnecter</button>
          </div>
        </div>
      </div>
    </header>

    <main id="top">
      <section class="hero" aria-labelledby="page-title">
        <div class="hero-copy">
          <div class="eyebrow">Marketplace de collection</div>
          <h1 id="page-title">Des pièces qui méritent une deuxième histoire.</h1>
          <p>
            Collector.shop rassemble des objets singuliers proposés par la communauté,
            avec une expérience simple pour découvrir, publier et transmettre.
          </p>

          <div class="hero-actions">
            <a class="btn btn-primary" href="#catalogue">Explorer le catalogue</a>
            <a id="hero-publish-link" class="btn btn-link hidden" href="#listing-panel">Publier un objet</a>
          </div>

          <div id="auth-status" class="status" role="status"></div>
        </div>

        <aside class="hero-art" aria-hidden="true">
          <div class="hero-art-ring hero-art-ring-large"></div>
          <div class="hero-art-ring hero-art-ring-small"></div>
          <div class="hero-art-card hero-art-card-main">
            <span class="hero-art-label">Collector</span>
            <strong>C</strong>
            <small>shop</small>
          </div>
          <div class="hero-art-card hero-art-card-side">
            <span>collect</span>
            <span>share</span>
            <span>rediscover</span>
          </div>
        </aside>
      </section>

      <section id="catalogue" class="content catalogue-section" aria-labelledby="catalogue-title" tabindex="-1">
        <div class="section-head">
          <div>
            <div class="eyebrow">Sélection actuelle</div>
            <h2 id="catalogue-title">Objets disponibles</h2>
            <p class="section-lead">Une vitrine claire, sans bruit visuel, centrée sur chaque pièce.</p>
          </div>

          <div class="section-tools">
            <span id="catalog-count" class="catalog-count" aria-live="polite"></span>
            <button id="refresh-btn" class="btn btn-ghost">Actualiser</button>
          </div>
        </div>

        <p id="catalog-status" class="catalog-status" role="status"></p>
        <div id="catalog" class="grid" aria-busy="false"></div>

        <div class="private-area">
          <aside id="account-panel" class="panel account-panel hidden" tabindex="-1" aria-labelledby="account-title">
            <div class="account-kicker">Espace personnel</div>
            <div class="panel-heading">
              <div>
                <div class="eyebrow">Mon compte</div>
                <h3 id="account-title">Votre profil</h3>
              </div>
              <span class="panel-state">En ligne</span>
            </div>
            <div id="me-output" class="account-summary" aria-live="polite">
              <p class="muted">Chargement de votre profil…</p>
            </div>
            <a class="account-shortcut" href="#listing-panel">Publier un nouvel objet <span aria-hidden="true">→</span></a>
          </aside>

          <section id="listing-panel" class="panel listing-panel hidden" tabindex="-1" aria-labelledby="listing-title">
            <div class="panel-heading listing-heading">
              <div>
                <div class="eyebrow">Nouvelle annonce</div>
                <h3 id="listing-title">Mettre un objet en ligne</h3>
                <p class="panel-intro">Quelques informations suffisent. La photo reste facultative.</p>
              </div>
              <span class="form-step">01 / Publication</span>
            </div>

            <form id="listing-form" class="listing-form">
              <div class="field">
                <label for="listing-title-input">Titre de l’objet</label>
                <input id="listing-title-input" name="title" placeholder="Titre de l'objet" required maxlength="120" autocomplete="off" />
                <small>Ex. édition limitée, pressage original, figurine vintage…</small>
              </div>

              <div class="field">
                <label for="listing-description">Description</label>
                <textarea id="listing-description" name="description" placeholder="Description" required></textarea>
                <small>État, édition, particularité ou détail utile à l’acheteur.</small>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="listing-price">Prix</label>
                  <div class="price-input">
                    <input id="listing-price" name="price" type="number" step="0.01" min="0" placeholder="Prix en €" required inputmode="decimal" />
                    <span aria-hidden="true">€</span>
                  </div>
                </div>

                <div class="field">
                  <label for="listing-photo">Photo <span class="optional">(facultative)</span></label>
                  <input id="listing-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-help" />
                  <small id="photo-help">JPG, PNG ou WebP · 10 Mo maximum.</small>
                </div>
              </div>

              <div class="form-submit">
                <p id="listing-message" class="form-message" role="status" aria-live="polite"></p>
                <button class="btn btn-primary" type="submit">Publier l'annonce</button>
              </div>
            </form>
          </section>

          <section id="admin-panel" class="panel admin-panel hidden" aria-labelledby="admin-title">
            <div class="panel-heading admin-heading">
              <div>
                <div class="eyebrow">Administration</div>
                <h3 id="admin-title">Vue d’ensemble</h3>
                <p class="panel-intro">Consultez les annonces publiées et gardez une vue simple sur l’activité du catalogue.</p>
              </div>
              <button id="admin-check-btn" class="btn btn-ghost">Actualiser</button>
            </div>
            <div id="admin-output" class="admin-summary" aria-live="polite">
              <p class="muted">Les statistiques seront affichées ici.</p>
            </div>
          </section>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="footer-main">
        <div class="footer-brand-block">
          <div class="footer-brand-row">
            <span class="brand-mark brand-mark-footer" aria-hidden="true">C</span>
            <strong>Collector.shop</strong>
          </div>
          <p>Une marketplace sobre pour donner une nouvelle vie aux objets que l’on choisit de garder, vendre ou transmettre.</p>
        </div>

        <nav class="footer-nav" aria-label="Navigation de pied de page">
          <span>Navigation</span>
          <a href="#catalogue">Catalogue</a>
          <a id="footer-account-link" href="#account-panel" class="hidden">Mon compte</a>
          <a id="footer-publish-link" href="#listing-panel" class="hidden">Publier une annonce</a>
        </nav>

        <div class="footer-note">
          <span>Collector.shop</span>
          <p>Objets de collection · vente entre membres · expérience simple.</p>
        </div>
      </div>

      <div class="footer-bottom">
        <span>Collector.shop</span>
        <span>Conçu pour mettre les objets au premier plan.</span>
      </div>
    </footer>
  </div>
`

const elements = {
  login: document.querySelector("#login-btn"),
  profileMenuWrap: document.querySelector("#profile-menu-wrap"),
  profileTrigger: document.querySelector("#profile-trigger"),
  profileTriggerAvatar: document.querySelector("#profile-trigger-avatar"),
  profileTriggerLabel: document.querySelector("#profile-trigger-label"),
  profileMenu: document.querySelector("#profile-menu"),
  profileMenuUsername: document.querySelector("#profile-menu-username"),
  profileAdminLink: document.querySelector("#profile-admin-link"),
  profileLogout: document.querySelector("#profile-logout"),
  authStatus: document.querySelector("#auth-status"),
  catalog: document.querySelector("#catalog"),
  catalogStatus: document.querySelector("#catalog-status"),
  catalogCount: document.querySelector("#catalog-count"),
  refresh: document.querySelector("#refresh-btn"),
  heroPublishLink: document.querySelector("#hero-publish-link"),
  footerAccountLink: document.querySelector("#footer-account-link"),
  footerPublishLink: document.querySelector("#footer-publish-link"),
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

function setProfileMenu(open) {
  const shouldOpen = Boolean(open && state.authenticated);
  elements.profileMenu.classList.toggle("hidden", !shouldOpen);
  elements.profileTrigger.setAttribute("aria-expanded", String(shouldOpen));
}

function renderSession() {
  elements.login.classList.toggle("hidden", state.authenticated);
  elements.profileMenuWrap.classList.toggle("hidden", !state.authenticated);

  if (state.authenticated) {
    const username = state.username ?? "Utilisateur";
    elements.profileTriggerLabel.textContent = username;
    elements.profileMenuUsername.textContent = username;
    elements.profileTriggerAvatar.textContent = username.slice(0, 1).toUpperCase();
    elements.profileTrigger.setAttribute("aria-label", `Ouvrir le menu de ${username}`);
  } else {
    setProfileMenu(false);
  }

  elements.profileAdminLink.classList.toggle("hidden", !hasRole("ADMIN"));
  elements.heroPublishLink.classList.toggle("hidden", !state.authenticated);
  elements.footerAccountLink.classList.toggle("hidden", !state.authenticated);
  elements.footerPublishLink.classList.toggle("hidden", !state.authenticated);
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


let catalogRequest = 0;

function attachCatalogPhoto(card, photoUrl, title) {
  if (typeof photoUrl !== "string" || !/^\/api\/listings\/[A-Za-z0-9_-]+\/photo$/.test(photoUrl)) return;

  const image = document.createElement("img");
  image.className = "card-photo";
  image.alt = `Photo de ${title}`;
  image.decoding = "async";
  image.addEventListener("load", () => {
    card.classList.add("has-photo");
    card.prepend(image);
  }, { once: true });
  image.addEventListener("error", () => image.remove(), { once: true });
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
          <div class="card-body">
            <p class="card-seller">Proposé par ${escapeHtml(item.seller)}</p>
            <h3>${title}</h3>
            <p class="card-description">${escapeHtml(item.description)}</p>
            <div class="card-footer">
              <span class="price-label">Prix</span>
              <div class="price">${formatPrice(item.price)}</div>
            </div>
          </div>
        </article>
      `;
    }).join("");

    [...elements.catalog.children].forEach((card, index) => {
      attachCatalogPhoto(card, items[index].photoUrl, items[index].title);
    });
    elements.catalogCount.textContent = items.length
      ? `${items.length} annonce${items.length > 1 ? "s" : ""}`
      : "";
    elements.catalogStatus.textContent = items.length ? "" : "Aucune annonce pour le moment.";
  } catch {
    if (request !== catalogRequest) return;
    elements.catalog.replaceChildren();
    elements.catalogCount.textContent = "";
    elements.catalogStatus.textContent = "Impossible de charger les annonces. Réessaie avec le bouton Actualiser.";
  } finally {
    if (request === catalogRequest) elements.catalog.setAttribute("aria-busy", "false");
  }
}


async function loadMe() {
  if (!state.authenticated) return;
  try {
    const me = await apiFetch("/me");
    const username = escapeHtml(me.username ?? state.username ?? "Utilisateur");
    const roles = friendlyRoles(Array.isArray(me.roles) ? me.roles : []);
    const initial = escapeHtml(String(me.username ?? state.username ?? "U").slice(0, 1).toUpperCase());

    elements.meOutput.innerHTML = `
      <div class="profile-avatar" aria-hidden="true">${initial}</div>
      <div class="profile-copy">
        <p class="profile-label">Connecté en tant que</p>
        <strong class="profile-name">${username}</strong>
        <div class="role-list" aria-label="Rôles du compte">
          ${roles.map((role) => `<span class="role-badge">${escapeHtml(role)}</span>`).join("")}
        </div>
      </div>
    `;
  } catch {
    elements.meOutput.innerHTML =
      '<p class="form-message is-error">Impossible de charger les informations du compte.</p>';
  }
}


elements.login.addEventListener("click", () => {
  keycloak.login();
});

function getProfileMenuItems() {
  return [...elements.profileMenu.querySelectorAll('[role="menuitem"]')]
    .filter((item) => !item.classList.contains("hidden"));
}

elements.profileTrigger.addEventListener("click", (event) => {
  event.stopPropagation();
  const open = elements.profileTrigger.getAttribute("aria-expanded") !== "true";
  setProfileMenu(open);
});

elements.profileTrigger.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowDown") return;
  event.preventDefault();
  setProfileMenu(true);
  getProfileMenuItems()[0]?.focus();
});

elements.profileMenu.addEventListener("click", (event) => {
  const target = event.target.closest("a, button");
  if (target) setProfileMenu(false);
});

elements.profileMenu.addEventListener("keydown", (event) => {
  const items = getProfileMenuItems();
  if (!items.length) return;

  const current = Math.max(0, items.indexOf(document.activeElement));
  let next = current;

  if (event.key === "ArrowDown") next = (current + 1) % items.length;
  else if (event.key === "ArrowUp") next = (current - 1 + items.length) % items.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = items.length - 1;
  else return;

  event.preventDefault();
  items[next].focus();
});

elements.profileLogout.addEventListener("click", () => {
  keycloak.logout({ redirectUri: window.location.origin });
});

document.addEventListener("click", (event) => {
  if (!elements.profileMenuWrap.contains(event.target)) {
    setProfileMenu(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && elements.profileTrigger.getAttribute("aria-expanded") === "true") {
    setProfileMenu(false);
    elements.profileTrigger.focus();
  }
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
  elements.listingMessage.className = "form-message is-pending";
  elements.listingMessage.textContent = "Publication en cours…";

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
    elements.listingMessage.className = "form-message is-pending";
    elements.listingMessage.textContent =
      "Annonce publiée. Mise à jour du catalogue…";

    for (let attempt = 1; attempt <= 10; attempt += 1) {
      const items = await apiFetch("/catalog");
      if (items.some((item) => item.title === createdTitle)) {
        elements.listingMessage.className = "form-message is-success";
        elements.listingMessage.textContent =
          "Votre annonce est maintenant visible dans le catalogue.";
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }

    await loadCatalog();
  } catch (error) {
    elements.listingMessage.className = "form-message is-error";
    elements.listingMessage.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

elements.adminCheck.addEventListener("click", async () => {
  elements.adminCheck.disabled = true;
  elements.adminOutput.innerHTML = '<p class="muted">Chargement des statistiques…</p>';

  try {
    const result = await apiFetch("/admin/stats");
    const listings = Number.isFinite(Number(result.listings)) ? Number(result.listings) : 0;
    elements.adminOutput.innerHTML = `
      <article class="stat-card">
        <span class="stat-label">Annonces publiées</span>
        <strong class="stat-value">${listings}</strong>
        <span class="stat-caption">dans le service d’annonces</span>
      </article>
    `;
  } catch {
    elements.adminOutput.innerHTML =
      '<p class="form-message is-error">Impossible de charger les statistiques.</p>';
  } finally {
    elements.adminCheck.disabled = false;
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
