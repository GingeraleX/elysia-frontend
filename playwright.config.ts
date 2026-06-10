import { defineConfig, devices } from "@playwright/test";

/**
 * Browser coverage for the migrated pages.
 *
 * The suite is self-hosting: `tests/browser/serve.ts` starts a mock model, the
 * backend and Next on top of it, and Playwright waits for the app URL. Nothing
 * has to be running beforehand.
 *
 * CI=true makes an unavailable datastore fatal rather than a skip — the same
 * rule the Eden contract fixture follows, for the same reason.
 *
 * Run it with `bun run test:browser`, which goes through Playwright's own Node
 * entry point. Do **not** invoke the runner with `bunx playwright test`: bun takes
 * over module loading, Playwright's TypeScript transform never applies, and every
 * spec containing a type annotation fails to build with "Expected \"from\" but
 * found \"{\"" while reporting no tests. It is not part of `gate` — it needs
 * Docker for Postgres/Weaviate and pays a production build the first time.
 */
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 90_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI === "true" ? "list" : "line",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3391",
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  // An explicit existing server avoids a second Next build during local GPU
  // regression checks. CI still uses the self-hosted production fixture.
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "bun tests/browser/serve.ts",
        url: "http://127.0.0.1:3391/en/app",
        // Includes `next build`, which is the one-off cost that replaced the
        // 281s dev compile.
        timeout: 600_000,
        reuseExistingServer: false,
        stdout: "pipe",
        stderr: "pipe",
      },
});
