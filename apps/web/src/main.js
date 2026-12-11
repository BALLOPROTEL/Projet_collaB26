import Keycloak from "keycloak-js";
import { renderAppShell } from "./app-shell.js";
import { createBootFailureHandler } from "./boot-failure.js";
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

app.innerHTML = renderAppShell();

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
  privateArea: document.querySelector("#private-area"),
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
  elements.privateArea.classList.toggle("hidden", !state.authenticated);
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

boot().catch(createBootFailureHandler(state, renderSession));
