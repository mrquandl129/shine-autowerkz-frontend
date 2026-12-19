import { expect, test, type Page } from "./fixtures";

const UNIT_COST = 1_000_000;
const IN_STOCK_COUNT = 6;
const OUT_OF_STOCK_COUNT = 4;

type InventoryDashboard = {
  totalInventoryValue: number;
  totalProducts: number;
  outOfStockCount: number;
};

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

async function readInventoryDashboard(page: Page): Promise<InventoryDashboard> {
  const responsePromise = page.waitForResponse(
    (response) => response.url().includes("/api/inventory/dashboard") && response.request().method() === "GET"
  );
  await page.goto("/inventory");
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const wrapper = await response.json();
  return (wrapper?.data ?? wrapper) as InventoryDashboard;
}

async function createProduct(page: Page, name: string, currentStock: number) {
  await page.getByRole("button", { name: "Thêm sản phẩm" }).click();
  const dialog = page.getByRole("dialog");
  const inputs = dialog.locator("input");
  await inputs.nth(0).fill(name);
  await inputs.nth(4).fill(String(UNIT_COST));
  await inputs.nth(5).fill(String(UNIT_COST));
  await inputs.nth(8).fill(String(currentStock));
  await inputs.nth(9).fill("0");

  const responsePromise = page.waitForResponse(
    (response) => response.url().includes("/api/products/insert") && response.request().method() === "POST"
  );
  await dialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
}

test("UAT inventory: four out-of-stock products are excluded from valuation", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);

  const before = await readInventoryDashboard(page);
  const products = Array.from({ length: IN_STOCK_COUNT + OUT_OF_STOCK_COUNT }, (_, index) => ({
    name: `UAT_Inventory_OutOfStock_${Date.now()}_${String(index + 1).padStart(2, "0")}`,
    currentStock: index < IN_STOCK_COUNT ? 1 : 0,
  }));

  await page.goto("/products");
  await expect(page.getByRole("heading", { name: "Quản lý Sản phẩm" })).toBeVisible();
  for (const product of products) {
    await createProduct(page, product.name, product.currentStock);
  }

  const after = await readInventoryDashboard(page);
  const expectedValueDelta = IN_STOCK_COUNT * UNIT_COST;
  const actualValueDelta = Number(after.totalInventoryValue) - Number(before.totalInventoryValue);
  const expectedOutOfStockDelta = OUT_OF_STOCK_COUNT;
  const actualOutOfStockDelta = Number(after.outOfStockCount) - Number(before.outOfStockCount);

  console.log("UAT_INVENTORY_OUT_OF_STOCK_FIXTURES=" + JSON.stringify({
    products,
    unitCost: UNIT_COST,
    inStockCount: IN_STOCK_COUNT,
    outOfStockCount: OUT_OF_STOCK_COUNT,
  }));
  console.log("UAT_INVENTORY_OUT_OF_STOCK_ASSERTIONS=" + JSON.stringify({
    beforeValue: before.totalInventoryValue,
    afterValue: after.totalInventoryValue,
    expectedValueDelta,
    actualValueDelta,
    expectedOutOfStockDelta,
    actualOutOfStockDelta,
  }));

  expect(actualValueDelta).toBe(expectedValueDelta);
  expect(actualOutOfStockDelta).toBe(expectedOutOfStockDelta);
  const inventoryCards = page.locator("div.border.rounded-lg.p-4");
  const outOfStockCard = inventoryCards.nth(2);
  const inventoryValueCard = inventoryCards.nth(3);
  await expect(inventoryValueCard.locator("p")).toContainText(new Intl.NumberFormat("vi-VN").format(after.totalInventoryValue));
  await expect(outOfStockCard.locator("p")).toHaveText(String(after.outOfStockCount));
  await page.screenshot({ path: "test-results/uat-inventory-out-of-stock/ten-products-six-in-stock.png", fullPage: true });
});
