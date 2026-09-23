import { test as base, expect } from "@playwright/test";

const requestedKeepOpenMs = Number(process.env.PLAYWRIGHT_KEEP_OPEN_MS || 30_000);
const keepOpenMs = Math.min(Math.max(Number.isFinite(requestedKeepOpenMs) ? requestedKeepOpenMs : 30_000, 0), 30_000);

export const test = base.extend({});

test.afterEach(async ({ page }) => {
  if (!process.env.CI && process.env.PLAYWRIGHT_KEEP_OPEN === "1" && keepOpenMs > 0) {
    await page.waitForTimeout(keepOpenMs);
  }
});

export { expect };
export type { Page } from "@playwright/test";
