import { expect, test } from "@playwright/test";

test("AUTH-02: blank login is blocked by browser validation", async ({ page }) => {
  await page.goto("/login");
  const username = page.getByLabel("Tên đăng nhập");
  const password = page.getByLabel("Mật khẩu");
  await expect(username).toBeVisible();
  await expect(password).toBeVisible();
  let loginRequests = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/api/auth/login")) loginRequests++;
  });
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(username).toBeFocused();
  expect(loginRequests).toBe(0);
});

test("BLOG-04: malformed generation response is not shown as saved", async ({ page }) => {
  await page.route("**/admin/blog/full-generate", async (route) => {
    await route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Generation did not produce a valid article" }),
    });
  });
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill("admin");
  await page.getByLabel("Mật khẩu").fill("admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL("**/statistics");
  await page.goto("/blog");
  await expect(page.getByRole("heading", { name: "Bài viết SEO" })).toBeVisible();
  await page.getByRole("button", { name: "Tạo bài viết" }).click();
  const generateButton = page.getByRole("button", { name: "Tạo bài viết" }).last();
  await expect(generateButton).toBeVisible();
  await page.getByPlaceholder(/Ví dụ: phủ ceramic/i).fill("headed regression fixture");
  await generateButton.click();
  await expect(page.getByText(/không thể|lỗi|failed|error|thất bại/i).first()).toBeVisible({ timeout: 10_000 });
});

test("API-05: database outage keeps a server error instead of 401", async ({ request }) => {
  test.skip(
    !process.env.AI_INTEGRATION_TOKEN || process.env.RUN_DB_OUTAGE_TEST !== "1",
    "Requires RUN_DB_OUTAGE_TEST=1, a stopped disposable Compose DB, and AI_INTEGRATION_TOKEN",
  );
  const response = await request.get("http://localhost:8081/api/ai/catalog", {
    headers: { "X-AI-Token": process.env.AI_INTEGRATION_TOKEN! },
    timeout: 45_000,
  });
  expect([500, 502, 503]).toContain(response.status());
});
