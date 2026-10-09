import { expect, test, type Page } from "../fixtures";

const serviceId = "2d969b53-e462-4d42-89b7-744ec9acb6d2";
const wrapped = (data: unknown) => ({ success: true, message: "OK", data });
async function authenticate(page: Page) {
  const baseURL = test.info().project.use.baseURL as string;
  const token = `e30.${Buffer.from(JSON.stringify({ exp: 4102444800 })).toString("base64url")}.test`;
  await page.context().addCookies([{ name: "jwtToken", value: token, url: baseURL }]);
  await page.addInitScript(() => localStorage.setItem("userInfo", JSON.stringify({ username: "review", role: "ADMIN" })));
}

test.use({ timezoneId: "Asia/Ho_Chi_Minh" });

for (const [vehicleSize, expectedPrice] of [["M", 200000], ["XL", 300000]] as const) {
test(`quick invoice ${vehicleSize} sends UUID with correct price, unpaid status and local date`, async ({ page }) => {
  await authenticate(page);
  await page.clock.setFixedTime(new Date("2026-10-09T01:30:00+07:00"));
  let submitted: any;
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    let data: unknown = [];
    if (url.pathname.endsWith("/quick-invoice/recent-vehicles")) data = [{ vehicleId: "v1", licensePlate: "30A-11111", brandCode: "BR1", brandName: "Brand", modelCode: "MD1", modelName: "Model", vehicleSize, customerId: "c1", customerName: "Test customer", customerPhone: "0901234567" }];
    else if (url.pathname.endsWith("/api/services")) data = [{ id: serviceId, name: "UUID wash", category: "WASHING", priceM: 200000, priceOverSize: 300000, active: true, canBeBonus: false, sortOrder: 0 }];
    else if (url.pathname.endsWith("/orders/create-order")) { submitted = request.postDataJSON(); data = "test-order"; }
    else if (url.pathname.endsWith("/orders/test-order")) data = { code: "TEST-ORDER" };
    await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" }, json: wrapped(data) });
  });
  await page.goto("/quick-invoice");
  await page.getByRole("button", { name: /30A-11111/ }).click();
  await page.getByRole("button", { name: /UUID wash/ }).click();
  await page.getByRole("button", { name: "Chưa TT", exact: true }).click();
  await page.getByRole("button", { name: "Tạo hóa đơn", exact: true }).click();
  await expect.poll(() => submitted).toBeTruthy();
  expect(submitted).toMatchObject({ date: "2026-10-09T01:30:00", checkInTime: "01:30:00", paymentStatus: "PENDING", paymentType: "" });
  expect(submitted.orderDetails[0].services[0]).toMatchObject({ serviceCatalogCode: null, serviceItemId: serviceId, adjustedPrice: expectedPrice });
  await expect(page.getByText("Chưa thanh toán", { exact: true }).first()).toBeVisible();
});
}

test("category and brand creation use their wrapped API endpoints and retain both feature modules", async ({ page }) => {
  await authenticate(page);
  let categories: any[] = [];
  let brands: any[] = [];
  let categoryRequest: any;
  let brandRequest: any;
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/service-categories")) {
      if (request.method() === "POST") { categoryRequest = request.postDataJSON(); categories = [{ id: "category1", ...categoryRequest }]; data = categories[0]; }
      else data = categories;
    } else if (path.endsWith("/brands/insert")) { brandRequest = request.postDataJSON(); brands = [{ id: 1, code: "BR1", ...brandRequest }]; data = brands[0]; }
    else if (path.endsWith("/brands/")) data = brands;
    await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" }, json: wrapped(data) });
  });
  await page.goto("/service-categories");
  await page.getByRole("button", { name: "Thêm danh mục", exact: true }).click();
  await page.getByLabel("Tên danh mục *", { exact: true }).fill("Custom wash");
  await page.getByLabel("Code *", { exact: true }).fill("CUSTOM_WASH");
  await page.getByRole("dialog").getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Custom wash", exact: true })).toBeVisible();
  expect(categoryRequest).toMatchObject({ name: "Custom wash", code: "CUSTOM_WASH", active: true });
  await page.getByRole("row", { name: /Custom wash/ }).getByRole("button").first().click();
  await expect(page.getByRole("dialog").getByLabel("Code *", { exact: true })).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: "Hủy", exact: true }).click();
  await page.goto("/vehicles/brands");
  await page.getByRole("button", { name: "Thêm hãng xe", exact: true }).click();
  await page.getByPlaceholder("VD: Toyota, Honda...").fill("Review brand");
  await page.getByRole("dialog").getByRole("button", { name: "Thêm mới", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Review brand", exact: true })).toBeVisible();
  expect(brandRequest).toEqual({ brandName: "Review brand" });
  await expect(page.getByRole("link", { name: "Lịch hẹn", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Quản lý Blog", exact: true })).toBeVisible();
});

test("car size edit reads wrapped API records and preserves existing XL option", async ({ page }) => {
  await authenticate(page);
  const item = { id: 1, brandCode: "BR1", brandName: "Brand", modelCode: "MD1", modelName: "Oversize model", size: "XL", note: "" };
  let updated: any;
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/vehicles/size")) data = [item];
    else if (path.endsWith("/vehicles/size/update")) { updated = route.request().postDataJSON(); data = { ...item, ...updated }; }
    await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" }, json: wrapped(data) });
  });
  await page.goto("/sizeCar");
  await page.getByRole("row", { name: /Oversize model/ }).getByRole("button").click();
  const dialog = page.getByRole("dialog", { name: "Sửa size xe" });
  await expect(dialog.getByRole("combobox")).toHaveText("XL");
  await dialog.getByRole("combobox").click();
  await expect(page.getByRole("option", { name: "XL", exact: true })).toBeVisible();
  await page.getByRole("option", { name: "M", exact: true }).click();
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect.poll(() => updated).toMatchObject({ modelCode: "MD1", size: "M" });
});

test("edit invoice retains persisted vehicles, permits draft removal and submits each vehicle", async ({ page }) => {
  await authenticate(page);
  let submitted: any;
  const vehicle = { id: "v1", licensePlate: "30A-11111", brandId: 1, brandCode: "BR1", brandName: "Brand", modelId: 1, modelCode: "MD1", modelName: "Model", size: "M", imageUrl: "" };
  const service = { id: -1, serviceCode: serviceId, serviceName: "UUID wash", serviceCatalog: { id: -1, code: `SI_${serviceId}`, size: "M", listedPrice: 150000 }, adjustedPrice: 150000, adjustedPriceFlag: true, adjustedPriceReason: "Agreed price", quantity: 1 };
  const detail = { code: "detail1", vehicle, service: [service], employees: [], products: [], status: "PENDING", note: null };
  const order = { id: "test-order", code: "TEST", date: "2026-10-09T00:00:00", checkIn: "01:30:00", checkOut: "", paymentType: "Cash", paymentStatus: "PENDING", totalPrice: 300000, tip: 0, vat: 0, discount: 0, note: null, deleteFlag: false, orderDetails: [detail, { ...detail, code: "detail2", vehicle: { ...vehicle, id: "v2", licensePlate: "30A-22222" } }] };
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let data: unknown = [];
    if (path.endsWith("/orders/test-order")) data = order;
    else if (path.endsWith("/orders/update")) { submitted = request.postDataJSON(); data = order; }
    else if (path.endsWith("/brands/")) data = [{ id: 1, code: "BR1", brandName: "Brand" }];
    else if (path.endsWith("/model/by-brand")) data = [{ id: 1, code: "MD1", modelName: "Model", size: "M" }];
    else if (path.endsWith("/api/services")) data = [{ id: serviceId, name: "UUID wash", category: "WASHING", active: true, priceM: 200000 }, { id: "78c06f3d-8ea4-4d8e-92e1-df3b2ea993b7", name: "Distinct UUID service", category: "WASHING", active: true, priceM: 100000 }];
    await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" }, json: wrapped(data) });
  });
  await page.goto("/order/test-order/edit");
  await expect(page.getByRole("heading", { name: "Xe #2", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Xóa xe", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Thêm xe", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Xe #3", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Xóa xe", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Xe #3", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Thêm Dịch Vụ", exact: true }).first().click();
  await page.getByRole("button", { name: "Tìm và chọn dịch vụ...", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Chọn dịch vụ" });
  await expect(picker.getByRole("button", { name: /UUID wash/ })).toHaveAttribute("aria-disabled", "true");
  await expect(picker.getByRole("button", { name: /Distinct UUID service/ })).toHaveAttribute("aria-disabled", "false");
  await picker.getByRole("button", { name: /Distinct UUID service/ }).click();
  await expect(page.getByRole("button", { name: "Distinct UUID service", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cập Nhật Hóa Đơn", exact: true }).click();
  await expect.poll(() => submitted).toBeTruthy();
  expect(submitted.orderDetails.map((detail: any) => detail.licensePlate)).toEqual(["30A-11111", "30A-22222"]);
  expect(submitted.orderDetails[0].services[0]).toMatchObject({ serviceItemId: serviceId, adjustedPrice: 150000, adjustedPriceReason: "Agreed price" });
});

test("hidden services can be reactivated and custom API categories appear as cards", async ({ page }) => {
  await authenticate(page);
  let active = false;
  let query: string | null = null;
  let activation: unknown;
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    let data: unknown = [];
    const item = () => ({ id: serviceId, name: "Hidden custom service", category: "CUSTOM", active, priceM: 200000, typeDetail: "Custom", canBeBonus: false, sortOrder: 0 });
    if (url.pathname.endsWith("/api/services")) { query = url.searchParams.get("active"); data = query === "false" ? [item()] : []; }
    else if (url.pathname.endsWith(`/services/${serviceId}`)) { activation = request.postDataJSON(); active = true; data = item(); }
    else if (url.pathname.endsWith("/service-categories")) data = [{ id: "custom", code: "CUSTOM", name: "Custom category", active: true, sortOrder: 0 }];
    else if (url.pathname.endsWith("/services/categories")) data = ["WASHING"];
    await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" }, json: wrapped(data) });
  });
  await page.goto("/services");
  const row = page.getByRole("row", { name: /Hidden custom service/ });
  await expect(row).toBeVisible();
  expect(query).toBe("false");
  await row.getByRole("switch").click();
  await expect.poll(() => activation).toEqual({ active: true });
  await expect(row.getByRole("switch")).toBeChecked();
  await page.getByTitle("Danh mục", { exact: true }).click();
  await expect(page.getByText("Custom category", { exact: true })).toBeVisible();
  await page.getByText("Custom category", { exact: true }).click();
  await expect(row).toBeVisible();
});

