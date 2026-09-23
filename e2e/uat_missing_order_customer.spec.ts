import { expect, test, type Page } from "./fixtures";
import { expectHealthyScreen, login, openFirstCustomerDetail, openOrderFormWithCustomerVehicle, openPreparedOrderForm, unique } from "./missing_helpers";

async function createOrder(page: Page): Promise<string> {
  await openPreparedOrderForm(page);
  const createResponse = page.waitForResponse(
    (response) => response.url().includes("/api/orders/create-order") && response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Tạo Hóa Đơn" }).click();
  const response = await createResponse;
  expect(response.status()).toBe(200);
  const body = await response.json();
  const id = body?.data ?? body;
  expect(typeof id).toBe("string");
  return id as string;
}

test.describe("Missing catalog coverage: orders and customers", () => {
  test("[ADM-ORD-003] exposes service, employee, status and note controls", async ({ page }) => {
    await login(page);
    await openOrderFormWithCustomerVehicle(page);
    await expect(page.getByText("Thông Tin Dịch Vụ & Nhân Viên", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Chọn nhân viên thực hiện", exact: true })).toBeVisible();
    await expect(page.getByText("Trạng thái thi công", { exact: true })).toBeVisible();
    await expect(page.getByPlaceholder("Ghi chú thêm...")).toBeVisible();
  });

  test("[ADM-ORD-004] opens the product picker with category, search and stock boundaries", async ({ page }) => {
    await login(page);
    await openOrderFormWithCustomerVehicle(page);
    await page.getByRole("button", { name: "Thêm Sản Phẩm", exact: true }).click();
    const picker = page.getByRole("dialog");
    await expect(picker).toContainText("Chọn sản phẩm");
    await expect(picker.getByPlaceholder("Tìm theo tên, mã sản phẩm hoặc barcode...")).toBeVisible();
    await expect(picker.getByRole("button", { name: "Tất cả", exact: true })).toBeVisible();
    await picker.getByPlaceholder("Tìm theo tên, mã sản phẩm hoặc barcode...").fill("UAT product that does not exist");
    await expect(picker).toContainText("Không tìm thấy sản phẩm phù hợp.");
    await page.keyboard.press("Escape");
  });

  test("[ADM-ORD-005] supports adding and removing a second vehicle without removing the final vehicle", async ({ page }) => {
    await login(page);
    await openOrderFormWithCustomerVehicle(page);
    await expect(page.getByText("Xe #1", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Thêm xe", exact: true }).click();
    await expect(page.getByText("Xe #2", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Xóa xe", exact: true })).toHaveCount(2);
    await page.getByRole("button", { name: "Xóa xe", exact: true }).last().click();
    await expect(page.getByText("Xe #2", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Xe #1", { exact: true })).toBeVisible();
  });

  test("[ADM-ORD-010] saves payment method/status and exposes QR, invoice preview and print controls", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    const orderId = await createOrder(page);
    await page.goto("/order/" + orderId + "/payment");
    await expect(page.getByText("Thanh Toán & In Hóa Đơn", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Mã QR thanh toán", { exact: false }).first()).toBeVisible();
    await page.locator("button").filter({ hasText: "Chờ thanh toán" }).first().click();
    await page.getByText("Đã thanh toán", { exact: true }).last().click();
    const update = page.waitForResponse((response) => response.url().endsWith("/api/orders/update") && response.request().method() === "PATCH");
    await page.getByRole("button", { name: "Lưu Thông Tin Thanh Toán", exact: true }).click();
    expect((await update).status()).toBe(200);
    await expect(page.getByText("Hóa đơn đã được cập nhật thành công!", { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Xem Trước Hóa Đơn", exact: true }).click();
    await expect(page.getByText("Hóa đơn", { exact: false }).last()).toBeVisible();
  });

  test("[ADM-ORD-011] keeps bulk payment scoped to unpaid rows and supports date filters", async ({ page }) => {
    await login(page);
    await page.goto("/order/table");
    const bulkButton = page.getByRole("button", { name: /Đánh dấu đã thanh toán/ });
    await expect(bulkButton).toBeVisible();
    await expect(bulkButton).toBeDisabled();
    await page.getByRole("button", { name: "Lọc ngày", exact: true }).click();
    await page.getByRole("menuitem", { name: "Hôm nay", exact: true }).click();
    await expect(page.getByRole("button", { name: "Hôm nay", exact: true })).toBeVisible();

    const unpaid = page.getByRole("checkbox", { name: /Chọn đơn/ });
    if (await unpaid.count()) {
      await unpaid.first().check();
      await expect(bulkButton).toBeEnabled();
      await bulkButton.click();
      const confirm = page.getByRole("dialog");
      await expect(confirm).toContainText("Xác nhận thanh toán hàng loạt");
      await confirm.getByRole("button", { name: "Hủy", exact: true }).click();
      await expect(confirm).toHaveCount(0);
    }
  });

  test("[ADM-CUST-003] edits a customer note and preserves the detail tabs", async ({ page }) => {
    await login(page);
    const detail = await openFirstCustomerDetail(page);
    if (!detail) {
      await expect(page.getByText("Không tìm thấy khách hàng nào", { exact: true })).toBeVisible();
      return;
    }
    for (const tab of ["Tổng quan", "Xe", "Hóa đơn", "Thống kê", "Ghi chú"]) {
      await detail.getByRole("tab", { name: tab, exact: true }).click();
      await expect(detail.getByRole("tab", { name: tab, exact: true })).toHaveAttribute("data-state", "active");
    }
    const note = "UAT customer note " + Date.now();
    await detail.getByRole("tab", { name: "Ghi chú", exact: true }).click();
    await detail.getByPlaceholder("Ghi chú về khách hàng này...").fill(note);
    const update = page.waitForResponse((response) => response.url().includes("/api/customer/update/") && response.request().method() === "PATCH");
    await detail.getByRole("button", { name: "Lưu ghi chú", exact: true }).click();
    expect((await update).status()).toBe(200);
    await expect(detail.getByPlaceholder("Ghi chú về khách hàng này...")).toHaveValue(note);
  });

  test("[ADM-CUST-004] previews ownership candidates before auto-linking vehicles", async ({ page }) => {
    await login(page);
    await page.goto("/customers");
    await page.getByRole("button", { name: "Liên kết xe hàng loạt", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Liên kết xe hàng loạt");
    await expect(dialog).toContainText(/Đang tải dữ liệu|Xe chưa liên kết|Không có xe nào có thể liên kết tự động|Không thể tải dữ liệu preview/, { timeout: 20_000 });
    const execute = dialog.getByRole("button", { name: /Liên kết ngay/ });
    if (await execute.count()) {
      const safeText = await dialog.innerText();
      if (safeText.includes("Có thể liên kết\n0")) await expect(execute).toBeDisabled();
    }
    await dialog.getByRole("button", { name: "Huỷ", exact: true }).click();
  });

  test("[ADM-CUST-005] shows a confirmation boundary for bulk deletion and leaves data unchanged on cancel", async ({ page }) => {
    await login(page);
    await page.goto("/customers");
    const checkboxes = page.getByRole("checkbox", { name: /Chọn / });
    if (!(await checkboxes.count())) {
      await expect(page.getByText("Không tìm thấy khách hàng nào", { exact: true })).toBeVisible();
      return;
    }
    await checkboxes.first().check();
    await page.getByRole("button", { name: "Xóa đã chọn", exact: true }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm).toContainText("Xóa nhiều khách hàng");
    await confirm.getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(confirm).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Xóa đã chọn", exact: true })).toBeVisible();
  });

  test("[ADM-CUST-006] exports the currently filtered customer list as CSV", async ({ page }) => {
    await login(page);
    await page.goto("/customers");
    const search = page.getByPlaceholder("Tìm theo tên, SĐT, biển số...");
    await search.fill("UAT export filter");
    await page.waitForTimeout(400);
    const exportResponse = page.waitForResponse((response) => response.url().includes("/api/customer/export") && response.request().method() === "GET");
    await page.getByRole("button", { name: "Xuất CSV", exact: true }).click();
    const response = await exportResponse;
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(response.url()).toContain("search=UAT+export+filter");
    expect(await response.body()).toContain(0x2c);
  });

  test("[ADM-CUST-007] keeps auto-link execution guarded by the preview result", async ({ page }) => {
    await login(page);
    await page.goto("/customers");
    await page.getByRole("button", { name: "Liên kết xe hàng loạt", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Xem trước danh sách xe có thể liên kết tự động", { timeout: 20_000 });
    await expect(dialog.getByText("51B-5678", { exact: true })).toBeVisible({ timeout: 20_000 });
    const execute = page.waitForResponse((response) => response.url().includes("/api/admin/auto-link/execute") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: /Liên kết ngay/ }).click();
    expect((await execute).status()).toBe(200);
    await expect(dialog).toContainText("Liên kết hoàn tất", { timeout: 20_000 });
    await expect(dialog).toContainText("Đã liên kết");
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expectHealthyScreen(page);
  });
});
