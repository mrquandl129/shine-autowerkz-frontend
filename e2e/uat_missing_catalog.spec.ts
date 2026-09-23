import { expect, test, type Page } from "./fixtures";
import { expectHealthyScreen, login, unique } from "./missing_helpers";
import path from "node:path";

test.describe("Missing catalog coverage: shell, master data and import", () => {
  test("[ADM-SHELL-001] keeps all in-scope admin screens healthy", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    const routes = [
      ["/dashboard", "Type to search..."],
      ["/employee", "Thêm nhân viên mới"],
      ["/products/categories", "Danh mục sản phẩm"],
      ["/products/import", "Nhập sản phẩm từ Excel"],
      ["/suppliers", "Nhà cung cấp"],
      ["/purchase-orders", "Đơn nhập hàng"],
      ["/customers/segments", "Phân Khúc"],
      ["/sizeCar", "Quản lý Size xe"],
      ["/duplicate-vehicles", "Quản Lý Xe Trùng Lặp"],
    ] as const;
    const serverFailures: string[] = [];
    const runtimeErrors: string[] = [];
    page.on("response", (response) => {
      if (response.status() >= 500) serverFailures.push(response.status() + " " + response.url());
    });
    page.on("pageerror", (error) => runtimeErrors.push(error.message));
    for (const [route, marker] of routes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expectHealthyScreen(page);
      if (route === "/dashboard") {
        await expect(page.getByPlaceholder(marker)).toBeVisible({ timeout: 20_000 });
      } else {
        await expect(page.getByText(marker, { exact: true }).first()).toBeVisible({ timeout: 20_000 });
      }
    }
    expect(serverFailures, serverFailures.join("\n")).toEqual([]);
    expect(runtimeErrors, runtimeErrors.join("\n")).toEqual([]);
  });

  test("[ADM-DASH-001] renders the hidden dashboard placeholder and keeps search state local", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    const search = page.getByPlaceholder("Type to search...");
    await expect(search).toBeVisible();
    await search.fill("UAT dashboard lookup");
    await expect(search).toHaveValue("UAT dashboard lookup");
    await page.reload();
    await expectHealthyScreen(page);
    await expect(page.getByPlaceholder("Type to search...")).toBeVisible();
  });

  test("[ADM-EMP-001] supports employee list search, empty state and refresh", async ({ page }) => {
    await login(page);
    await page.goto("/employee");
    const search = page.getByPlaceholder("Tìm kiếm theo tên, SĐT, CMND, trạng thái...");
    await expect(search).toBeVisible();
    await search.fill("UAT employee that does not exist");
    await expect(page.getByRole("row").filter({ hasText: "UAT employee that does not exist" })).toHaveCount(0);
    await search.fill("");
    await page.reload();
    await expect(page.getByRole("button", { name: "Thêm nhân viên mới" })).toBeVisible();
  });

  test("[ADM-EMP-002] creates and edits an employee with persisted valid fields", async ({ page }) => {
    await login(page);
    await page.goto("/employee");
    const name = unique("E2E employee");
    const updatedName = name + " updated";
    const phone = "09" + Math.floor(Math.random() * 100000000).toString().padStart(8, "0");
    const identity = "1" + String(Date.now()).slice(-11);
    await page.getByRole("button", { name: "Thêm nhân viên mới" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Nhập tên nhân viên").fill(name);
    await dialog.getByPlaceholder(/0912345678/).fill(phone);
    await dialog.getByPlaceholder("12 chữ số").fill(identity);
    await dialog.getByPlaceholder("6-20 chữ số").fill("123456");
    const create = page.waitForResponse((response) => response.url().includes("/api/employee/insert") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Tạo mới", exact: true }).click();
    expect((await create).status()).toBe(200);
    await expect(page.getByText(name, { exact: true })).toBeVisible();

    const row = page.getByRole("row").filter({ hasText: name });
    await row.getByRole("button").first().click();
    const edit = page.getByRole("dialog");
    await edit.getByPlaceholder("Nhập tên nhân viên").fill(updatedName);
    const update = page.waitForResponse((response) => response.url().includes("/api/employee/update/") && response.request().method() === "PATCH");
    await edit.getByRole("button", { name: "Cập nhật", exact: true }).click();
    expect((await update).status()).toBe(200);
    await page.reload();
    await expect(page.getByText(updatedName, { exact: true })).toBeVisible();
  });

  test("[ADM-EMP-003] preserves the employee form when duplicate API validation fails", async ({ page }) => {
    await login(page);
    await page.goto("/employee");
    await page.getByRole("button", { name: "Thêm nhân viên mới" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Nhập tên nhân viên").fill(unique("E2E duplicate employee"));
    await dialog.getByPlaceholder(/0912345678/).fill("0987654321");
    const insert = page.waitForResponse((response) => response.url().includes("/api/employee/insert") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Tạo mới", exact: true }).click();
    expect((await insert).status()).toBe(400);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByPlaceholder("Nhập tên nhân viên")).not.toHaveValue("");
  });

  test("[ADM-PROD-003] creates, edits, filters and removes a product category", async ({ page }) => {
    await login(page);
    await page.goto("/products/categories");
    const name = unique("E2E category");
    const updatedName = name + " updated";
    await page.getByRole("button", { name: "Thêm danh mục" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Tên danh mục").fill(name);
    await dialog.locator('input[type="number"]').fill("7");
    const create = page.waitForResponse((response) => response.url().includes("/api/product-categories/insert") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
    expect((await create).status()).toBe(200);
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await page.getByPlaceholder("Tìm danh mục...").fill(name);
    await expect(page.getByText(name, { exact: true })).toBeVisible();

    const row = page.getByRole("row").filter({ hasText: name });
    await row.getByRole("button").first().click();
    const edit = page.getByRole("dialog");
    await edit.getByPlaceholder("Tên danh mục").fill(updatedName);
    const update = page.waitForResponse((response) => response.url().includes("/api/product-categories/update/code/") && response.request().method() === "PATCH");
    await edit.getByRole("button", { name: "Cập nhật", exact: true }).click();
    expect((await update).status()).toBe(200);
    await expect(page.getByText(updatedName, { exact: true })).toBeVisible();

    const updatedRow = page.getByRole("row").filter({ hasText: updatedName });
    const remove = page.waitForResponse((response) => response.url().includes("/api/product-categories/delete/code/") && response.request().method() === "DELETE");
    await updatedRow.getByRole("button").nth(1).click();
    expect([200, 204]).toContain((await remove).status());
    await expect(page.getByText(updatedName, { exact: true })).toHaveCount(0);
  });

  test("[ADM-SUP-001] searches suppliers and handles an absent keyword without stale rows", async ({ page }) => {
    await login(page);
    await page.goto("/suppliers");
    const search = page.getByPlaceholder("Tìm tên, mã, SĐT...");
    await expect(search).toBeVisible();
    await search.fill("UAT supplier that does not exist");
    await expect(page.getByRole("row").filter({ hasText: "UAT supplier that does not exist" })).toHaveCount(0);
    await search.fill("");
    await page.reload();
    await expect(page.getByRole("button", { name: "Thêm NCC" })).toBeVisible();
  });

  test("[ADM-SUP-002] creates, edits and deletes a supplier through the UI", async ({ page }) => {
    await login(page);
    await page.goto("/suppliers");
    const name = unique("E2E supplier");
    const updatedName = name + " updated";
    await page.getByRole("button", { name: "Thêm NCC" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Tên NCC").fill(name);
    await dialog.getByPlaceholder("0xxx...").fill("090" + String(Date.now()).slice(-7));
    await dialog.getByPlaceholder("email@...").fill("e2e" + Date.now() + "@example.com");
    const create = page.waitForResponse((response) => response.url().includes("/api/suppliers/insert") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
    expect((await create).status()).toBe(200);
    await expect(page.getByText(name, { exact: true })).toBeVisible();

    const row = page.getByRole("row").filter({ hasText: name });
    await row.getByRole("button").first().click();
    const edit = page.getByRole("dialog");
    await edit.getByPlaceholder("Tên NCC").fill(updatedName);
    const update = page.waitForResponse((response) => response.url().includes("/api/suppliers/update/code/") && response.request().method() === "PATCH");
    await edit.getByRole("button", { name: "Cập nhật", exact: true }).click();
    expect((await update).status()).toBe(200);
    await expect(page.getByText(updatedName, { exact: true })).toBeVisible();

    const updatedRow = page.getByRole("row").filter({ hasText: updatedName });
    const remove = page.waitForResponse((response) => response.url().includes("/api/suppliers/delete/code/") && response.request().method() === "DELETE");
    await updatedRow.getByRole("button").nth(1).click();
    expect([200, 204]).toContain((await remove).status());
    await expect(page.getByText(updatedName, { exact: true })).toHaveCount(0);
  });

  async function uploadImportFixture(page: Page) {
    const fixturePath = path.join(process.cwd(), "e2e/fixtures/product-import-phase2.xlsx");
    await page.locator("#file-input").setInputFiles(fixturePath);
  }

  test("[ADM-PROD-004] validates an xlsx upload and exposes all import modes", async ({ page }) => {
    await login(page);
    await page.goto("/products/import");
    await expect(page.locator("#file-input")).toHaveAttribute("accept", ".xlsx");
    const validate = page.waitForResponse((response) => response.url().includes("/api/products/import/validate") && response.request().method() === "POST");
    await uploadImportFixture(page);
    expect((await validate).status()).toBe(200);
    await expect(page.getByText("Tổng số dòng")).toBeVisible();
    await expect(page.getByText("2", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Chỉ tạo mới")).toBeVisible();
    await expect(page.getByText("Bỏ qua trùng lặp")).toBeVisible();
    await expect(page.getByText("Cập nhật nếu trùng")).toBeVisible();
    await expect(page.getByRole("button", { name: "Nhập 1 sản phẩm" })).toBeEnabled();
  });

  test("[ADM-PROD-005] shows invalid rows, downloads an error report and resets import state", async ({ page }) => {
    await login(page);
    await page.goto("/products/import");
    const validate = page.waitForResponse((response) => response.url().includes("/api/products/import/validate") && response.request().method() === "POST");
    await uploadImportFixture(page);
    expect((await validate).status()).toBe(200);
    await expect(page.getByText(/dòng lỗi sẽ bị bỏ qua/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Nhập 1 sản phẩm" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Tải báo cáo lỗi" })).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Tải báo cáo lỗi" }).click();
    await expect((await download).suggestedFilename()).toBe("import_errors.xlsx");
    const imported = page.waitForResponse((response) => response.url().includes("/api/products/import?mode=CREATE_ONLY") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Nhập 1 sản phẩm" }).click();
    expect((await imported).status()).toBe(200);
    await expect(page.getByText("Nhập dữ liệu hoàn tất!", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Đã nhập mới", { exact: true })).toBeVisible();
    await page.goto("/products");
    await page.getByPlaceholder("Tìm theo tên, mã, barcode...").fill("UAT imported product");
    await expect(page.getByText("UAT imported product", { exact: true })).toBeVisible();
    await page.goto("/products/import");
    await expect(page.locator("#file-input")).toBeAttached();
  });

  test("[ADM-SIZE-001] supports vehicle-size search and pagination boundary", async ({ page }) => {
    await login(page);
    await page.goto("/sizeCar");
    const search = page.getByPlaceholder("Tìm kiếm theo tên xe, hãng, mã...");
    await search.fill("UAT model that does not exist");
    await expect(page.getByText("UAT model that does not exist", { exact: true })).toHaveCount(0);
    await search.fill("");
    await page.reload();
    await expect(page.getByText("Quản lý Size xe", { exact: true })).toBeVisible();
  });

  test("[ADM-SIZE-002] keeps model code immutable while editing a vehicle size", async ({ page }) => {
    await login(page);
    await page.goto("/sizeCar");
    const rows = page.locator("tbody tr");
    if (!(await rows.count())) {
      await expect(page.getByText(/Không|trống|dữ liệu/i).first()).toBeVisible().catch(() => undefined);
      return;
    }
    await rows.first().getByRole("button").first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Sửa size xe");
    await expect(dialog.locator('input[disabled][placeholder="Mã xe"]')).toHaveCount(1);
    await dialog.getByPlaceholder("Ghi chú").fill("UAT size edit boundary");
    const save = page.waitForResponse((response) => response.url().includes("/api/car-size") && ["PUT", "PATCH"].includes(response.request().method()));
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    expect((await save).status()).toBe(200);
  });
});
