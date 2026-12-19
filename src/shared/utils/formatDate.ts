import dayjs, { Dayjs } from "dayjs";

/** HH:mm theo local, tránh giây */
export const getCurrentTime = (): string => {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, "0")}:${now
    .getMinutes()
    .toString()
    .padStart(2, "0")}`;
};

/** Format a Date using the browser's local timezone for the backend LocalDateTime. */
export const formatLocalDateTimeForApi = (date: Date = new Date()): string => {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

/** Backend serializes java.sql.Time with seconds; HTML time inputs do not. */
export const toTimeInputValue = (time?: string | null): string =>
  time ? time.split("T").pop()?.slice(0, 5) ?? "" : "";

/** Send a value accepted by java.time.LocalTime, including seconds. */
export const toLocalTimeApiValue = (time?: string | null): string | null => {
  if (!time) return null;
  const value = time.trim();
  if (!value) return null;
  return /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
};

/** Parse "YYYY-MM-DD" hoặc ISO có "T..." → Dayjs chỉ chứa phần ngày (không timezone) */
export const parseDateOnly = (dateString?: string): Dayjs | null => {
  if (!dateString) return null;
  const d = dateString.includes("T") ? dateString.split("T")[0] : dateString;
  const [y, m, d2] = d.split("-").map(Number);
  if (!y || !m || !d2) return null;
  return dayjs().year(y).month(m - 1).date(d2);
};

/** Format Dayjs -> YYYY-MM-DD cho input BE */
export const toISODateInput = (d: Dayjs | null): string =>
  d ? d.format("YYYY-MM-DD") : "";

/** Loại bỏ phần .000+timezone khỏi chuỗi ISO datetime */
export const formatToLocalDateTime = (dateStr: string): string => {
  return dateStr.replace(/\.\d{3}.+$/, ''); 
}
