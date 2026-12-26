import type { BonusMember, BonusRowEdit } from "@/types/Bonus";

export const BONUS_CLOSING_DAY = 25;
/** Mức quỹ kỹ thuật mặc định trên giá bán mỗi xe */
export const DEFAULT_TECH_RATE = "10%";
/** Tiền cộng vào quỹ kỹ thuật cho mỗi xe rửa tăng ca */
export const OVERTIME_CAR_BONUS = 50_000;
/** Hoa hồng tư vấn theo giá bán: lớn hơn `over` thì được `amount` */
const ADVICE_TIERS = [
  { over: 3_000_000, amount: 200_000 },
  { over: 1_500_000, amount: 150_000 },
  { over: 700_000, amount: 80_000 },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Kỳ thưởng chứa ngày `today`: từ ngày 26 trở đi thuộc kỳ tháng sau. Trả về yyyy-MM. */
export function currentBonusMonth(today: Date = new Date()): string {
  const month = today.getMonth() + (today.getDate() > BONUS_CLOSING_DAY ? 1 : 0);
  const first = new Date(today.getFullYear(), month, 1);
  return `${first.getFullYear()}-${pad(first.getMonth() + 1)}`;
}

/** Kỳ yyyy-MM → từ 26 tháng trước đến hết 25 tháng này. */
export function bonusPeriod(month: string): { from: string; to: string } {
  const [year, m] = month.split("-").map(Number);
  const [prevYear, prevMonth] = m === 1 ? [year - 1, 12] : [year, m - 1];
  return {
    from: `${prevYear}-${pad(prevMonth)}-${BONUS_CLOSING_DAY + 1}`,
    to: `${year}-${pad(m)}-${BONUS_CLOSING_DAY}`,
  };
}

/** "10%" hoặc "10" → phần trăm của giá; từ 100 trở lên → số tiền. Trống hoặc không hợp lệ → null. */
export function parseRate(text: string | undefined, price: number): number | null {
  const raw = (text ?? "").trim();
  if (raw.endsWith("%")) {
    const percent = Number(raw.slice(0, -1).trim().replace(",", "."));
    return raw.length > 1 && percent >= 0 ? Math.round((price * percent) / 100) : null;
  }
  if (!/^[\d.,\s]+$/.test(raw) || !/\d/.test(raw)) return null;
  const small = Number(raw.replace(",", "."));
  if (small < 100 && !/[.,]\d{3}$/.test(raw)) return Math.round((price * small) / 100);
  return Number(raw.replace(/\D/g, ""));
}

export function adviceTier(price: number): number {
  return ADVICE_TIERS.find((tier) => price > tier.over)?.amount ?? 0;
}

export interface BonusRowResult {
  price: number;
  advisers: string[];
  /** Hoa hồng tư vấn của MỖI người tư vấn */
  advice: number;
  /** Phần góp vào quỹ kỹ thuật */
  tech: number;
}

export function bonusRow(basePrice: number, edit: BonusRowEdit = {}): BonusRowResult {
  const price = edit.price ?? basePrice;
  const advisers = [...new Set((edit.advisers ?? []).filter(Boolean))];
  // Theo bậc thì hai người chia đôi; nhập tay là mức cho mỗi người, giống sheet thống kê
  const tier = Math.round(adviceTier(price) / Math.max(1, advisers.length));
  return {
    price,
    advisers,
    advice: parseRate(edit.adviceRate, price) ?? tier,
    tech: parseRate(edit.techRate, price) ?? parseRate(DEFAULT_TECH_RATE, price) ?? 0,
  };
}

export interface MemberBonus {
  member: BonusMember;
  cars: number;
  advice: number;
  tech: number;
  total: number;
}

/** Hoa hồng tư vấn tính riêng từng người; quỹ kỹ thuật chia theo hệ số / tổng hệ số. */
export function splitBonus(rows: BonusRowResult[], members: BonusMember[], overtimeCars: number) {
  const techFund = rows.reduce((sum, row) => sum + row.tech, 0) + overtimeCars * OVERTIME_CAR_BONUS;
  const totalCoefficient = members.reduce((sum, m) => sum + m.coefficient, 0);
  const shares: MemberBonus[] = members.map((member) => {
    const advised = rows.filter((row) => row.advisers.includes(member.id));
    const advice = advised.reduce((sum, row) => sum + row.advice, 0);
    const tech = totalCoefficient > 0 ? Math.round((techFund * member.coefficient) / totalCoefficient) : 0;
    return { member, cars: advised.length, advice, tech, total: advice + tech };
  });
  const adviceTotal = shares.reduce((sum, s) => sum + s.advice, 0);
  return { techFund, totalCoefficient, adviceTotal, shares };
}

/** CSV mở được bằng Excel (có BOM), chặn ô bị hiểu nhầm thành công thức. */
export function toCsv(rows: Array<Array<string | number>>): string {
  const cell = (value: string | number) => {
    if (typeof value === "number") return String(value);
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
