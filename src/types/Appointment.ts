export type AppointmentStatus =
  | "PENDING_CONFIRMATION"
  | "CONFIRMED"
  | "CANCELLED"
  | "CONVERTED";

export interface Appointment {
  id: string;
  code: string;
  status: AppointmentStatus;
  customerName: string;
  phone: string;
  vehicleDescription: string;
  serviceCatalogCode: string | null;
  requestedService: string;
  requestedDate: string;
  requestedTime: string;
  timezone: string;
  estimatedPrice: number | null;
  note: string | null;
  confirmedPrice: number | null;
  version: number;
  orderId: string | null;
  orderCode: string | null;
  createdAt: string;
  confirmedBy: string | null;
}

export interface ConfirmAppointmentRequest {
  version: number;
  requestedDate: string;
  requestedTime: string;
  confirmedPrice: number;
}

export interface CancelAppointmentRequest {
  version: number;
}

export interface ConvertAppointmentRequest {
  version: number;
  licensePlate: string;
  brandCode: string;
  modelCode: string;
  serviceCatalogCode: string;
}
