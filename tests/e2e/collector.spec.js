import { expect, test } from "@playwright/test";

const frontendOrigin = new URL(
  process.env.E2E_BASE_URL ?? "http://localhost:5173"
).origin;

const keycloakOrigin = new URL(
  process.env.E2E_KEYCLOAK_URL ?? "http://localhost:8082"
).origin;

async function login(page, username, password) {
  await page.goto("/");
  await expect(page.locator("#auth-status")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });

  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((url) => url.origin === keycloakOrigin);

  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);

  await Promise.all([
    page.waitForURL((url) => url.origin === frontendOrigin),
    page.locator("#kc-login").click()
  ]);
}

async function capturePanel(page, selector, path) {
  const panel = page.locator(selector);
  await panel.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect.poll(async () => page.evaluate((target) => {
    const rect = document.querySelector(target).getBoundingClientRect();
    const header = document.querySelector(".topbar").getBoundingClientRect();
    return rect.top >= header.bottom - 1 && rect.bottom <= window.innerHeight + 1;
  }, selector)).toBe(true);
  await panel.screenshot({ path, animations: "disabled" });
}

async function expectTextContrast(page, selector, backgroundSelector) {
  const ratio = await page.evaluate(({ selector, backgroundSelector }) => {
    const foreground = window.getComputedStyle(document.querySelector(selector)).color;
    const background = window.getComputedStyle(document.querySelector(backgroundSelector)).backgroundColor;
    const luminance = (color) => {
      const channels = color.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(Number);
      const linear = channels.map((value) => {
        const s = value / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const a = luminance(foreground);
    const b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }, { selector, backgroundSelector });
  expect(ratio, "Contraste " + selector).toBeGreaterThanOrEqual(4.5);
}

test("le catalogue public est visible sans authentification", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page).toHaveTitle("Collector.shop — Objets de collection");
  await expect(page.getByRole("heading", { name: "Des pièces qui méritent une deuxième histoire." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Objets disponibles" })).toBeVisible();

  await expect.poll(async () => page.locator("article.card").count(), {
    timeout: 20_000
  }).toBeGreaterThanOrEqual(3);

  await expect(page.locator("#auth-status")).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
  await expect(page.locator("#profile-menu-wrap")).toBeHidden();
  await expect(page.locator("#private-area")).toBeHidden();
  await expect(page.locator("#account-panel")).toBeHidden();
  await expect(page.locator("#listing-panel")).toBeHidden();
  await expect(page.locator("#admin-panel")).toBeHidden();
  await expectTextContrast(page, ".footer-nav > span", ".site-footer");
  await expectTextContrast(page, ".footer-bottom", ".site-footer");
  await page.screenshot({ path: testInfo.outputPath("ux-catalogue-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("article.card").first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("ux-catalogue-mobile.png"), fullPage: true });
});

test("la fondation visuelle conserve le focus clavier et la largeur du catalogue", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("article.card").first()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Aller au catalogue" });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toHaveCSS("outline-style", "solid");
  await expect(skipLink).toHaveCSS("outline-width", "3px");
  await expect(page.locator("#profile-menu-wrap")).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#catalogue$/);
  await expect(page.getByRole("heading", { name: "Objets disponibles" })).toBeVisible();

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => {
      const viewport = document.documentElement.clientWidth;
      return [...document.querySelectorAll("body *")]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.right > viewport + 1 || rect.left < -1;
        })
        .slice(0, 10)
        .map((element) => ({
          tag: element.tagName,
          id: element.id,
          className: String(element.className),
          left: Math.round(element.getBoundingClientRect().left),
          right: Math.round(element.getBoundingClientRect().right),
          viewport
        }));
    });
    expect(overflow, `Débordement horizontal à ${width}px`).toEqual([]);
  }
});

test("le catalogue conserve les cartes sans photo et avec une photo indisponible", async ({ page }, testInfo) => {
  const entries = [
    { title: "Objet photographié", photoUrl: "/api/listings/1/photo" },
    { title: "Objet sans photo" },
    { title: "Objet dont la photo manque", photoUrl: "/api/listings/3/photo" }
  ].map((item) => ({ ...item, description: "État détaillé de l’objet", price: 49, seller: "Camille" }));

  await page.route("**/api/listings/1/photo", (route) => route.fulfill({
    contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAFQAAABGCAIAAADdFyQGAAAA/klEQVR4nO2bzQkCMRhEXbEir7ZhDRawhWwB1uDRFryKHdiKh4AEBDeHcT7kzTstu5DkZUJ+IDs9H9cNlW11AyqJPJXIU4k8lchTiTyVnbzEy2mWl9k4nhdtgZPwYPM77R5hF6CHvUzeE7u2oiRPJfJUIk8FLa/f3g4y3+7v5+WwL2lDgXyv3b/xd4F72H+aj3z6EVb5VT2zP3rC88kPpuoMP8lTibyFwWXcudoneRerqZo3ee7kv+j5t7cFe/smCT3YNKqEezLhUYk8lchTiTyVyFOJPJXIU4k8lchTiTyVyCuQ3wc3VIROXnnfvgH92eDvQA/7yFOJPJXIU3kBDnE4GoVi3EgAAAAASUVORK5CYII=", "base64")
  }));
  await page.route("**/api/listings/3/photo", (route) => route.fulfill({ status: 404 }));
  await page.route("**/api/catalog", (route) => route.fulfill({ json: entries, headers: { "Access-Control-Allow-Origin": "*" } }));

  await page.goto("/");
  const cards = page.locator("article.card");
  await expect(cards.locator("h3")).toHaveText(entries.map((entry) => entry.title));
  await expect(page.locator("#catalog-count")).toHaveText("3 annonces");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(cards.nth(0).locator("img")).toBeVisible();
    await expect(cards.nth(1).locator("img")).toHaveCount(0);
    await expect(cards.nth(2).locator("img")).toHaveCount(0);
    await expect(cards.locator(".price")).toHaveCount(3);
    await page.screenshot({ path: testInfo.outputPath("ux-cartes-" + width + ".png"), fullPage: true });
  }
});

test("le catalogue distingue une liste vide d’une erreur et permet de réessayer", async ({ page }) => {
  let failing = false;
  await page.route("**/api/catalog", (route) => route.fulfill({
    status: failing ? 503 : 200,
    json: failing ? { error: "Indisponible" } : [],
    headers: { "Access-Control-Allow-Origin": "*" }
  }));

  await page.goto("/");
  const status = page.locator("#catalog-status");
  await expect(status).toHaveText("Aucune annonce pour le moment.");
  failing = true;
  await page.getByRole("button", { name: "Actualiser" }).click();
  await expect(status).toContainText("Impossible de charger les annonces.");
  failing = false;
  await page.getByRole("button", { name: "Actualiser" }).click();
  await expect(status).toHaveText("Aucune annonce pour le moment.");
});

test("USER crée une annonce propagée jusqu'au catalogue", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await login(page, "user1", "User123!");

  await expect(page.getByRole("button", { name: "Se connecter" })).toBeHidden();
  await expect(page.locator("#profile-trigger")).toBeVisible();
  await expect(page.locator("#profile-trigger-label")).toHaveText("user1");
  await expect(page.locator("#account-panel")).toBeVisible();

  await page.locator("#profile-trigger").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#profile-menu")).toBeVisible();
  const profileLink = page.locator("#profile-menu").getByRole("menuitem", { name: "Mon profil" });
  await expect(profileLink).toBeFocused();
  await expect(profileLink).toHaveAttribute("href", "#account-panel");
  await expect(page.locator("#profile-menu").getByRole("menuitem", { name: "Publier une annonce" })).toHaveAttribute("href", "#listing-panel");
  await expect(page.locator("#profile-admin-link")).toBeHidden();
  await expect(page.locator("#profile-logout")).toBeVisible();

  await page.keyboard.press("End");
  await expect(page.locator("#profile-logout")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(profileLink).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.locator("#profile-menu")).toBeHidden();
  await expect(page.locator("#profile-trigger")).toBeFocused();
  await expect(page.locator("#listing-panel")).toBeVisible();
  await expect(page.locator("#admin-panel")).toBeHidden();
  await expect(page.locator("#account-panel pre")).toHaveCount(0);
  await expect(page.locator("#me-output")).toContainText("Connecté en tant que");
  await expect(page.locator("#me-output")).toContainText("Membre");
  await expect(page.locator("#private-area")).toBeVisible();
  await expectTextContrast(page, "#account-title", "#account-panel");
  await expectTextContrast(page, ".account-kicker", "#account-panel");
  await expectTextContrast(page, ".profile-label", "#account-panel");
  await capturePanel(page, "#account-panel", testInfo.outputPath("ux-user-profile.png"));
  await expect(page.getByLabel("Titre de l’objet")).toBeVisible();
  await expect(page.getByLabel("Description")).toBeVisible();
  await expect(page.getByLabel("Prix")).toBeVisible();
  await capturePanel(page, "#listing-panel", testInfo.outputPath("ux-user-publish-form.png"));

  const title = `E2E Collector ${Date.now()}`;

  await page.getByPlaceholder("Titre de l'objet").fill(title);
  await page.getByPlaceholder("Description").fill(
    "Annonce créée automatiquement par Playwright"
  );
  await page.getByPlaceholder("Prix en €").fill("57.90");
  await page.getByRole("button", { name: "Publier l'annonce" }).click();

  await expect(page.locator("#listing-message")).toContainText(
    "Votre annonce est maintenant visible dans le catalogue.",
    { timeout: 20_000 }
  );
  await expect(page.locator("#listing-message")).toHaveClass(/is-success/);

  const card = page.locator("article.card").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card).toBeVisible();
  await expect(card.locator("img")).toHaveCount(0);
});

test("USER publie une photo qui reste visible dans le catalogue public", async ({ page }) => {
  await login(page, "user1", "User123!");
  const title = "Objet avec photo " + Date.now();
  await page.getByPlaceholder("Titre de l'objet").fill(title);
  await page.getByPlaceholder("Description").fill("Annonce de recette avec une photo");
  await page.getByPlaceholder("Prix en €").fill("49");
  await page.getByLabel("Photo (facultative)").setInputFiles({
    name: "objet.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAFQAAABGCAIAAADdFyQGAAAA/klEQVR4nO2bzQkCMRhEXbEir7ZhDRawhWwB1uDRFryKHdiKh4AEBDeHcT7kzTstu5DkZUJ+IDs9H9cNlW11AyqJPJXIU4k8lchTiTyVnbzEy2mWl9k4nhdtgZPwYPM77R5hF6CHvUzeE7u2oiRPJfJUIk8FLa/f3g4y3+7v5+WwL2lDgXyv3b/xd4F72H+aj3z6EVb5VT2zP3rC88kPpuoMP8lTibyFwWXcudoneRerqZo3ee7kv+j5t7cFe/smCT3YNKqEezLhUYk8lchTiTyVyFOJPJXIU4k8lchTiTyVyCuQ3wc3VIROXnnfvgH92eDvQA/7yFOJPJXIU3kBDnE4GoVi3EgAAAAASUVORK5CYII=", "base64")
  });
  const publication = page.waitForResponse((response) =>
    response.request().method() === "POST" && new URL(response.url()).pathname === "/api/listings"
  );
  await page.getByRole("button", { name: "Publier l'annonce" }).click();
  const response = await publication;
  expect(response.status(), "Réponse de la publication : " + await response.text()).toBe(201);
  expect(response.headers()["cache-control"]).toBe("no-store");
  const { photoUrl } = await response.json();
  expect(photoUrl).toMatch(/\/api\/listings\/\d+\/photo$/);
  const publicPhoto = await page.request.get(new URL(photoUrl, response.url()).href);
  expect(publicPhoto.status()).toBe(200);
  expect(publicPhoto.headers()["cache-control"]).toBe("public, max-age=3600");
  const card = page.locator("article.card").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card.locator("img")).toBeVisible({ timeout: 20_000 });
  await expect(card.locator("img")).toHaveAttribute("src", /\/api\/listings\/\d+\/photo$/);

  const visitor = await page.context().browser().newPage();
  try {
    await visitor.goto(new URL("/", frontendOrigin).href);
    const publicCard = visitor.locator("article.card").filter({ has: visitor.getByRole("heading", { name: title, exact: true }) });
    await expect(publicCard.locator("img")).toBeVisible({ timeout: 20_000 });
  } finally {
    await visitor.close();
  }
});

test("ADMIN accède à une vue d'administration lisible", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await login(page, "admin1", "Admin123!");

  await expect(page.locator("#profile-trigger-label")).toHaveText("admin1");
  await expect(page.locator("#admin-panel")).toBeVisible();
  await expect(page.locator("#admin-panel pre")).toHaveCount(0);

  await page.locator("#profile-trigger").click();
  await expect(page.locator("#profile-menu")).toBeVisible();
  await expect(page.locator("#profile-admin-link")).toBeVisible();
  await expect(page.locator("#profile-admin-link")).toHaveAttribute("href", "#admin-panel");
  await page.keyboard.press("Escape");
  await expect(page.locator("#me-output")).toContainText("Administrateur");

  await page.locator("#admin-panel").getByRole("button", { name: "Actualiser" }).click();
  await expect(page.locator("#admin-output")).toContainText("Annonces publiées");
  await expect(page.locator("#admin-output .stat-value")).toHaveText(/^\d+$/);

  await expect(page.locator("#private-area")).toBeVisible();
  await capturePanel(page, "#admin-panel", testInfo.outputPath("ux-admin.png"));
});


for (const account of [
  { username: "user1", password: "User123!", role: "USER" },
  { username: "admin1", password: "Admin123!", role: "ADMIN" }
]) {
  test(account.role + " se déconnecte et retrouve une session anonyme", async ({ page }) => {
    const [profileResponse] = await Promise.all([
      page.waitForResponse(response =>
        response.request().method() === "GET" &&
        new URL(response.url()).pathname === "/api/me" &&
        response.status() === 200
      ),
      login(page, account.username, account.password)
    ]);
    const profileUrl = profileResponse.url();
    await expect(page.locator("#profile-trigger-label")).toHaveText(account.username);
    await expect(page.locator("#private-area")).toBeVisible();
    await page.locator("#profile-trigger").click();
    await page.getByRole("menuitem", { name: "Se déconnecter" }).click();

    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
    await expect(page.locator("#auth-status")).toHaveAttribute("data-ready", "true");
    for (const selector of ["#private-area", "#account-panel", "#listing-panel", "#admin-panel", "#profile-menu-wrap"]) {
      await expect(page.locator(selector)).toBeHidden();
    }
    await expect(page.locator("article.card").first()).toBeVisible();

    for (const url of [profileUrl, new URL("admin/stats", profileUrl).href]) {
      const response = await page.request.get(url);
      expect(response.status()).toBe(401);
      expect(response.headers()["cache-control"]).toBe("no-store");
    }

    // A real new navigation and login prompt prove that the browser SSO session is gone.
    // This does not claim revocation of previously issued bearer tokens.
    await page.reload();
    await expect(page.locator("#auth-status")).toHaveAttribute("data-ready", "true");
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL(url => url.origin === keycloakOrigin);
    await expect(page.locator("#username")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
  });
}

test("le profil affiche littéralement les balises reçues de l'API", async ({ page }) => {
  const username = '<b data-security-fixture="profile">Exemple</b>';
  await page.route("**/api/me", async route => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.fulfill({ response, json: { username, roles: ["USER", "<b>inconnu</b>"] } });
  });
  await login(page, "user1", "User123!");
  const profile = page.locator("#me-output");
  await expect(profile.locator(".profile-name")).toHaveText(username);
  await expect(profile.locator("[data-security-fixture]")).toHaveCount(0);
  await expect(profile.locator(".role-badge")).toHaveText(["Membre"]);
  await expect(profile.locator(".profile-avatar")).toHaveAttribute("aria-hidden", "true");
});

test("un échec inattendu du démarrage reste géré sans ouvrir la session", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const diagnostic = page.waitForEvent("console", {
    predicate: message => message.type() === "error" && message.text().includes("Application initialization failed:")
  });
  await page.addInitScript(() => {
    const original = globalThis.Element.prototype.setAttribute;
    let injected = false;
    globalThis.Element.prototype.setAttribute = function (name, value) {
      if (!injected && this.id === "catalog" && name === "aria-busy" && value === "true") {
        injected = true;
        throw new Error("startup fixture");
      }
      return original.call(this, name, value);
    };
  });
  await page.goto("/");
  await diagnostic;
  await expect(page.locator("#auth-status")).toHaveAttribute("data-ready", "false");
  await expect(page.locator("#auth-status")).toContainText("La connexion est indisponible");
  await expect(page.locator("#private-area")).toBeHidden();
  await expect(page.locator("#admin-panel")).toBeHidden();
  await expect(page.locator("#profile-menu-wrap")).toBeHidden();
  expect(errors).toEqual([]);
});
