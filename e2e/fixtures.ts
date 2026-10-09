import { test as base, expect } from "@playwright/test";
import { useFreshBuildStatic } from "./fresh-static";

const requestedKeepOpenMs = Number(process.env.PLAYWRIGHT_KEEP_OPEN_MS || 30_000);
const keepOpenMs = Math.min(Math.max(Number.isFinite(requestedKeepOpenMs) ? requestedKeepOpenMs : 30_000, 0), 30_000);

export const test = base.extend({});

test.beforeEach(async ({ page, baseURL }) => {
  if (process.env.PLAYWRIGHT_FRESH_STATIC === "1") {
    if (!baseURL) throw new Error("Fresh-static test fixture requires baseURL");
    await useFreshBuildStatic(page, baseURL);
    page.on("pageerror", error => console.warn(`BROWSER_PAGEERROR: ${error.message}`));
  }
});

test.afterEach(async ({ page }) => {
  if (!process.env.CI && process.env.PLAYWRIGHT_KEEP_OPEN === "1" && keepOpenMs > 0) {
    await page.waitForTimeout(keepOpenMs);
  }
});

export { expect };
export type { Page } from "@playwright/test";
