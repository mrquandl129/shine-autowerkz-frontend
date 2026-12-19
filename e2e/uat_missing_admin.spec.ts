import { expect, test, type Page } from "./fixtures";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

async function expectHealthyScreen(page: Page) {
  await expect(page.locator("body")).not.toContainText("Application error");
  await expect(page.locator("body")).not.toContainText("This page could not be found");
}

test.describe("Missing admin coverage", () => {
  test("renders the missing-module routes without runtime or server failures", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);

    const routes = [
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
    const pageErrors: string[] = [];
    page.on("response", (response) => {
      if (response.status() >= 500) {
        serverFailures.push(`${response.status()} ${response.request().method()} ${response.url()}`);
      }
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));

    for (const [path, heading] of routes) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expectHealthyScreen(page);
      await expect(page.getByText(heading, { exact: true }).first()).toBeVisible({ timeout: 20_000 });
    }

    expect(serverFailures, serverFailures.join("\n")).toEqual([]);
    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
  });

  test("validates employee required and formatted fields without creating a record", async ({ page }) => {
    await login(page);
    await page.goto("/employee");
    await page.getByRole("button", { name: "Thêm nhân viên mới" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Tạo mới nhân viên");
    await dialog.getByRole("button", { name: "Tạo mới", exact: true }).click();

    await expect(dialog).toContainText("Tên nhân viên là bắt buộc");
    await expect(dialog).toContainText("Số điện thoại là bắt buộc");

    await dialog.getByPlaceholder(/0912345678/).fill("0123");
    await dialog.getByPlaceholder("12 chữ số").fill("123");
    await dialog.getByPlaceholder("6-20 chữ số").fill("1");
    await dialog.getByRole("button", { name: "Tạo mới", exact: true }).click();

    await expect(dialog).toContainText("Số điện thoại phải có đúng 10 số");
    await expect(dialog).toContainText("Số căn cước công dân phải gồm đúng 12 chữ số");
    await expect(dialog).toContainText("Số tài khoản ngân hàng không hợp lệ");
    await expect(dialog).toBeVisible();
  });

  test("keeps category and supplier dialogs open when required name is missing", async ({ page }) => {
    await login(page);

    await page.goto("/products/categories");
    await page.getByRole("button", { name: "Thêm danh mục" }).click();
    const categoryDialog = page.getByRole("dialog");
    await expect(categoryDialog).toContainText("Thêm danh mục");
    await categoryDialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
    await expect(categoryDialog).toBeVisible();

    await page.goto("/suppliers");
    await page.getByRole("button", { name: "Thêm NCC" }).click();
    const supplierDialog = page.getByRole("dialog");
    await expect(supplierDialog).toContainText("Thêm nhà cung cấp");
    await supplierDialog.getByRole("button", { name: "Thêm mới", exact: true }).click();
    await expect(supplierDialog).toBeVisible();
  });

  test("enforces segment builder prerequisites before preview and save", async ({ page }) => {
    await login(page);
    await page.goto("/customers/segments");
    await page.getByRole("button", { name: "Tạo mới", exact: true }).click();

    const builder = page.locator("div.fixed").filter({ hasText: "Tạo phân khúc mới" });
    await expect(builder).toBeVisible();
    await expect(builder.getByRole("button", { name: "Xem trước", exact: true })).toBeDisabled();
    await expect(builder.getByRole("button", { name: "Tạo mới", exact: true })).toBeDisabled();

    await builder.getByPlaceholder("VIP_CUSTOMER").fill("UAT_MISSING_SEGMENT");
    await builder.getByPlaceholder("Khách VIP").fill("UAT Missing Segment");
    await expect(builder.getByRole("button", { name: "Tạo mới", exact: true })).toBeEnabled();

    await builder.getByPlaceholder("Giá trị").fill("5");
    await expect(builder.getByRole("button", { name: "Xem trước", exact: true })).toBeEnabled();
    await builder.getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(builder).toHaveCount(0);
  });

  test("keeps purchase-order create dialog open until supplier and product are selected", async ({ page }) => {
    await login(page);
    await page.goto("/purchase-orders");
    await page.getByRole("button", { name: "Tạo đơn nhập" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Tạo đơn nhập hàng");
    await dialog.getByRole("button", { name: "Tạo đơn", exact: true }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Nhà cung cấp *");
    await expect(dialog).toContainText("Danh sách sản phẩm");

    await dialog.getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("checks import and vehicle-size capability boundaries", async ({ page }) => {
    await login(page);

    await page.goto("/products/import");
    const fileInput = page.locator('input[type="file"]#file-input');
    await expect(fileInput).toHaveAttribute("accept", ".xlsx");
    await expect(page.getByText("Chỉ hỗ trợ file .xlsx")).toBeVisible();

    await page.goto("/sizeCar");
    await expect(page.getByText("Quản lý Size xe", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Thêm size xe/ })).toHaveCount(0);

    const editButtons = page.locator('button').filter({ has: page.locator("svg") });
    if (await editButtons.count()) {
      const rows = page.locator("tbody tr");
      if (await rows.count()) {
        await rows.first().getByRole("button").click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toContainText("Sửa size xe");
        await expect(dialog.locator('input[disabled]')).toHaveCount(1);
        await dialog.getByRole("button", { name: "Hủy", exact: true }).click();
      }
    }
  });

  test("loads duplicate-vehicle history and customer-segment dashboard tabs", async ({ page }) => {
    await login(page);

    await page.goto("/duplicate-vehicles");
    await page.getByRole("tab", { name: "Lịch Sử Gộp Xe" }).click();
    await expectHealthyScreen(page);
    await expect(page.getByRole("tab", { name: "Lịch Sử Gộp Xe" })).toHaveAttribute("data-state", "active");

    await page.goto("/customers/segments");
    await page.getByRole("button", { name: "Tổng Quan", exact: true }).click();
    await expectHealthyScreen(page);
    await expect(page.getByText("Tổng Quan", { exact: true }).last()).toBeVisible();
  });

  test("opens customer detail tabs and auto-link preview without executing mutations", async ({ page }) => {
    await login(page);
    await page.goto("/customers");
    await expect(page.getByText("Quản lý Khách Hàng", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Liên kết xe hàng loạt" }).click();
    const autoLinkDialog = page.getByRole("dialog");
    await expect(autoLinkDialog).toContainText("Liên kết xe hàng loạt");
    await expect(autoLinkDialog).toContainText(/Đang tải dữ liệu|Không có|xe có thể liên kết|preview/i, { timeout: 20_000 });
    await autoLinkDialog.getByRole("button", { name: "Huỷ", exact: true }).click();

    const rows = page.locator("tbody tr").filter({ hasNotText: "Không tìm thấy khách hàng nào" });
    if (await rows.count()) {
      await rows.first().click();
      const detail = page.getByRole("dialog");
      await expect(detail).toContainText("Chi tiết khách hàng");
      for (const tab of ["Tổng quan", "Xe", "Hóa đơn", "Thống kê", "Ghi chú"]) {
        await detail.getByRole("tab", { name: tab, exact: true }).click();
        await expect(detail.getByRole("tab", { name: tab, exact: true })).toHaveAttribute("data-state", "active");
      }
    }
  });
});
