import { CustomerDTO, VehicleDTO } from './OrderResponse';

export interface PlateCheckResult {
  exists: boolean;
  vehicle?: VehicleDTO;
  /** BE trả `customerName`; `name` giữ cho tương thích. */
  customer?: { id: string; name?: string; customerName?: string; phone: string } | null;
  hasCustomer: boolean;
}

export interface VehicleWithStats extends VehicleDTO {
  customer?: CustomerDTO | null;
  ordersCount: number;
  invoicesCount: number;
  lastServiceDate?: string | null;
}

export interface DuplicateVehicleGroup {
  normalizedPlate: string;
  vehicles: VehicleWithStats[];
}

export interface MergeDuplicateVehiclesRequest {
  primaryVehicleId: string;
  duplicateVehicleIds: string[];
}

export interface MergeDuplicateVehiclesResult {
  primaryVehicleId: string;
  mergedOrdersCount: number;
  mergedInvoicesCount: number;
}

export interface VehiclePreviewStats {
  vehicleId: string;
  licensePlate: string;
  customer: { id: string; name: string; phone: string } | null;
  orderCount: number;
  totalSpending: number;
  lastVisitDate: string | null;
}

export interface MergePreviewResult {
  vehicles: VehiclePreviewStats[];
  totalOrders: number;
  totalSpending: number;
}

export interface MergeVehicleRequest {
  primaryVehicleId: string;
  primaryCustomerId: string | null;
  duplicateVehicleIds: string[];
}

export interface MergeVehicleResult {
  logId: number;
  primaryVehicleId: string;
  archivedVehicleIds: string[];
  archivedCustomerIds: string[];
  ordersMigrated: number;
  orderDetailsMigrated: number;
  primaryVehicle: VehicleDTO;
  primaryCustomer: CustomerDTO | null;
}

export interface MergeLog {
  id: number;
  mergeDate: string;
  operatorUsername: string;
  primaryCustomerName: string | null;
  primaryVehicleLicensePlate: string;
  duplicateCustomerName: string | null;
  duplicateVehicleLicensePlates: string;
  ordersMigrated: number;
  orderDetailsMigrated: number;
  customersArchived: number;
  status: "SUCCESS" | "ROLLED_BACK";
}

export interface AutoLinkPreviewItem {
  vehicleId: string;
  licensePlate: string;
  suggestedCustomerId: string;
  suggestedCustomerName: string;
  orderCount: number;
}

export interface ConflictItem {
  vehicleId: string;
  licensePlate: string;
  customerOptions: { customerId: string; customerName: string; orderCount: number }[];
}

export interface AutoLinkPreview {
  totalUnlinked: number;
  safeToLink: number;
  conflicts: number;
  previewItems: AutoLinkPreviewItem[];
  conflictItems: ConflictItem[];
}

export interface AutoLinkResult {
  linked: number;
  skipped: number;
  conflicts: number;
}

// ── Quản lý xe (trang /vehicles) ─────────────────────────────────────────────
export type VehicleLinkFilter = "all" | "linked" | "unlinked";

export interface ManagedVehicle {
  id: string;
  licensePlate: string;
  brandCode: string | null;
  brandName: string | null;
  modelCode: string | null;
  modelName: string | null;
  size: string | null;
  imageUrl: string | null;
  note: string | null;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerZaloName: string | null;
  visitCount: number;
  totalSpending: number;
  firstVisitDate: string | null;
  lastVisitDate: string | null;
  /** Số hoá đơn của xe chưa gắn khách ("Khách lẻ") */
  unassignedOrderCount: number;
  createdAt: string | null;
}

export interface VehicleManagementPage {
  page: {
    content: ManagedVehicle[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
  summary: { total: number; linked: number; unlinked: number };
}

export interface VehicleInfoUpdate {
  brandCode?: string;
  modelCode?: string;
  imageUrl?: string;
  note?: string;
}

// ── Thống kê hãng / dòng xe vào xưởng nhiều nhất ─────────────────────────────
export interface VehicleVisitGroup {
  code: string;
  name: string;
  brandName: string | null;
  size: string | null;
  /** Số lượt vào xưởng (mỗi hoá đơn có xe = 1 lượt) */
  visits: number;
  /** Số xe khác nhau */
  vehicles: number;
}

export interface VehicleVisitStats {
  dateFrom: string;
  dateTo: string;
  totalVisits: number;
  totalVehicles: number;
  unknownBrandVisits: number;
  unknownModelVisits: number;
  topBrands: VehicleVisitGroup[];
  topModels: VehicleVisitGroup[];
}
