import { defineConfig } from "@playwright/test";

const baseURL =
  process.env.E2E_BASE_URL ?? "http://localhost:5173";

const keycloakURL =
  process.env.E2E_KEYCLOAK_URL ?? "http://localhost:8082";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,

  expect: {
    timeout: 15_000
  },

  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,

  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : "list",

  use: {
    baseURL,

    launchOptions: process.env.CI
      ? {
          args: [
            `--unsafely-treat-insecure-origin-as-secure=${baseURL},${keycloakURL}`
          ]
        }
      : undefined,

    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  }
});
