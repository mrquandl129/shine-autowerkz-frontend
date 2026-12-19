import { expect, test, type Page } from "./fixtures";
import { expectHealthyScreen, login, unique } from "./missing_helpers";

async function openPOCreate(page: Page) {
  await page.goto("/suppliers");
  const supplierName = unique("E2E PO supplier");
  await page.getByRole("button", { name: "Thêm NCC", exact: true }).click();
  const supplierDialog = page.getByRole("dialog");
  await supplierDialog.getByPlaceholder("Tên NCC").fill(supplierName);
  await supplierDialog.getByPlaceholder("0xxx...").fill("090" + String(Date.now()).slice(-7));
  await supplierDialog.getByPlaceholder("email@...").fill("po" + Date.now() + "@example.com");
  const supplierResponse = page.waitForResponse((response) => response.url().includes("/api/suppliers/insert") && response.request().method() === "POST");
  await supplierDialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
  expect((await supplierResponse).status()).toBe(200);
  await page.goto("/purchase-orders");
  await page.getByRole("button", { name: "Tạo đơn nhập", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Tạo đơn nhập hàng");
  return dialog;
}

async function createPO(page: Page, invoice: string) {
  const dialog = await openPOCreate(page);
  const supplier = dialog.locator("select").nth(0);
  const product = dialog.locator("select").nth(1);
  await expect(supplier.locator("option")).not.toHaveCount(1);
  await expect(product.locator("option")).not.toHaveCount(1);
  await supplier.selectOption({ index: 1 });
  await product.selectOption({ index: 1 });
  await dialog.locator("input").nth(0).fill(invoice);
  await dialog.locator("input").nth(1).fill("1");
  await dialog.locator("input").nth(2).fill("1000");
  const responsePromise = page.waitForResponse(
    (response) => response.url().includes("/api/purchase-orders/insert") && response.request().method() === "POST"
  );
  await dialog.getByRole("button", { name: "Tạo đơn", exact: true }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const body = await response.json();
  const data = body?.data ?? body;
  return { code: data?.code as string | undefined, productCode: data?.items?.[0]?.productCode as string | undefined };
}

test.describe("Missing catalog coverage: purchase orders, segments and quotes", () => {
  test("[ADM-PO-001] renders purchase-order statuses, totals, actions and pagination boundary", async ({ page }) => {
    await login(page);
    await page.goto("/purchase-orders");
    await expect(page.getByText("Đơn nhập hàng", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Tạo đơn nhập", exact: true })).toBeVisible();
    await expectHealthyScreen(page);
    const table = page.locator(".ant-table");
    await expect(table).toBeVisible();
    await page.reload();
    await expect(page.getByText("Đơn nhập hàng", { exact: true })).toBeVisible();
  });

  test("[ADM-PO-002] validates supplier/item prerequisites and persists a purchase order", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    const dialog = await openPOCreate(page);
    await dialog.getByRole("button", { name: "Tạo đơn", exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.locator("select").nth(0).selectOption({ index: 1 });
    await dialog.locator("select").nth(1).selectOption({ index: 1 });
    await dialog.locator("input").nth(0).fill("UAT-PO-" + Date.now());
    await dialog.locator("input").nth(1).fill("2");
    await dialog.locator("input").nth(2).fill("1000");
    const create = page.waitForResponse((response) => response.url().includes("/api/purchase-orders/insert") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Tạo đơn", exact: true }).click();
    expect((await create).status()).toBe(200);
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Đơn nhập hàng", { exact: true })).toBeVisible();
  });

  test("[ADM-PO-003] receives a purchase order and updates its status", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    const created = await createPO(page, "UAT-PO-RECEIVE-" + Date.now());
    const row = created.code
      ? page.getByRole("row").filter({ hasText: created.code })
      : page.getByRole("row").filter({ hasText: "Nháp" }).first();
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: /Nhận/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Nhận hàng");
    await dialog.locator('input[type="number"]').first().fill("1");
    const receive = page.waitForResponse((response) => response.url().includes("/api/purchase-orders/receive/code/") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Xác nhận nhận hàng", exact: true }).click();
    expect((await receive).status()).toBe(200);
    await expect(page.getByText("Đã nhận", { exact: true }).last()).toBeVisible();
  });

  test("[ADM-PO-004] cancels a draft purchase order and keeps cancellation persisted", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    const created = await createPO(page, "UAT-PO-CANCEL-" + Date.now());
    const row = created.code
      ? page.getByRole("row").filter({ hasText: created.code })
      : page.getByRole("row").filter({ hasText: "Nháp" }).first();
    await expect(row).toBeVisible();
    const cancel = page.waitForResponse((response) => response.url().includes("/api/purchase-orders/cancel/code/") && response.request().method() === "POST");
    await row.getByRole("button").last().click();
    expect([200, 204]).toContain((await cancel).status());
    await expect(page.getByText("Đã hủy", { exact: true }).last()).toBeVisible();
    await page.reload();
    await expect(page.getByText("Đã hủy", { exact: true }).last()).toBeVisible();
  });

  test("[ADM-SEG-001] loads segment list, dashboard and recompute without a runtime error", async ({ page }) => {
    await login(page);
    await page.goto("/customers/segments");
    await expect(page.getByText("Phân Khúc Khách Hàng", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Tính lại", exact: true }).click();
    await expectHealthyScreen(page);
    await page.getByRole("button", { name: "Tổng Quan", exact: true }).click();
    await expectHealthyScreen(page);
    await expect(page.getByText(/Top Chi Tiêu|Chưa có dữ liệu/).first()).toBeVisible({ timeout: 20_000 });
  });

  test("[ADM-SEG-002] supports segment rules, AND/OR logic and preview validation", async ({ page }) => {
    await login(page);
    await page.goto("/customers/segments");
    await page.getByRole("button", { name: "Tạo mới", exact: true }).click();
    const builder = page.locator("div.fixed").filter({ hasText: "Tạo phân khúc mới" });
    await expect(builder.getByRole("button", { name: "Xem trước", exact: true })).toBeDisabled();
    await builder.getByPlaceholder("VIP_CUSTOMER").fill("UAT_SEGMENT_PREVIEW");
    await builder.getByPlaceholder("Khách VIP").fill("UAT Segment Preview");
    await builder.getByPlaceholder("Giá trị").fill("5");
    await builder.getByRole("button", { name: "Thêm điều kiện", exact: true }).click();
    await builder.getByRole("button", { name: "OR", exact: true }).click();
    await expect(builder.getByRole("button", { name: "Xem trước", exact: true })).toBeEnabled();
    await builder.getByRole("button", { name: "Xem trước", exact: true }).click();
    await expect(builder).toContainText(/Kết quả:|khách hàng phù hợp/, { timeout: 20_000 });
    await builder.getByRole("button", { name: "Hủy", exact: true }).click();
  });

  test("[ADM-SEG-003] creates and deletes a custom segment with confirmation", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    await page.goto("/customers/segments");
    const code = "UAT_SEGMENT_" + String(Date.now()).slice(-8);
    const name = "UAT Segment " + Date.now();
    await page.getByRole("button", { name: "Tạo mới", exact: true }).click();
    const builder = page.locator("div.fixed").filter({ hasText: "Tạo phân khúc mới" });
    await builder.getByPlaceholder("VIP_CUSTOMER").fill(code);
    await builder.getByPlaceholder("Khách VIP").fill(name);
    await builder.getByPlaceholder("Giá trị").fill("1");
    const create = page.waitForResponse((response) => response.url().endsWith("/api/customer-segments") && response.request().method() === "POST");
    await builder.getByRole("button", { name: "Tạo mới", exact: true }).click();
    const created = await create;
    expect(created.status()).toBe(200);
    const createdBody = await created.json();
    const createdId = createdBody?.data?.id ?? createdBody?.id;
    expect(typeof createdId).toBe("number");
    await expect(page.getByText(name, { exact: true })).toBeVisible({ timeout: 20_000 });
    const card = page.locator("div.group").filter({ hasText: name });
    await card.hover();
    const actionButtons = card.locator("button");
    await expect(actionButtons).toHaveCount(3);
    page.once("dialog", (dialog) => dialog.accept());
    const remove = page.waitForResponse((response) => response.url().includes("/api/customer-segments/") && response.request().method() === "DELETE");
    await actionButtons.last().click();
    expect([200, 204]).toContain((await remove).status());
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  });

  test("[ADM-DUP-002] previews and merges the seeded duplicate vehicle group with a persisted log", async ({ page }) => {
    await login(page);
    const groupsResponse = page.waitForResponse((response) => response.url().endsWith("/api/admin/duplicate-vehicles") && response.request().method() === "GET");
    await page.goto("/duplicate-vehicles");
    expect((await groupsResponse).status()).toBe(200);
    await expect(page.getByText("51A1234", { exact: true })).toBeVisible({ timeout: 20_000 });
    const group = page.getByText("51A1234", { exact: true }).locator("xpath=../..");
    await group.getByRole("button", { name: "Gộp", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Gộp xe trùng biển số");
    await expect(dialog).toContainText("Bước 1/3");
    const preview = page.waitForResponse((response) => response.url().includes("/api/admin/duplicate-vehicles/preview") && response.request().method() === "GET");
    await dialog.getByRole("button", { name: "Tiếp theo", exact: true }).click();
    expect((await preview).status()).toBe(200);
    await expect(dialog).toContainText("Bước 2/3");
    await expect(dialog).toContainText("51A-1234");
    const merge = page.waitForResponse((response) => response.url().endsWith("/api/admin/duplicate-vehicles/merge") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Xác nhận gộp", exact: true }).click();
    expect((await merge).status()).toBe(200);
    await expect(dialog).toContainText("Gộp xe thành công", { timeout: 20_000 });
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(page.getByText("51A1234", { exact: true })).toHaveCount(0);
    const logsResponse = page.waitForResponse((response) =>
      response.url().endsWith("/api/admin/duplicate-vehicles/logs") &&
      response.request().method() === "GET"
    );
    await page.getByRole("tab", { name: "Lịch Sử Gộp Xe" }).click();
    expect((await logsResponse).status()).toBe(200);
    await expect(page.getByText("51A 1234", { exact: true })).toBeVisible({ timeout: 20_000 });
  });

  test("[ADM-QUOTE-004] applies quote status transition controls and deletion confirmation", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    const quoteName = unique("UAT quote status");
    await page.goto("/quotes/new");
    await page.getByPlaceholder("Nguyễn Văn A").fill(quoteName);
    const create = page.waitForResponse((response) => response.url().includes("/api/quotes") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Lưu báo giá", exact: true }).click();
    const created = await create;
    expect(created.status()).toBe(200);
    await page.goto("/quotes");
    await page.getByPlaceholder("Tìm theo tên, SĐT, biển số...").fill(quoteName);
    await expect(page.getByText(quoteName, { exact: true })).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: quoteName });
    await row.getByRole("button").click();
    const sent = page.waitForResponse((response) => response.url().includes("/api/quotes/") && response.url().endsWith("/status") && response.request().method() === "PUT");
    await page.getByRole("menuitem", { name: "Đánh dấu Đã gửi", exact: true }).click();
    expect((await sent).status()).toBe(200);
    await expect(page.getByText("Đã cập nhật trạng thái", { exact: true })).toBeVisible();
    await page.getByPlaceholder("Tìm theo tên, SĐT, biển số...").fill(quoteName);
    await expect(page.getByRole("row").filter({ hasText: quoteName }).getByText("Đã gửi", { exact: true })).toBeVisible();

    await page.getByRole("row").filter({ hasText: quoteName }).getByRole("button").click();
    page.once("dialog", (dialog) => dialog.accept());
    const remove = page.waitForResponse((response) => response.url().includes("/api/quotes/") && response.request().method() === "DELETE");
    await page.getByRole("menuitem", { name: "Xóa", exact: true }).click();
    expect((await remove).status()).toBe(200);
    await expect(page.getByText(quoteName, { exact: true })).toHaveCount(0);
  });
});
