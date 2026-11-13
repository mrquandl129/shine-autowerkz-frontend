// Danh mục dùng chung cho Quản lý nhân viên. Giá trị (value) phải khớp với
// EmployeeRequest ở back-end; label là chữ hiển thị.

export const WORK_STATUS_OPTIONS = [
  { value: "Working", label: "Đang làm việc", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "OnLeave", label: "Nghỉ phép", className: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "Resigned", label: "Đã nghỉ việc", className: "bg-gray-100 text-gray-600 border-gray-200" },
] as const;

export const POSITION_OPTIONS = [
  { value: "DIRECTOR", label: "Giám đốc" },
  { value: "MANAGER", label: "Quản lý" },
  { value: "ASSISTANT", label: "Trợ lý giám đốc" },
  { value: "SENIOR_TECHNICIAN", label: "Kỹ thuật viên chính" },
  { value: "TECHNICIAN", label: "Kỹ thuật viên" },
  { value: "RECEPTIONIST", label: "Lễ tân / Thu ngân" },
  { value: "ACCOUNTANT", label: "Kế toán" },
  { value: "MARKETING", label: "Truyền thông / Marketing" },
  { value: "INTERN", label: "Thực tập sinh" },
  { value: "OTHER", label: "Khác" },
] as const;

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "FULL_TIME", label: "Chính thức" },
  { value: "PROBATION", label: "Thử việc" },
  { value: "PART_TIME", label: "Bán thời gian" },
  { value: "INTERN", label: "Thực tập" },
] as const;

/** Link Google Sheet hồ sơ nhân viên — cấu hình trong .env, không commit vào repo. */
export const EMPLOYEE_SHEET_URL = process.env.NEXT_PUBLIC_EMPLOYEE_SHEET_URL ?? "";

const findLabel = (options: ReadonlyArray<{ value: string; label: string }>, value?: string | null) =>
  value ? options.find((o) => o.value === value)?.label ?? value : "—";

export const workStatusLabel = (value?: string | null) => findLabel(WORK_STATUS_OPTIONS, value);
export const positionLabel = (value?: string | null) => findLabel(POSITION_OPTIONS, value);
export const employmentTypeLabel = (value?: string | null) => findLabel(EMPLOYMENT_TYPE_OPTIONS, value);

export const workStatusClass = (value?: string | null) =>
  WORK_STATUS_OPTIONS.find((o) => o.value === value)?.className ?? "bg-gray-50 text-gray-600 border-gray-200";

/** Che bớt dữ liệu nhạy cảm trên bảng: chỉ hiện 4 số cuối. */
export const maskTail = (value?: string | null, visible = 4) => {
  if (!value) return "—";
  return value.length <= visible ? value : `•••• ${value.slice(-visible)}`;
};

/** Thâm niên từ ngày vào làm đến ngày nghỉ (hoặc hôm nay), dạng "1 năm 3 tháng". */
export const tenureLabel = (joinDate?: string | null, endDate?: string | null) => {
  if (!joinDate) return "";
  const start = new Date(joinDate);
  const end = endDate ? new Date(endDate) : new Date();
  if (Number.isNaN(start.getTime()) || end < start) return "";
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  if (end.getDate() < start.getDate()) months -= 1;
  if (months < 1) return "Dưới 1 tháng";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years} năm` : "", rest ? `${rest} tháng` : ""].filter(Boolean).join(" ");
};

export const formatDateVN = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("vi-VN");
};
