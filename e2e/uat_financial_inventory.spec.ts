import { expect, test, type Page } from "./fixtures";

type DashboardPayload = {
  kpiSummary: {
    periodRevenue: number;
    periodInvoices: number;
    periodProfit: number;
  };
  profitDashboard: {
    totalRevenue: number;
    serviceRevenue: number;
    productRevenue: number;
  };
  revenueDashboard: {
    revenueByPaymentMethod: Array<{ method: string; amount: number; count: number }>;
  };
  financialHealth: {
    inventoryValue: number;
  };
};

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

async function readDashboard(page: Page): Promise<DashboardPayload> {
  const dashboardResponse = page.waitForResponse(
    (r) => r.url().includes("/api/dashboard") && r.request().method() === "POST"
  );
  await page.goto("/statistics");
  const response = await dashboardResponse;
  expect(response.status()).toBe(200);
  const wrapper = await response.json();
  const data = wrapper?.data ?? wrapper;
  await expect(page.getByText("Executive Dashboard")).toBeVisible({ timeout: 15_000 });
  return data as DashboardPayload;
}

async function createPaidQuickInvoice(page: Page, index: number) {
  if (index > 0) {
    await page.getByRole("button", { name: "Tạo mới", exact: true }).click();
  }

  const vehicleSearch = page.getByPlaceholder("Nhập biển số xe hoặc SĐT...");
  await vehicleSearch.fill("99A-54321");
  await expect(page.getByText("99A-54321", { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button").filter({ hasText: "99A-54321" }).first().click();

  await expect(page.getByPlaceholder("Tìm dịch vụ...")).toBeVisible({ timeout: 10_000 });
  await page.getByPlaceholder("Tìm dịch vụ...").fill("Rửa Nhanh");
  await page.getByRole("button").filter({ hasText: "Rửa Nhanh | Quick Wash" }).first().click();
  await page.getByRole("button", { name: "Tiền mặt", exact: true }).click();
  await expect(page.getByText("150.000đ", { exact: true }).last()).toBeVisible();

  const createResponse = page.waitForResponse(
    (r) => r.url().includes("/api/orders/create-order") && r.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Tạo hóa đơn", exact: true }).click();
  const response = await createResponse;
  expect(response.status()).toBe(200);
  const requestBody = response.request().postDataJSON() as { paymentStatus: string; totalPrice: number };
  const responseBody = await response.json();
  const orderId = responseBody?.data ?? responseBody;
  expect(requestBody.paymentStatus).toBe("DONE");
  expect(requestBody.totalPrice).toBe(150000);
  expect(typeof orderId).toBe("string");
  await expect(page.getByText("Đã thanh toán", { exact: true })).toBeVisible();
  return { orderId, total: requestBody.totalPrice };
}

test("UAT finance: five paid orders reconcile with statistics", async ({ page }) => {
  await login(page);
  const before = await readDashboard(page);
  const created: Array<{ orderId: string; total: number }> = [];

  await page.goto("/quick-invoice");
  for (let index = 0; index < 5; index += 1) {
    created.push(await createPaidQuickInvoice(page, index));
  }
  const expectedRevenue = created.reduce((sum, order) => sum + order.total, 0);
  console.log("UAT_PAID_ORDER_FIXTURES=" + JSON.stringify(created));
  await page.screenshot({ path: "test-results/uat-finance/paid-orders-created.png", fullPage: true });

  const after = await readDashboard(page);
  const revenueDelta = after.kpiSummary.periodRevenue - before.kpiSummary.periodRevenue;
  const invoiceDelta = after.kpiSummary.periodInvoices - before.kpiSummary.periodInvoices;
  const totalRevenueDelta = after.profitDashboard.totalRevenue - before.profitDashboard.totalRevenue;
  const serviceRevenueDelta = after.profitDashboard.serviceRevenue - before.profitDashboard.serviceRevenue;
  const cashBefore = before.revenueDashboard.revenueByPaymentMethod.find((item) => item.method === "Cash");
  const cashAfter = after.revenueDashboard.revenueByPaymentMethod.find((item) => item.method === "Cash");
  const cashDelta = (cashAfter?.amount ?? 0) - (cashBefore?.amount ?? 0);

  console.log("UAT_DASHBOARD_FINANCE_ASSERTIONS=" + JSON.stringify({
    expectedRevenue,
    revenueDelta,
    invoiceDelta,
    totalRevenueDelta,
    serviceRevenueDelta,
    cashDelta,
    periodProfit: after.kpiSummary.periodProfit,
  }));
  expect(revenueDelta).toBe(expectedRevenue);
  expect(invoiceDelta).toBe(5);
  expect(totalRevenueDelta).toBe(expectedRevenue);
  expect(serviceRevenueDelta).toBe(expectedRevenue);
  expect(cashDelta).toBe(expectedRevenue);
  expect(after.kpiSummary.periodProfit).not.toBeNaN();
  expect(after.profitDashboard.productRevenue).not.toBeNaN();
  await expect(page.getByText("Doanh thu kỳ")).toBeVisible();
  await expect(page.getByText("Lợi nhuận kỳ")).toBeVisible();
  await page.screenshot({ path: "test-results/uat-finance/statistics-with-paid-orders.png", fullPage: true });
});

test("UAT inventory: stock-in changes inventory quantity and valuation", async ({ page }) => {
  await login(page);
  const productName = `UAT_Inventory_Finance_${Date.now()}`;
  const costPrice = 120000;
  const stockInQuantity = 7;

  await page.goto("/products");
  await expect(page.getByRole("heading", { name: "Quản lý Sản phẩm" })).toBeVisible();
  await page.getByRole("button", { name: "Thêm sản phẩm" }).click();
  const productDialog = page.getByRole("dialog");
  const inputs = productDialog.locator("input");
  await inputs.nth(0).fill(productName);
  await inputs.nth(4).fill(String(costPrice));
  await inputs.nth(5).fill("200000");
  await inputs.nth(8).fill("0");
  await inputs.nth(9).fill("2");
  const createProductResponse = page.waitForResponse(
    (r) => r.url().includes("/api/products/insert") && r.request().method() === "POST"
  );
  await productDialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
  expect((await createProductResponse).status()).toBe(200);
  await expect(page.getByText(productName, { exact: true })).toBeVisible();

  const readInventory = async () => {
    const inventoryResponse = page.waitForResponse(
      (r) => r.url().includes("/api/inventory/dashboard") && r.request().method() === "GET"
    );
    await page.goto("/inventory");
    const response = await inventoryResponse;
    expect(response.status()).toBe(200);
    const wrapper = await response.json();
    return (wrapper?.data ?? wrapper) as { totalInventoryValue: number; totalProducts: number };
  };

  const before = await readInventory();
  await page.getByRole("button", { name: /Điều chỉnh tồn kho/ }).click();
  const adjustDialog = page.getByRole("dialog");
  const productOption = adjustDialog.locator("select").first().locator("option").filter({ hasText: productName }).first();
  const productCode = await productOption.getAttribute("value");
  expect(productCode).toBeTruthy();
  await adjustDialog.locator("select").first().selectOption(productCode as string);
  await adjustDialog.locator("input").first().fill(String(stockInQuantity));
  await adjustDialog.locator("textarea").fill("UAT inventory valuation retest");
  const adjustResponse = page.waitForResponse(
    (r) => r.url().includes("/api/inventory/adjust") && r.request().method() === "POST"
  );
  await adjustDialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  const adjustment = await adjustResponse;
  expect(adjustment.status()).toBe(200);
  const adjustmentBody = await adjustment.json();
  const adjustmentData = adjustmentBody?.data ?? adjustmentBody;
  console.log("UAT_INVENTORY_ADJUSTMENT=" + JSON.stringify(adjustmentData));

  await expect(page.getByText(productName, { exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "UAT inventory valuation retest", exact: true }).first()).toBeVisible();
  const after = await readInventory();
  const expectedValueDelta = stockInQuantity * costPrice;
  const valueDelta = Number(after.totalInventoryValue) - Number(before.totalInventoryValue);
  console.log("UAT_INVENTORY_ASSERTIONS=" + JSON.stringify({
    productName,
    productCode,
    beforeValue: before.totalInventoryValue,
    afterValue: after.totalInventoryValue,
    expectedValueDelta,
    valueDelta,
  }));
  expect(adjustmentData.afterQty).toBe(stockInQuantity);
  expect(valueDelta).toBe(expectedValueDelta);
  expect(after.totalInventoryValue).not.toBeNaN();
  const bodyText = await page.locator("body").innerText();
  expect(bodyText).not.toContain("NaN");
  await page.screenshot({ path: "test-results/uat-finance/inventory-with-uat-stock.png", fullPage: true });
});
