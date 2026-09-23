import { expect, test, type Page } from "./fixtures";

const routes = [
  ["dashboard", "/dashboard"],
  ["statistics", "/statistics"],
  ["orders", "/order/table"],
  ["create-order", "/order/create"],
  ["quick-invoice", "/quick-invoice"],
  ["employees", "/employee"],
  ["services", "/services"],
  ["quotes", "/quotes"],
  ["products", "/products"],
  ["categories", "/products/categories"],
  ["import", "/products/import"],
  ["suppliers", "/suppliers"],
  ["inventory", "/inventory"],
  ["purchase-orders", "/purchase-orders"],
  ["customers", "/customers"],
  ["segments", "/customers/segments"],
  ["size-car", "/sizeCar"],
  ["duplicate-vehicles", "/duplicate-vehicles"],
] as const;

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

test.describe("UAT prompt exploratory coverage", () => {
  test("authenticated routes render and capture runtime/network evidence", async ({ page }) => {
    test.setTimeout(180_000);
    await login(page);
    const failures: string[] = [];
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("response", (response) => {
      if (response.status() >= 500) failures.push(`${response.status()} ${response.request().method()} ${response.url()}`);
    });
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const results: Array<Record<string, unknown>> = [];
    for (const [name, path] of routes) {
      const beforeErrors = consoleErrors.length;
      const beforeFailures = failures.length;
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1200);
      const body = await page.locator("body").innerText();
      expect(body).not.toContain("This page could not be found");
      await page.screenshot({
        path: `test-results/uat-prompt/${name}-desktop.png`,
        fullPage: true,
      });
      results.push({
        name,
        path,
        url: page.url(),
        bodyStart: body.slice(0, 240).replace(/\n/g, " | "),
        appError: body.includes("Application error"),
        consoleErrors: consoleErrors.slice(beforeErrors),
        serverFailures: failures.slice(beforeFailures),
      });
    }
    console.log("UAT_ROUTE_RESULTS=" + JSON.stringify(results));
    console.log("UAT_CONSOLE_ERRORS=" + JSON.stringify(consoleErrors));
    console.log("UAT_PAGE_ERRORS=" + JSON.stringify(pageErrors));
    console.log("UAT_SERVER_FAILURES=" + JSON.stringify(failures));
  });

  test("login negative validation and password visibility", async ({ page }) => {
    await page.goto("/login");
    const username = page.getByLabel("Tên đăng nhập");
    const password = page.getByLabel("Mật khẩu");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(username).toHaveJSProperty("validity.valid", false);
    await username.fill(" ");
    await password.fill(" ");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByText("Vui lòng nhập đầy đủ thông tin")).toBeVisible();
    await username.fill("invalid_uat_user");
    await password.fill("invalid_uat_password");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByText("Đăng nhập thất bại")).toBeVisible({ timeout: 15_000 });
    await expect(password).toHaveAttribute("type", "password");
    await password.locator("xpath=..").getByRole("button").click();
    await expect(password).toHaveAttribute("type", "text");
    await page.screenshot({ path: "test-results/uat-prompt/login-negative.png", fullPage: true });
  });

  test("order create empty-submit validation and safe multi-vehicle UI", async ({ page }) => {
    await login(page);
    await page.goto("/order/create");
    await expect(page.getByText("Tạo mới hóa đơn")).toBeVisible();
    await page.getByRole("button", { name: "Tạo Hóa Đơn" }).click();
    await page.waitForTimeout(800);
    const body = await page.locator("body").innerText();
    expect(body).not.toContain("Application error");
    await page.getByRole("button", { name: "Thêm xe" }).click();
    await expect(page.getByText("Xe #2")).toBeVisible();
    await page.getByRole("button", { name: "Xóa xe" }).first().click();
    await expect(page.getByText("Xe #2")).toHaveCount(0);
    await page.screenshot({ path: "test-results/uat-prompt/order-create-validation.png", fullPage: true });
  });

  test("mobile layout smoke for core screens", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page);
    for (const [name, path] of routes.slice(0, 10)) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(600);
      const body = await page.locator("body").innerText();
      await page.screenshot({ path: `test-results/uat-prompt/${name}-mobile.png`, fullPage: true });
    }
  });
});
