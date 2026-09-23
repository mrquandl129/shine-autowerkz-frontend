import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
const headedRun = process.env.PLAYWRIGHT_HEADED !== "0";

export default defineConfig({
  testDir: "./e2e",
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR || "./test-results",
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: isCI ? 30_000 : 60_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3001",
    // Keep local/debug runs visibly headed by default. PLAYWRIGHT_HEADED only
    // controls local slow motion; this phase intentionally does not enable
    // headless mode.
    headless: false,
    launchOptions: { slowMo: headedRun && !isCI ? 750 : 0 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  workers: isCI ? undefined : 1,
});
