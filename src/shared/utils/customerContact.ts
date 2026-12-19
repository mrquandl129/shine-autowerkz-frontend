import { isValidVietnamesePhone } from "@/shared/utils/checkValidate";

/** Khách hàng có thể chỉ liên hệ qua Zalo (không có số điện thoại). */
export interface CustomerContact {
  phone?: string | null;
  zaloName?: string | null;
  zaloContact?: string | null;
}

const has = (value?: string | null) => Boolean(value && value.trim());

export const hasZalo = (c: CustomerContact) => has(c.zaloName) || has(c.zaloContact);

/**
 * Bắt buộc có SĐT hoặc thông tin Zalo; SĐT nếu nhập thì phải hợp lệ.
 * Trả về lỗi cho ô SĐT (hiển thị dưới ô SĐT), hoặc undefined nếu hợp lệ.
 */
export function validateCustomerContact(c: CustomerContact): string | undefined {
  if (has(c.phone)) {
    return isValidVietnamesePhone(c.phone!) ? undefined : "Số điện thoại không hợp lệ";
  }
  return hasZalo(c) ? undefined : "Nhập số điện thoại hoặc tên Zalo của khách";
}

/** Dòng liên hệ ngắn gọn: SĐT, nếu không có thì Zalo. */
export function contactLabel(c: CustomerContact): string {
  if (has(c.phone)) return c.phone!.trim();
  if (has(c.zaloName)) return `Zalo: ${c.zaloName!.trim()}`;
  if (has(c.zaloContact)) return `Zalo: ${c.zaloContact!.trim()}`;
  return "—";
}

/** Link mở Zalo nếu zaloContact là link hoặc số điện thoại. */
export function zaloHref(c: CustomerContact): string | null {
  const value = c.zaloContact?.trim();
  if (value) {
    if (/^https?:\/\//i.test(value)) return value;
    const digits = value.replace(/[\s.\-()]/g, "");
    if (/^(0|\+84)\d{9}$/.test(digits)) return `https://zalo.me/${digits.replace(/^\+84/, "0")}`;
  }
  return null;
}
