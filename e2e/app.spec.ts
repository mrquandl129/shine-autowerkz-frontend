import { expect, test, type Page } from "./fixtures";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

test("renders the login screen", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Đăng nhập", { exact: true }).first()).toBeVisible();
  await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
  await expect(page.getByLabel("Mật khẩu")).toBeVisible();
});

test.describe("authenticated Docker flows", () => {
  test("logs in and loads the real dashboard API", async ({ page }) => {
    await login(page);
    await expect(page.getByText("Executive Dashboard")).toBeVisible();
    await expect(page.getByText("Doanh thu hôm nay")).toBeVisible({ timeout: 30_000 });
  });

  test("loads orders and services from the backend", async ({ page }) => {
    await login(page);

    const ordersResponse = page.waitForResponse(
      (response) => response.url().includes("/api/orders/") && response.request().method() === "GET"
    );
    await page.goto("/order/table");
    await expect(page.getByText("Quản lý đơn hàng", { exact: true })).toBeVisible();
    await expect((await ordersResponse).status()).toBe(200);

    const servicesResponse = page.waitForResponse(
      (response) => response.url().includes("/api/services") && response.request().method() === "GET"
    );
    await page.goto("/services");
    await expect(page.getByRole("heading", { name: "Bảng Giá Dịch Vụ" })).toBeVisible();
    await expect((await servicesResponse).status()).toBe(200);
  });

  test("loads models after selecting a brand in the real order form", async ({ page }) => {
    await login(page);
    await page.goto("/order/create");

    await page.locator(".ant-select").nth(0).click();
    await page.getByText("Mazda", { exact: true }).last().click();

    await page.locator(".ant-select").nth(1).click();
    await expect(page.getByText("Mazda2", { exact: true })).toBeVisible();
    await page.getByText("Mazda2", { exact: true }).click();
    await expect(page.getByText("S", { exact: true }).filter({ visible: true }).last()).toBeVisible();
  });

  test("creates, updates, refreshes, and deletes a service through the UI", async ({ page }) => {
    await login(page);
    await page.goto("/services");
    await expect(page.getByRole("heading", { name: "Bảng Giá Dịch Vụ" })).toBeVisible();

    const createdName = `E2E service ${Date.now()}`;
    const updatedName = `${createdName} updated`;

    await page.getByRole("button", { name: "Thêm dịch vụ" }).click();
    const addDialog = page.getByRole("dialog");
    await addDialog.locator("input").first().fill(createdName);
    await addDialog.getByRole("combobox").click();
    await page.getByText("Rửa xe", { exact: true }).last().click();

    const createResponse = page.waitForResponse(
      (response) => response.url().includes("/api/services") && response.request().method() === "POST"
    );
    await addDialog.getByRole("button", { name: "Thêm dịch vụ", exact: true }).click();
    await expect((await createResponse).status()).toBe(200);
    await expect(page.getByText(createdName, { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByText(createdName, { exact: true })).toBeVisible();

    await page.getByText(createdName, { exact: true }).click();
    const editDialog = page.getByRole("dialog");
    await editDialog.locator("input").first().fill(updatedName);
    const updateResponse = page.waitForResponse(
      (response) => response.url().includes("/api/services/") && response.request().method() === "PUT"
    );
    await editDialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect((await updateResponse).status()).toBe(200);
    await expect(page.getByText(updatedName, { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByText(updatedName, { exact: true })).toBeVisible();

    await page.getByText(updatedName, { exact: true }).click();
    page.once("dialog", (dialog) => dialog.accept());
    const deleteResponse = page.waitForResponse(
      (response) => response.url().includes("/api/services/") && response.request().method() === "DELETE"
    );
    await page.getByRole("dialog").getByRole("button", { name: "Xóa", exact: true }).click();
    await expect((await deleteResponse).status()).toBe(200);
    await expect(page.getByText(updatedName, { exact: true })).toHaveCount(0);

    await page.reload();
    await expect(page.getByText(updatedName, { exact: true })).toHaveCount(0);
  });

  test("validates and performs customer and vehicle CRUD through the UI", async ({ page }) => {
    await login(page);
    await page.goto("/customers");
    await expect(page.getByRole("heading", { name: "Quản lý Khách Hàng" })).toBeVisible();

    const customerName = "E2E customer " + Date.now();
    const updatedCustomerName = customerName + " updated";
    const stamp = String(Date.now()).slice(-7);
    const phone = "090" + stamp;
    const plate = "99A-" + stamp.slice(-5);
    const updatedPlate = "98B-" + stamp.slice(-5);

    await page.getByRole("button", { name: "Thêm khách hàng" }).click();
    const addDialog = page.getByRole("dialog");
    const addInputs = addDialog.locator("input");
    await addInputs.nth(0).fill(customerName);
    await addInputs.nth(1).fill("123");
    await addDialog.getByRole("button", { name: "Tạo khách hàng", exact: true }).click();
    await expect(addDialog.getByText("Số điện thoại không hợp lệ")).toBeVisible();
    await addInputs.nth(1).fill(phone);

    const createResponse = page.waitForResponse(
      (response) => response.url().includes("/api/customer/insert") && response.request().method() === "POST"
    );
    await addDialog.getByRole("button", { name: "Tạo khách hàng", exact: true }).click();
    await expect((await createResponse).status()).toBe(200);

    const search = page.getByPlaceholder("Tìm theo tên, SĐT, biển số...");
    await search.fill(customerName);
    await expect(page.getByText(customerName, { exact: true })).toBeVisible();

    await page.getByText(customerName, { exact: true }).click();
    const detailDialog = page.getByRole("dialog");
    await detailDialog.getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
    const editDialog = page.getByRole("dialog");
    await editDialog.locator("input").first().fill(updatedCustomerName);
    const updateResponse = page.waitForResponse(
      (response) => response.url().includes("/api/customer/update/") && response.request().method() === "PATCH"
    );
    await editDialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
    await expect((await updateResponse).status()).toBe(200);

    await page.reload();
    await search.fill(updatedCustomerName);
    await expect(page.getByText(updatedCustomerName, { exact: true })).toBeVisible();

    await page.getByText(updatedCustomerName, { exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
    const vehicleDialog = page.getByRole("dialog");
    await vehicleDialog.getByRole("button", { name: "Thêm xe", exact: true }).click();
    const plateInput = vehicleDialog.getByPlaceholder("29A-12345");
    await plateInput.fill(plate);
    await expect(vehicleDialog.getByRole("button", { name: "Lưu", exact: true })).toBeEnabled({ timeout: 10_000 });
    const createVehicleResponse = page.waitForResponse(
      (response) => response.url().includes("/api/customer/") && response.url().includes("/vehicles") && response.request().method() === "POST"
    );
    await vehicleDialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect((await createVehicleResponse).status()).toBe(200);
    await expect(vehicleDialog.getByText(plate, { exact: true })).toBeVisible();

    const vehicleCard = vehicleDialog.getByText(plate, { exact: true }).locator("xpath=../..");
    await vehicleCard.locator("button").first().click();
    await vehicleDialog.getByPlaceholder("29A-12345").fill(updatedPlate);
    const updateVehicleResponse = page.waitForResponse(
      (response) => response.url().includes("/vehicles/") && response.request().method() === "PATCH"
    );
    await vehicleDialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect((await updateVehicleResponse).status()).toBe(200);
    await expect(vehicleDialog.getByText(updatedPlate, { exact: true })).toBeVisible();
    await page.reload();
    await search.fill(updatedCustomerName);
    await page.getByText(updatedCustomerName, { exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
    const refreshedVehicleDialog = page.getByRole("dialog");
    await expect(refreshedVehicleDialog.getByText(updatedPlate, { exact: true })).toBeVisible();
    const updatedVehicleCard = refreshedVehicleDialog.getByText(updatedPlate, { exact: true }).locator("xpath=../..");
    const removeVehicleButton = updatedVehicleCard.locator("button").nth(1);
    await removeVehicleButton.scrollIntoViewIfNeeded();
    await removeVehicleButton.click({ force: true });
    const removeDialog = page.getByRole("dialog").last();
    const removeResponse = page.waitForResponse(
      (response) => response.url().includes("/vehicles/") && response.request().method() === "DELETE"
    );
    await removeDialog.getByRole("button", { name: "Gỡ xe", exact: true }).click({ force: true });
    await expect((await removeResponse).status()).toBe(200);
    await expect(refreshedVehicleDialog.getByText(updatedPlate, { exact: true })).toHaveCount(0);

    await refreshedVehicleDialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await page.getByText(updatedCustomerName, { exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Xóa", exact: true }).click();
    const confirmDialog = page.getByRole("dialog").last();
    const deleteResponse = page.waitForResponse(
      (response) => response.url().includes("/api/customer/delete/") && response.request().method() === "DELETE"
    );
    await confirmDialog.getByRole("button", { name: "Xóa", exact: true }).click();
    await expect((await deleteResponse).status()).toBe(200);
    await search.fill(updatedCustomerName);
    await expect(page.getByText(updatedCustomerName, { exact: true })).toHaveCount(0);
  });

  test("creates, updates, and archives a product, then adjusts inventory", async ({ page }) => {
    await login(page);
    await page.goto("/products");
    await expect(page.getByRole("heading", { name: "Quản lý Sản phẩm" })).toBeVisible();

    const productName = "E2E product " + Date.now();
    const updatedProductName = productName + " updated";

    await page.getByRole("button", { name: "Thêm sản phẩm" }).click();
    const productDialog = page.getByRole("dialog");
    const productInputs = productDialog.locator("input");
    await productInputs.nth(0).fill(productName);
    await productInputs.nth(5).fill("100000");
    const createResponse = page.waitForResponse(
      (response) => response.url().includes("/api/products/insert") && response.request().method() === "POST"
    );
    await productDialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
    await expect((await createResponse).status()).toBe(200);
    await expect(page.getByText(productName, { exact: true })).toBeVisible();

    const search = page.getByPlaceholder("Tìm theo tên, mã, barcode...");
    await search.fill(productName);
    await page.reload();
    await search.fill(productName);
    const row = page.getByRole("row").filter({ hasText: productName });
    await expect(row).toBeVisible();
    await row.locator("button").first().click();
    const editDialog = page.getByRole("dialog");
    await editDialog.locator("input").first().fill(updatedProductName);
    const updateResponse = page.waitForResponse(
      (response) => response.url().includes("/api/products/update/code/") && response.request().method() === "PATCH"
    );
    await editDialog.getByRole("button", { name: "Cập nhật", exact: true }).click();
    await expect((await updateResponse).status()).toBe(200);
    await expect(page.getByText(updatedProductName, { exact: true })).toBeVisible();

    await page.goto("/inventory");
    await expect(page.getByRole("heading", { name: "Kho hàng" })).toBeVisible();
    await page.getByRole("button", { name: /Điều chỉnh tồn kho/ }).click();
    const adjustDialog = page.getByRole("dialog");
    const productOption = adjustDialog
      .locator("select")
      .first()
      .locator("option")
      .filter({ hasText: updatedProductName })
      .first();
    const productValue = await productOption.getAttribute("value");
    expect(productValue).toBeTruthy();
    await adjustDialog.locator("select").first().selectOption(productValue as string);
    await adjustDialog.locator("input").first().fill("2");
    const adjustResponse = page.waitForResponse(
      (response) => response.url().includes("/api/inventory/adjust") && response.request().method() === "POST"
    );
    await adjustDialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect((await adjustResponse).status()).toBe(200);
    await expect(page.getByText(updatedProductName, { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText(updatedProductName, { exact: true })).toBeVisible();

    await page.goto("/products");
    await search.fill(updatedProductName);
    const updatedRow = page.getByRole("row").filter({ hasText: updatedProductName });
    await updatedRow.locator("button").nth(1).click();
    await expect(updatedRow).toHaveCount(0);
    await page.reload();
    await search.fill(updatedProductName);
    await expect(page.getByRole("row").filter({ hasText: updatedProductName })).toHaveCount(0);
  });
});
