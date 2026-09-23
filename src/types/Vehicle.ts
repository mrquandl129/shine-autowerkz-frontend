import { CustomerDTO, VehicleDTO } from './OrderResponse';

export interface PlateCheckResult {
  exists: boolean;
  vehicle?: VehicleDTO;
  customer?: { id: string; name: string; phone: string } | null;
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
