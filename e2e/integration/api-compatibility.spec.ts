import { expect, request, test, type APIRequestContext, type APIResponse } from "@playwright/test";

// Mutating tests are opt-in and only target a disposable API on this computer.
const apiUrl = process.env.INTEGRATION_API_URL;
const localApi = apiUrl && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(apiUrl).hostname);
const suffix = Date.now().toString().slice(-8);
const fixtureDate = "2027-01-17";
type Catalog = { code: string; price: number; serviceName: string };
type Product = { code: string; currentStock: number };
type Detail = { code: string; service: { serviceName: string; adjustedPrice: number; serviceCatalog: { code: string } }[] };
type Order = { id: string; code: string; totalPrice: number; paymentStatus: string; orderDetails: Detail[] };
type Purchase = { code: string; status: string; items: { productCode: string; receivedQuantity: number }[] };
type Quote = { id: string; quoteCode: string };

test.describe.serial("feature compatibility and production ServiceItem bridge", () => {
  test.skip(!localApi, "Set INTEGRATION_API_URL to an isolated local test API before running mutations");
  let api: APIRequestContext;
  let customerId: string;
  let serviceId: string;
  let legacy: Catalog;
  let product: Product;
  let secondProduct: Product;
  let supplierCode: string;
  let siOrder: Order;

  async function unwrap<T>(response: APIResponse): Promise<T> {
    expect(response.ok(), `HTTP ${response.status()}: ${await response.text()}`).toBeTruthy();
    const json = await response.json();
    expect(json.success).toBe(true);
    return json.data as T;
  }

  async function stock(code: string) {
    return (await unwrap<Product>(await api.get(`products/code/${code}`))).currentStock;
  }

  function orderBody(services: unknown[], index: number, products: unknown[] = []) {
    return {
      customerId, date: `${fixtureDate}T01:30:00`, checkInTime: "01:30:00",
      paymentType: "Unpaid", paymentStatus: "PENDING", totalPrice: 150000,
      tip: 0, vat: 0, discount: 0, note: `Integration ${suffix}`,
      orderDetails: [{ licensePlate: `IR${suffix}${index}`, brandCode: "B0001", modelCode: "M0001",
        employeeIds: [], status: "DONE", services, products }],
    };
  }

  async function createOrder(services: unknown[], index: number, products: unknown[] = []) {
    const id = await unwrap<string>(await api.post("orders/create-order", { data: orderBody(services, index, products) }));
    return unwrap<Order>(await api.get(`orders/${id}`));
  }

  test.beforeAll(async () => {
    const guest = await request.newContext({ baseURL: `${apiUrl!.replace(/\/$/, "")}/api/` });
    const login = await unwrap<{ token: string }>(await guest.post("auth/login", {
      data: { username: process.env.E2E_USERNAME || "admin", password: process.env.E2E_PASSWORD || "admin123" },
    }));
    api = await request.newContext({ baseURL: `${apiUrl!.replace(/\/$/, "")}/api/`,
      extraHTTPHeaders: { Authorization: `Bearer ${login.token}` } });
    await guest.dispose();
    customerId = (await unwrap<{ id: string }>(await api.post("customer/insert", {
      data: { name: `Integration ${suffix}`, phone: `09${suffix}` },
    }))).id;
    serviceId = (await unwrap<{ id: string }>(await api.post("services", { data: {
      name: `Integration Service ${suffix}`, category: "WASHING", priceM: 200000, priceS: 200000,
      priceL: 200000, active: true, description: "Disposable integration fixture",
    } }))).id;
    const catalog = await api.get("ai/catalog", { headers: { "X-AI-Token": process.env.AI_INTEGRATION_TOKEN || "" } });
    legacy = (await unwrap<Catalog[]>(catalog)).find(item => item.price > 0)!;
    expect(legacy).toBeTruthy();
    supplierCode = (await unwrap<{ code: string }>(await api.post("suppliers/insert", {
      data: { supplierName: `Integration Supplier ${suffix}`, isActive: true },
    }))).code;
    const makeProduct = async (index: number) => unwrap<Product>(await api.post("products/insert", { data: {
      productName: `Integration Product ${suffix}-${index}`, sellingPrice: 10000, costPrice: 5000,
      currentStock: 10, minStock: 0, unit: "bottle", trackInventory: true, isActive: true,
    } }));
    product = await makeProduct(1);
    secondProduct = await makeProduct(2);
  });

  test.afterAll(async () => { await api?.dispose(); });

  test("UUID service preserves agreed price, unpaid status and edit round-trip", async () => {
    siOrder = await createOrder([{ serviceItemId: serviceId, adjustedPrice: 150000,
      adjustedPriceFlag: true, adjustedPriceReason: "Agreed price", quantity: 1 }], 1);
    expect(siOrder.paymentStatus).toBe("PENDING");
    expect(siOrder.totalPrice).toBe(150000);
    expect(siOrder.orderDetails[0].service[0].serviceCatalog.code).toBe(`SI_${serviceId}`);
    expect(siOrder.orderDetails[0].service[0].serviceName).toBe(`Integration Service ${suffix}`);
    const create = orderBody([], 1);
    await unwrap(await api.patch("orders/update", { data: { ...create, orderId: siOrder.id, totalPrice: 125000,
      orderDetails: [{ ...create.orderDetails[0], orderDetailCode: siOrder.orderDetails[0].code,
        services: [{ serviceItemId: serviceId, adjustedPrice: 125000, adjustedPriceFlag: true,
          adjustedPriceReason: "Updated agreed price", quantity: 1 }] }] } }));
    siOrder = await unwrap<Order>(await api.get(`orders/${siOrder.id}`));
    expect(siOrder.totalPrice).toBe(125000);
    expect(siOrder.orderDetails[0].service[0].adjustedPrice).toBe(125000);
  });

  test("legacy catalog orders still create/read and reject another order's detail", async () => {
    const order = await createOrder([{ serviceCatalogCode: legacy.code, adjustedPrice: legacy.price,
      adjustedPriceFlag: false, quantity: 1 }], 2);
    expect(order.orderDetails[0].service[0].serviceCatalog.code).toBe(legacy.code);
    const body = orderBody([], 2);
    const invalid = await api.patch("orders/update", { data: { ...body, orderId: order.id,
      orderDetails: [{ ...body.orderDetails[0], orderDetailCode: siOrder.orderDetails[0].code }] } });
    expect(invalid.status()).toBe(400);
    expect((await unwrap<Order>(await api.get(`orders/${siOrder.id}`))).totalPrice).toBe(125000);
  });

  test("new service validation rejects missing UUID and nonpositive price", async () => {
    for (const service of [
      { serviceItemId: "00000000-0000-0000-0000-000000000000", adjustedPrice: 100000, quantity: 1 },
      { serviceItemId: serviceId, adjustedPrice: 0, quantity: 1 },
    ]) {
      const response = await api.post("orders/create-order", { data: orderBody([service], 3) });
      expect(response.status()).toBe(400);
    }
  });

  test("negative/overdrawn inventory is rejected, repeated cancellation returns stock once", async () => {
    for (const quantity of [-2, 11]) {
      expect((await api.post("inventory/adjust", { data: { productCode: product.code, type: "STOCK_OUT", quantity } })).status()).toBe(400);
    }
    expect(await stock(product.code)).toBe(10);
    const order = await createOrder([], 4, [{ productCode: product.code, quantity: 2, unitPrice: 10000 }]);
    expect(await stock(product.code)).toBe(8);
    expect((await api.patch(`orders/cancel/${order.id}`)).ok()).toBeTruthy();
    expect(await stock(product.code)).toBe(10);
    const repeated = await api.patch(`orders/cancel/${order.id}`);
    expect(repeated.status()).toBeGreaterThanOrEqual(400);
    expect(repeated.status()).toBeLessThan(500);
    expect(await stock(product.code)).toBe(10);
    expect((await api.get(`orders/${order.id}`)).status()).toBe(404);
    const list = await unwrap<{ content: Order[] }>(await api.get("orders/?size=100"));
    expect(list.content.some(item => item.id === order.id)).toBe(false);
    const retainedLegacy = [{ serviceCatalogCode: legacy.code, adjustedPrice: legacy.price,
      adjustedPriceFlag: false, quantity: 1 }];
    const next = await createOrder(retainedLegacy, 7);
    const concurrent = await Promise.all([createOrder(retainedLegacy, 8), createOrder(retainedLegacy, 9)]);
    expect(new Set([order.code, next.code, ...concurrent.map(item => item.code)]).size).toBe(4);
    expect(new Set(concurrent.map(item => item.orderDetails[0].code)).size).toBe(2);
  });

  test("partial PO remains partial and over-receipt/cancelled receipt cannot change stock", async () => {
    const po = await unwrap<Purchase>(await api.post("purchase-orders/insert", { data: {
      supplierCode, status: "ORDERED", items: [product, secondProduct].map(item => ({ productCode: item.code, quantity: 5, unitCost: 5000 })),
    } }));
    const partial = await unwrap<Purchase>(await api.post(`purchase-orders/receive/code/${po.code}`, {
      data: { items: [{ productCode: product.code, receivedQuantity: 5 }] },
    }));
    expect(partial.status).toBe("PARTIAL_RECEIVED");
    expect(await stock(product.code)).toBe(15);
    expect((await api.post(`purchase-orders/receive/code/${po.code}`, {
      data: { items: [{ productCode: product.code, receivedQuantity: 1 }] },
    })).status()).toBe(400);
    expect(await stock(product.code)).toBe(15);
    const draft = await unwrap<Purchase>(await api.post("purchase-orders/insert", { data: {
      supplierCode, status: "DRAFT", items: [{ productCode: secondProduct.code, quantity: 5, unitCost: 5000 }],
    } }));
    expect((await api.post(`purchase-orders/cancel/code/${draft.code}`)).ok()).toBeTruthy();
    expect((await api.post(`purchase-orders/receive/code/${draft.code}`, {
      data: { items: [{ productCode: secondProduct.code, receivedQuantity: 1 }] },
    })).status()).toBe(400);
    expect(await stock(secondProduct.code)).toBe(10);
  });

  test("soft-deleted quotes do not reuse codes, customer CSV remains binary", async () => {
    const body = { customerId, customerName: `Integration ${suffix}`, quoteDate: fixtureDate,
      items: [{ serviceId, serviceName: `Integration Service ${suffix}`, price: 200000, bonus: false, sortOrder: 0 }] };
    const first = await unwrap<Quote>(await api.post("quotes", { data: body }));
    expect((await api.delete(`quotes/${first.id}`)).ok()).toBeTruthy();
    const second = await unwrap<Quote>(await api.post("quotes", { data: body }));
    expect(second.quoteCode).not.toBe(first.quoteCode);
    const csv = await api.get(`customer/export?ids=${customerId}`);
    expect(csv.ok()).toBeTruthy();
    expect(csv.headers()["content-type"]).toContain("text/csv");
    expect(await csv.text()).toContain(`Integration ${suffix}`);
  });

  test("ServiceItem revenue is reported once alongside legacy catalogs", async () => {
    const reportDate = fixtureDate.replaceAll("-", "");
    const beforePayment = await unwrap<{ serviceName: string }[]>(await api.post("revenue", {
      data: { startDate: reportDate, endDate: reportDate, orderStatus: "DONE" },
    }));
    expect(beforePayment.some(row => row.serviceName === `Integration Service ${suffix}`)).toBe(false);
    await unwrap(await api.patch("orders/bulk-payment", {
      data: { orderIds: [siOrder.id], paymentStatus: "DONE" },
    }));
    const revenue = await unwrap<{ serviceName: string; netRevenue: number }[]>(await api.post("revenue", {
      data: { startDate: reportDate, endDate: reportDate, orderStatus: "DONE" },
    }));
    const rows = revenue.filter(row => row.serviceName === `Integration Service ${suffix}`);
    expect(rows).toHaveLength(1);
    expect(rows[0].netRevenue).toBe(125000);
    const dashboard = await unwrap<{ servicePerformance: { topByRevenue: { serviceName: string; totalRevenue: number }[] } }>(await api.post("dashboard", {
      data: { startDate: reportDate, endDate: reportDate, compareStartDate: "20270116", compareEndDate: "20270116" },
    }));
    expect(dashboard.servicePerformance.topByRevenue.some(item => item.serviceName === `Integration Service ${suffix}`)).toBe(true);
  });

  test("retained AI appointment API stays token-protected and idempotent; blog remains available", async () => {
    expect((await api.get("ai/catalog", { headers: { "X-AI-Token": "wrong-token" } })).status()).toBe(401);
    const key = `integration-${suffix}`;
    const body = { customerName: `Integration ${suffix}`, phone: `09${suffix}`, vehicleDescription: "Test car",
      serviceCatalogCode: legacy.code, requestedService: legacy.serviceName, requestedDate: fixtureDate,
      requestedTime: "15:30", timezone: "Asia/Bangkok", estimatedPrice: legacy.price };
    const headers = { "X-AI-Token": process.env.AI_INTEGRATION_TOKEN || "", "Idempotency-Key": key };
    const first = await unwrap<{ id: string }>(await api.post("ai/appointments", { headers, data: body }));
    const repeat = await unwrap<{ id: string }>(await api.post("ai/appointments", { headers, data: body }));
    expect(repeat.id).toBe(first.id);
    expect((await api.get("blog")).ok()).toBeTruthy();
    expect((await api.get("customer-segments")).ok()).toBeTruthy();
  });

  test("hidden sold ServiceItem remains editable on its invoice but cannot be newly sold", async () => {
    expect((await api.delete(`services/${serviceId}`)).ok()).toBeTruthy();
    const create = orderBody([], 1);
    await unwrap(await api.patch("orders/update", { data: { ...create, orderId: siOrder.id,
      totalPrice: 125000, note: "Historical invoice still editable", orderDetails: [{
        ...create.orderDetails[0], orderDetailCode: siOrder.orderDetails[0].code,
        services: [{ serviceItemId: serviceId, adjustedPrice: 125000, adjustedPriceFlag: true,
          adjustedPriceReason: "Retained historical sale", quantity: 1 }],
      }] } }));
    const saved = await unwrap<Order>(await api.get(`orders/${siOrder.id}`));
    expect(saved.totalPrice).toBe(125000);
    expect(saved.orderDetails[0].service[0].serviceName).toBe(`Integration Service ${suffix}`);
    expect((await api.post("orders/create-order", { data: orderBody([
      { serviceItemId: serviceId, adjustedPrice: 125000, quantity: 1 },
    ], 6) })).status()).toBe(400);
  });

  test("new model form can omit generated code and retains feature XL support", async () => {
    const brands = await unwrap<{ id: number; code: string }[]>(await api.get("brands/"));
    const model = await unwrap<{ id: number; modelName: string; size: string }>(await api.post("model/insert", {
      data: { brandId: brands[0].id, modelName: `Integration XL ${suffix}`, size: "XL" },
    }));
    expect(model.id).toBeGreaterThan(0);
    expect(model.modelName).toBe(`Integration XL ${suffix}`);
    expect(model.size).toBe("XL");
  });
});
