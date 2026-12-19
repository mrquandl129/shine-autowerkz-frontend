import { expect, type Page } from "./fixtures";

export async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(process.env.E2E_USERNAME || "admin");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD || "admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/statistics(?:\?|$)/, { timeout: 30_000 });
}

export async function expectHealthyScreen(page: Page) {
  await expect(page.locator("body")).not.toContainText("Application error");
  await expect(page.locator("body")).not.toContainText("This page could not be found");
}

export function unique(prefix: string) {
  return prefix + " " + Date.now();
}

export async function openOrderFormWithCustomerVehicle(page: Page) {
  await page.goto("/order/create");
  await page.getByRole("button", { name: "Tìm kiếm khách hàng" }).click();
  const customerDialog = page.getByRole("dialog");
  await customerDialog.getByLabel("Từ khóa tìm khách hàng").fill("0901953056");
  await customerDialog.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
  await customerDialog.getByRole("button", { name: "Chọn", exact: true }).click();
  await page.getByText("99A-54321", { exact: false }).first().click();

  return page;
}

async function selectDefaultVehicleModel(page: Page) {
  await page.locator(".ant-select").nth(0).click();
  await page.getByText("Mazda", { exact: true }).last().click();
  await page.locator(".ant-select").nth(1).click();
  await page.getByText("Mazda2", { exact: true }).last().click();
}

export async function openPreparedOrderForm(page: Page) {
  await openOrderFormWithCustomerVehicle(page);
  await selectDefaultVehicleModel(page);

  await page.getByRole("button", { name: "Tìm và chọn dịch vụ..." }).click();
  const serviceDialog = page.getByRole("dialog");
  await serviceDialog.getByPlaceholder("Tìm theo tên hoặc mã dịch vụ...").fill("Rửa Nhanh");
  await serviceDialog.getByRole("button", { name: /Rửa Nhanh/ }).click();
  await expect(page.getByRole("button", { name: /Rửa Nhanh/ }).first()).toBeVisible();
  const orderSelects = page.locator(".ant-select");
  await expect(orderSelects.nth(2)).toBeEnabled({ timeout: 15_000 });
  await orderSelects.nth(2).click();
  await page.locator(".ant-select-item-option").filter({ hasText: "Kích thước S" }).first().click();
  return page;
}

export async function openFirstCustomerDetail(page: Page) {
  await page.goto("/customers");
  const rows = page.locator("tbody tr").filter({ hasNotText: "Không tìm thấy khách hàng nào" });
  if (!(await rows.count())) return null;
  await rows.first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Chi tiết khách hàng");
  return dialog;
}
