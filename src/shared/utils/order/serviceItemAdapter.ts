import type { ServiceDTO } from "@/types/OrderResponse";
import type { ServiceItem } from "@/types/Service";

export function adaptServiceItem(item: ServiceItem): ServiceDTO {
  let hash = 0;
  for (const character of item.id) hash = (Math.imul(31, hash) + character.charCodeAt(0)) | 0;
  return {
    id: hash < 0 ? hash : -(hash + 1),
    serviceCode: item.id, serviceName: item.name, category: item.category,
    adjustedPrice: 0, adjustedPriceFlag: false, adjustedPriceReason: "", quantity: 1,
    note: item.description,
    serviceCatalog: { id: 0, code: "", size: "", listedPrice: 0 },
    priceS: item.priceS, priceM: item.priceM, priceL: item.priceL,
    priceSEDAN: item.priceSEDAN, priceSUV: item.priceSUV, priceOverSize: item.priceOverSize,
  };
}
