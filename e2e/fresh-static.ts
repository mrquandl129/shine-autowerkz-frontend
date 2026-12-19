import { stat } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";

/** Read final build assets for tests when an older Next process predates the build. */
export async function useFreshBuildStatic(page: Page, baseURL: string) {
  const staticRoot = path.resolve(process.cwd(), ".next", "static");
  const expectedOrigin = new URL(baseURL).origin;
  await page.route("**/_next/static/**", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== expectedOrigin) return route.continue();
    const relativePath = decodeURIComponent(url.pathname.slice("/_next/static/".length));
    const assetPath = path.resolve(staticRoot, relativePath);
    if (!assetPath.startsWith(staticRoot + path.sep)) {
      await route.abort();
      throw new Error("Fresh-static test asset escaped .next/static");
    }
    try {
      if (!(await stat(assetPath)).isFile()) throw new Error("Not a regular file");
    } catch {
      await route.abort();
      throw new Error(`Requested build asset is unavailable: ${url.pathname}`);
    }
    const contentTypes: Record<string, string> = {
      ".js": "application/javascript", ".css": "text/css", ".json": "application/json",
      ".woff": "font/woff", ".woff2": "font/woff2", ".map": "application/json",
    };
    await route.fulfill({ path: assetPath, contentType: contentTypes[path.extname(assetPath)] || "application/octet-stream" });
  });
}
