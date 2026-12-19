import { ServiceType } from './ServiceType';

export type Service = {
  id: number;
  code: string;
  serviceName?: string;
  duration?: string;
  note?: string;
  serviceType?: ServiceType;
}

export interface ServiceItem {
  id: string
  name: string
  category: string
  brand?: string
  type?: string
  typeDetail?: string
  warranty?: string
  priceS?: number
  priceM?: number
  priceL?: number
  priceSEDAN?: number
  priceSUV?: number
  priceOverSize?: number
  canBeBonus: boolean
  active: boolean
  description?: string
  sortOrder: number
}

export const SERVICE_CATEGORY_OPTIONS = [
  { value: "WASHING", label: "Rửa xe" },
  { value: "INTERIOR", label: "Nội thất" },
  { value: "POLISHING", label: "Đánh bóng" },
  { value: "GLASS", label: "Kính & Ceramic" },
  { value: "PPF", label: "PPF" },
  { value: "COMBO", label: "Combo" },
  { value: "OTHER", label: "Khác" },
] as const;

export function serviceCategoryLabel(value?: string): string {
  return SERVICE_CATEGORY_OPTIONS.find((option) => option.value === value)?.label ?? value ?? "—";
}
