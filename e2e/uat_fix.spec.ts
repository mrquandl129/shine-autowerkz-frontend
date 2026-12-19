import { expect, test, type Page } from "./fixtures";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

test("UAT fix: quote create response and detail page", async ({ page }) => {
  await login(page);
  const customerName = `UAT_Quote_Fix_${Date.now()}`;
  await page.goto("/quotes/new");
  await page.getByPlaceholder("Nguyễn Văn A").fill(customerName);
  const createResponse = page.waitForResponse(
    (response) => response.url().includes("/api/quotes") && response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Lưu báo giá" }).click();
  const response = await createResponse;
  const body = await response.json();
  console.log("UAT_QUOTE_CREATE_RESPONSE=" + JSON.stringify(body));
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/\/quotes\/[0-9a-f-]+$/);
  await page.screenshot({ path: "test-results/uat-fix/quote-detail-after-fix.png", fullPage: true });
  console.log("UAT_QUOTE_DETAIL_BODY=" + (await page.locator("body").innerText()).slice(0, 500));

  await page.getByPlaceholder("Ghi chú thêm...").fill("UAT quote detail retest");
  const updateResponse = page.waitForResponse(
    (r) => r.url().includes("/api/quotes/") && r.request().method() === "PUT"
  );
  await page.getByRole("button", { name: "Lưu báo giá" }).click();
  expect((await updateResponse).status()).toBe(200);
  await expect(page.getByText("Đã cập nhật báo giá")).toBeVisible();

  await page.goto("/quotes");
  const search = page.getByPlaceholder("Tìm theo tên, SĐT, biển số...");
  await search.fill(customerName);
  await expect(page.getByText(customerName, { exact: true })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: customerName });
  await row.getByRole("button").click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("menuitem", { name: "Xóa" }).click();
  await expect(page.getByText("Đã xóa báo giá")).toBeVisible();
  await search.fill(customerName);
  await expect(page.getByText(customerName, { exact: true })).toHaveCount(0);
});

test("UAT fix cleanup: remove leftover UAT quote fixtures", async ({ page }) => {
  await login(page);
  await page.goto("/quotes");
  const search = page.getByPlaceholder("Tìm theo tên, SĐT, biển số...");
  await search.fill("UAT_Quote_Fix_");
  await page.waitForTimeout(800);
  while (await page.getByRole("row").filter({ hasText: "UAT_Quote_Fix_" }).count()) {
    const row = page.getByRole("row").filter({ hasText: "UAT_Quote_Fix_" }).first();
    await row.getByRole("button").click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("menuitem", { name: "Xóa" }).click();
    await page.waitForTimeout(400);
  }
  await expect(page.getByRole("row").filter({ hasText: "UAT_Quote_Fix_" })).toHaveCount(0);
});

test("UAT fix: create order, detail, edit and payment UI flow", async ({ page }) => {
  await login(page);
  await page.goto("/order/create");
  await page.getByRole("button", { name: "Tìm kiếm khách hàng" }).click();
  const customerDialog = page.getByRole("dialog");
  await customerDialog.getByLabel("Từ khóa tìm khách hàng").fill("0901953056");
  await customerDialog.getByRole("button", { name: "Tìm kiếm" }).click();
  await expect(customerDialog.getByText("UAT_Customer_001", { exact: true })).toBeVisible();
  await customerDialog.getByRole("button", { name: "Chọn" }).click();

  await expect(page.getByText("99A-54321", { exact: false }).first()).toBeVisible();
  await page.getByText("99A-54321", { exact: false }).first().click();

  const orderSelects = page.locator(".ant-select");
  console.log("UAT_ORDER_SELECT_COUNT=" + (await orderSelects.count()));
  await orderSelects.nth(0).click();
  await page.getByText("Mazda", { exact: true }).last().click();
  await orderSelects.nth(1).click();
  await expect(page.getByText("Mazda2", { exact: true }).last()).toBeVisible();
  await page.getByText("Mazda2", { exact: true }).last().click();

  await page.getByRole("button", { name: "Tìm và chọn dịch vụ..." }).click();
  const serviceDialog = page.getByRole("dialog");
  await serviceDialog.getByPlaceholder("Tìm theo tên hoặc mã dịch vụ...").fill("Rửa Nhanh");
  await serviceDialog.getByRole("button", { name: /Rửa Nhanh/ }).click();
  await orderSelects.nth(2).click();
  const catalogOptions = page.locator(".ant-select-item-option");
  console.log("UAT_ORDER_CATALOG_OPTIONS=" + (await catalogOptions.allTextContents()).join(" | "));
  await catalogOptions.filter({ hasText: "Kích thước S" }).first().click();
  console.log("UAT_ORDER_BODY_AFTER_SERVICE=" + (await page.locator("body").innerText()).slice(-1600));
  await page.screenshot({ path: "test-results/uat-fix/order-ready-to-submit.png", fullPage: true });
  const createResponse = page.waitForResponse(
    (response) => response.url().includes("/api/orders/create-order") && response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Tạo Hóa Đơn" }).click();
  const response = await createResponse;
  const responseBody = await response.json();
  const orderId = responseBody?.data ?? responseBody;
  console.log(`UAT_ORDER_CREATE_RESPONSE=${response.status()} ${JSON.stringify(responseBody)}`);
  expect(response.status()).toBe(200);
  expect(typeof orderId).toBe("string");
  await expect(page).toHaveURL("/order/table", { timeout: 15_000 });

  const detailResponse = page.waitForResponse(
    (r) => r.url().includes(`/api/orders/${orderId}`) && r.request().method() === "GET"
  );
  await page.goto(`/order/${orderId}`);
  console.log("UAT_ORDER_DETAIL_RESPONSE=" + (await detailResponse).status() + " " + JSON.stringify(await (await detailResponse).json()));
  await expect(page.getByRole("heading", { name: "Chi Tiết Hóa Đơn" })).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: "test-results/uat-fix/order-detail-after-create.png", fullPage: true });

  await page.goto(`/order/${orderId}/edit`);
  await expect(page.getByText("Chỉnh sửa hóa đơn", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: "test-results/uat-fix/order-edit.png", fullPage: true });
  await page.getByPlaceholder("Ghi chú thêm...").last().fill("UAT order edit retest");
  const editResponse = page.waitForResponse(
    (r) => r.url().endsWith("/api/orders/update") && r.request().method() === "PATCH"
  );
  await page.getByRole("button", { name: "Cập Nhật Hóa Đơn" }).click();
  expect((await editResponse).status()).toBe(200);
  await expect(page).toHaveURL("/order/table", { timeout: 15_000 });

  await page.goto(`/order/${orderId}/payment`);
  await expect(page.getByText("Thanh Toán & In Hóa Đơn", { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: "test-results/uat-fix/order-payment.png", fullPage: true });
  const paymentStatusTrigger = page.locator("button").filter({ hasText: "Chờ thanh toán" }).first();
  await paymentStatusTrigger.click();
  await page.getByText("Đã thanh toán", { exact: true }).last().click();
  const paymentResponse = page.waitForResponse(
    (r) => r.url().endsWith("/api/orders/update") && r.request().method() === "PATCH"
  );
  await page.getByRole("button", { name: "Lưu Thông Tin Thanh Toán" }).click();
  expect((await paymentResponse).status()).toBe(200);
  await expect(page.getByText("Hóa đơn đã được cập nhật thành công!", { exact: true })).toBeVisible({ timeout: 10_000 });
});

test("UAT fix: quick invoice creates and shows print bill", async ({ page }) => {
  await login(page);
  await page.goto("/quick-invoice");
  const vehicleSearch = page.getByPlaceholder("Nhập biển số xe hoặc SĐT...");
  await vehicleSearch.fill("99A-54321");
  await expect(page.getByText("99A-54321", { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button").filter({ hasText: "99A-54321" }).first().click();
  await expect(page.getByPlaceholder("Tìm dịch vụ...")).toBeVisible({ timeout: 10_000 });
  await page.getByPlaceholder("Tìm dịch vụ...").fill("Rửa Nhanh");
  await page.getByRole("button").filter({ hasText: "Rửa Nhanh | Quick Wash" }).first().click();
  await expect(page.getByText("150.000đ", { exact: true }).last()).toBeVisible();
  const createResponse = page.waitForResponse(
    (r) => r.url().includes("/api/orders/create-order") && r.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Tạo hóa đơn", exact: true }).click();
  const response = await createResponse;
  const responseBody = await response.json();
  console.log("UAT_QUICK_INVOICE_CREATE_RESPONSE=" + response.status() + " " + JSON.stringify(responseBody));
  expect(response.status()).toBe(200);
  await expect(page.getByText("HÓA ĐƠN DỊCH VỤ", { exact: true })).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: "test-results/uat-fix/quick-invoice-created.png", fullPage: true });
});
