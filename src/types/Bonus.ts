/** Một xe làm dịch vụ lớn trong kỳ */
export interface BonusCar {
  code: string;
  orderId: string;
  orderCode: string;
  /** yyyy-MM-dd */
  date: string;
  paymentStatus: string | null;
  customerName: string | null;
  licensePlate: string | null;
  vehicleName: string | null;
  /** Tên các dịch vụ, nối bằng " + " */
  serviceNames: string;
  /** Nhân viên ghi trên hoá đơn, cách nhau bằng dấu phẩy */
  employeeIds: string | null;
  /** Phần của xe trong tổng tiền hoá đơn: sau giảm giá, gồm sản phẩm và VAT nếu có */
  price: number;
}

export interface BonusServices {
  dateFrom: string;
  dateTo: string;
  minPrice: number;
  cars: BonusCar[];
}

export interface BonusMember {
  id: string;
  name: string;
  /** Hệ số chia quỹ kỹ thuật; 0 = chỉ hưởng hoa hồng tư vấn */
  coefficient: number;
  note: string;
}

/** Phần chỉnh tay của một xe; trường bỏ trống dùng giá trị mặc định. */
export interface BonusRowEdit {
  price?: number;
  /** Id người tư vấn (tối đa 2); trống = công ty */
  advisers?: string[];
  /** "10%" hoặc số tiền; trống = theo bậc giá bán */
  adviceRate?: string;
  /** "10%" hoặc số tiền; trống = 10% */
  techRate?: string;
}

/** Xe nhập tay, dành cho xe chưa có trên hệ thống */
export interface BonusManualCar {
  code: string;
  licensePlate: string;
  serviceNames: string;
}

/** Kết quả lúc lưu, để biết hoá đơn có thay đổi sau đó hay không */
export interface BonusResult {
  advice: number;
  tech: number;
  total: number;
}

/** Phần chỉnh tay của một kỳ, lưu trong database */
export interface BonusPeriodData {
  minPrice: number;
  excluded: string[];
  edits: Record<string, BonusRowEdit>;
  manual: BonusManualCar[];
  overtimeCars: number;
  members?: BonusMember[];
  result?: BonusResult;
}

export interface BonusPeriodRecord {
  month: string;
  /** null khi kỳ này chưa từng được lưu */
  data: BonusPeriodData | null;
  version: number | null;
  savedAt: string | null;
  previousMembers: BonusMember[] | null;
}
