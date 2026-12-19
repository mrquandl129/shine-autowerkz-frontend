import { expect, test } from "@playwright/test";
import { mapFullOrderToRequest } from "../../src/utils/mapperCreateOrder";
import { mapFullOrderToUpdateRequest } from "../../src/utils/mapperUpdateOrder";
import { adaptServiceItem } from "../../src/shared/utils/order/serviceItemAdapter";
import { formatLocalDateTimeForApi, toLocalTimeApiValue } from "../../src/shared/utils/formatDate";
import { calculateServiceSubtotal } from "../../src/shared/utils/order/calculatePrice";
import type { OrderResponseDTO, ServiceDTO } from "../../src/types/OrderResponse";

const serviceId = "2d969b53-e462-4d42-89b7-744ec9acb6d2";
function orderFor(service: ServiceDTO): OrderResponseDTO {
  return {
    id: "order-id", code: "ORDER", date: "2026-10-09T00:00:00", checkIn: "01:30", checkOut: "",
    customer: undefined, paymentType: "", paymentStatus: "PENDING", totalPrice: 150000,
    vat: 0, tip: 0, discount: 0, deleteFlag: false, note: null,
    orderDetails: [{ code: "detail-1", status: "PENDING", note: null, employees: [],
      vehicle: { id: "v1", licensePlate: "30A-11111", brandId: 1, brandCode: "BR1", brandName: "Brand", modelId: 1, modelCode: "MD1", modelName: "Model", size: "M", imageUrl: "" },
      service: [service], products: [],
    }],
  };
}
const item = { id: serviceId, name: "New service", category: "WASHING", priceM: 200000, canBeBonus: false, active: true, sortOrder: 1 };
const service = { ...adaptServiceItem(item), serviceCatalog: { id: -1, code: "SYNTHETIC_M", listedPrice: 200000, size: "M" }, adjustedPrice: 150000, adjustedPriceFlag: true, adjustedPriceReason: "Agreed price" };

test("new service create preserves operator price and UUID alongside local time and unpaid status", () => {
  const order = orderFor(service);
  expect(calculateServiceSubtotal(order)).toBe(150000);
  const request = mapFullOrderToRequest(order);
  expect(request.orderDetails[0].services[0]).toMatchObject({ serviceCatalogCode: null, serviceItemId: serviceId, adjustedPrice: 150000, adjustedPriceReason: "Agreed price" });
  expect(request.checkInTime).toBe("01:30:00");
  expect(request.checkOutTime).toBeNull();
  expect(request.paymentStatus).toBe("PENDING");
});

test("SI roundtrip preserves price, products and per-vehicle fields when editing multiple vehicles", () => {
  const order = orderFor({ ...service, serviceCatalog: { ...service.serviceCatalog, code: `SI_${serviceId}` } });
  order.orderDetails.push({ ...order.orderDetails[0], code: "", vehicle: { ...order.orderDetails[0].vehicle, id: "v2", licensePlate: "30A-22222", modelCode: "MD2" }, products: [{ id: 1, productName: "Product", productCode: "PRODUCT", quantity: 2, unitPrice: 10000, adjustedPrice: 0, adjustedPriceFlag: false, adjustedPriceReason: "", discount: 0, note: "" }] });
  const request = mapFullOrderToUpdateRequest(order.id, order);
  expect(request.orderDetails.map(detail => detail.licensePlate)).toEqual(["30A-11111", "30A-22222"]);
  expect(request.orderDetails[1]).toMatchObject({ orderDetailCode: "", modelCode: "MD2", products: [{ productCode: "PRODUCT", quantity: 2, unitPrice: 10000 }] });
  expect(request.orderDetails[0].services[0]).toMatchObject({ serviceItemId: serviceId, serviceCatalogCode: null, adjustedPrice: 150000 });
});

test("new standard prices and legacy catalogs both keep their payload contracts", () => {
  const standard = { ...service, adjustedPrice: 0, adjustedPriceFlag: false, adjustedPriceReason: "" };
  expect(mapFullOrderToRequest(orderFor(standard)).orderDetails[0].services[0].adjustedPrice).toBe(200000);
  const legacy = { ...service, id: 1, serviceCode: "SERVICE", serviceCatalog: { ...service.serviceCatalog, id: 1, code: "CATALOG" } };
  const payload = mapFullOrderToRequest(orderFor(legacy)).orderDetails[0].services[0];
  expect(payload).toMatchObject({ serviceCatalogCode: "CATALOG", adjustedPrice: 150000 });
  expect(payload.serviceItemId).toBeUndefined();
});

test("local datetime formatting retains midnight date and normalizes seconds", () => {
  expect(formatLocalDateTimeForApi(new Date(2026, 9, 9, 1, 30, 0))).toBe("2026-10-09T01:30:00");
  expect(toLocalTimeApiValue("01:30")).toBe("01:30:00");
  expect(toLocalTimeApiValue("")).toBeNull();
  expect(adaptServiceItem(item).id).toBeLessThan(0);
  expect(adaptServiceItem(item).serviceCode).toBe(serviceId);
});
