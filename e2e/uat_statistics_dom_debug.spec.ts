import { expect, test, type Page } from "./fixtures";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

test("UAT statistics: compare dashboard payload with rendered DOM for every preset", async ({ page }) => {
  await login(page);
  const presets = ["Hôm nay", "Hôm qua", "7 ngày qua", "30 ngày qua", "Tháng này", "Tháng trước", "Quý này", "Năm nay"];
  const observations: Array<Record<string, unknown>> = [];

  for (const preset of presets) {
    const dashboardResponse = page.waitForResponse(
      (r) => r.url().includes("/api/dashboard") && r.request().method() === "POST"
    );
    await page.getByRole("button", { name: preset, exact: true }).click();
    const response = await dashboardResponse;
    expect(response.status()).toBe(200);
    const wrapper = await response.json();
    const data = wrapper?.data ?? wrapper;
    await page.waitForTimeout(800);
    const body = await page.locator("body").innerText();
    const marker = body.indexOf("DOANH THU HÔM NAY");
    const excerpt = marker >= 0 ? body.slice(marker, marker + 500) : body.slice(0, 500);
    const normalizedExcerpt = excerpt.replace(/\s+/g, " ");
    const observation = {
      preset,
      request: dashboardResponse,
      periodRevenue: data?.kpiSummary?.periodRevenue,
      todayRevenue: data?.kpiSummary?.todayRevenue,
      periodInvoices: data?.kpiSummary?.periodInvoices,
      totalRevenue: data?.profitDashboard?.totalRevenue,
      domExcerpt: excerpt.replace(/\n/g, " | "),
    };
    observations.push(observation);
    console.log("UAT_STATISTICS_DOM_OBSERVATION=" + JSON.stringify(observation));
    if (Number(data?.kpiSummary?.periodRevenue) > 0) {
      expect(normalizedExcerpt).not.toContain("DOANH THU KỲ 0 đ");
      expect(normalizedExcerpt).toContain(`SỐ HÓA ĐƠN ${data.kpiSummary.periodInvoices}`);
    } else {
      expect(normalizedExcerpt).toContain("DOANH THU KỲ 0 đ");
    }
  }

  console.log("UAT_STATISTICS_DOM_ALL=" + JSON.stringify(observations));
  await page.screenshot({ path: "test-results/uat-finance/statistics-all-presets-dom-debug.png", fullPage: true });
});
