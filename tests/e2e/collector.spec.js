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

test("le catalogue public est visible sans authentification", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Objets disponibles" })).toBeVisible();

  await expect.poll(async () => page.locator("article.card").count(), {
    timeout: 20_000
  }).toBeGreaterThanOrEqual(3);

  await expect(page.locator("#auth-status")).toHaveAttribute("data-ready", "true");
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
  const catalogueLink = page.getByRole("link", { name: "Catalogue", exact: true });
  await expect(catalogueLink).toBeFocused();
  await expect(catalogueLink).toHaveCSS("outline-style", "solid");
  await expect(catalogueLink).toHaveCSS("outline-width", "3px");
  await expect(page.getByRole("link", { name: "Mon compte" })).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#catalogue$/);
  await expect(page.getByRole("heading", { name: "Objets disponibles" })).toBeVisible();

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(async () => page.evaluate(() =>
      document.documentElement.scrollWidth <= document.documentElement.clientWidth
    )).toBe(true);
  }
});

test("USER crée une annonce propagée jusqu'au catalogue", async ({ page }) => {
  await login(page, "user1", "User123!");

  await expect(page.locator("#user-badge")).toContainText("user1");
  await expect(page.locator("#account-panel")).toBeVisible();
  await expect(page.getByRole("link", { name: "Mon compte" })).toHaveAttribute("href", "#account-panel");
  await expect(page.getByRole("link", { name: "Publier une annonce" })).toHaveAttribute("href", "#listing-panel");
  await expect(page.locator("#listing-panel")).toBeVisible();
  await expect(page.locator("#admin-panel")).toBeHidden();

  const title = `E2E Collector ${Date.now()}`;

  await page.getByPlaceholder("Titre de l'objet").fill(title);
  await page.getByPlaceholder("Description").fill(
    "Annonce créée automatiquement par Playwright"
  );
  await page.getByPlaceholder("Prix en €").fill("57.90");
  await page.getByRole("button", { name: "Publier l'annonce" }).click();

  await expect(page.locator("#listing-message")).toContainText(
    "Annonce créée et projetée dans le catalogue via RabbitMQ.",
    { timeout: 20_000 }
  );

  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("ADMIN accède à la route d'administration", async ({ page }) => {
  await login(page, "admin1", "Admin123!");

  await expect(page.locator("#user-badge")).toContainText("admin1");
  await expect(page.locator("#admin-panel")).toBeVisible();

  await page.getByRole("button", { name: "Tester l'accès admin" }).click();
  await expect(page.locator("#admin-output")).toContainText(
    "Admin access granted"
  );
});
