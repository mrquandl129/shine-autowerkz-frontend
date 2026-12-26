import type { OrderResponseDTO } from "@/types/OrderResponse";
import {
  calculateDiscountFromOrder,
  calculateItemsTotal,
  calculateTotal,
  calculateVatFromOrder,
  getProductLineTotal,
  getServiceLineTotal,
} from "@/shared/utils/order/calculatePrice";

const WIDTH = 720;
const PADDING = 40;
const RIGHT = WIDTH - PADDING;
/** Vẽ gấp đôi để chữ vẫn nét khi khách phóng to trên điện thoại */
const SCALE = 2;
const FONT = "Arial, Helvetica, sans-serif";

const COMPANY = {
  name: "SHINE AUTOWERKZ",
  address: "297G Đ.Liên Phường, Phường Phú Hữu, TP Thủ Đức, TP Hồ Chí Minh",
  phone: "0966291909",
};
const BANK = {
  name: process.env.NEXT_PUBLIC_NAMEBANK || "TPBANK",
  accountNumber: process.env.NEXT_PUBLIC_ACCOUNTNUMBER || "0384605830",
  accountName: process.env.NEXT_PUBLIC_ACCOUNTNAME || "CONG TY RUA XE",
};

const money = (value: number) => `${Math.round(value).toLocaleString("vi-VN")}đ`;

/** Các dòng dịch vụ cộng lại có đúng tổng tiền đã lưu không (một số hoá đơn cũ bị thiếu dòng). */
export const invoiceAddsUp = (order: OrderResponseDTO) => Math.abs(calculateTotal(order) - order.totalPrice) < 1;

/** Tải ảnh qua fetch để canvas không bị khoá khi xuất; lỗi thì trả null. */
async function loadImage(url: string): Promise<HTMLImageElement | null> {
  let objectUrl: string | null = null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    objectUrl = URL.createObjectURL(await response.blob());
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    return image;
  } catch {
    return null;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

function qrUrl(order: OrderResponseDTO): string {
  const services = order.orderDetails.flatMap((d) => d.service).map((s) => s.serviceName).join(", ");
  const info = [order.orderDetails[0]?.vehicle?.licensePlate, services].filter(Boolean).join(" - ");
  // Dùng thẳng .svg: đường dẫn .jpg/.png bị chuyển hướng, trình duyệt chặn vì thiếu CORS
  return `https://img.vietqr.io/image/${BANK.name}-${BANK.accountNumber}-compact2.svg?amount=${Math.floor(
    order.totalPrice
  )}&addInfo=${encodeURIComponent(info)}&accountName=${encodeURIComponent(BANK.accountName)}`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** Vẽ hoá đơn và trả về chiều cao đã dùng. */
function draw(
  ctx: CanvasRenderingContext2D,
  order: OrderResponseDTO,
  logo: HTMLImageElement | null,
  qr: HTMLImageElement | null
): number {
  let y = PADDING;
  const font = (size: number, bold = false) => (ctx.font = `${bold ? "bold " : ""}${size}px ${FONT}`);
  const text = (value: string, x: number, top: number, align: CanvasTextAlign = "left", color = "#111827") => {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, top);
  };
  const rule = (color = "#d1d5db", dashed = false) => {
    ctx.strokeStyle = color;
    ctx.setLineDash(dashed ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(PADDING, y);
    ctx.lineTo(RIGHT, y);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  /** Tên bên trái (tự xuống dòng), số tiền bên phải */
  const row = (label: string, value: string, size = 20, bold = false, color?: string) => {
    font(size, bold);
    const lines = wrap(ctx, label, RIGHT - PADDING - ctx.measureText(value).width - 24);
    text(value, RIGHT, y, "right", color);
    lines.forEach((line, i) => text(line, PADDING, y + i * size * 1.35, "left", color));
    y += Math.max(1, lines.length) * size * 1.35 + 10;
  };

  ctx.textBaseline = "top";

  // Đầu hoá đơn
  if (logo) ctx.drawImage(logo, PADDING, y, 120, 120);
  const companyX = logo ? PADDING + 140 : PADDING;
  font(26, true);
  text(COMPANY.name, companyX, y + 14);
  font(17);
  const address = [...wrap(ctx, COMPANY.address, RIGHT - companyX), `SĐT: ${COMPANY.phone}`];
  address.forEach((line, i) => text(line, companyX, y + 50 + i * 23, "left", "#4b5563"));
  y += 136;
  rule();
  y += 24;
  font(30, true);
  text("HÓA ĐƠN DỊCH VỤ", WIDTH / 2, y, "center");
  y += 54;

  const customer = order.customer?.name;
  if (customer) row("Khách hàng", customer, 19);
  row("Ngày", new Date(order.date).toLocaleDateString("vi-VN"), 19);
  row("Mã hóa đơn", order.code, 19);
  y += 8;

  // Từng xe
  for (const { vehicle, service, products = [] } of order.orderDetails) {
    const name = [vehicle?.brandName, vehicle?.modelName].filter(Boolean).join(" ");
    font(20, true);
    const title = wrap(ctx, [vehicle?.licensePlate, name].filter(Boolean).join(" - ") || "Xe", RIGHT - PADDING - 32);
    const height = title.length * 27 + 20;
    ctx.fillStyle = "#f3f4f6";
    ctx.fillRect(PADDING, y, RIGHT - PADDING, height);
    title.forEach((line, i) => text(line, PADDING + 16, y + 12 + i * 27));
    y += height + 14;
    const quantity = (n: number) => (n > 1 ? ` (x${n})` : "");
    service.forEach((s) => row(s.serviceName + quantity(s.quantity), money(getServiceLineTotal(s))));
    products.forEach((p) => row(p.productName + quantity(p.quantity), money(getProductLineTotal(p))));
    y += 8;
  }

  // Tổng tiền
  const subtotal = calculateItemsTotal(order);
  // Chi tiết không khớp tổng thì chỉ ghi tổng, tránh đưa khách phép tính sai
  const addsUp = invoiceAddsUp(order);
  const discount = addsUp ? calculateDiscountFromOrder(order) : 0;
  const vat = addsUp ? order.vat : 0;
  rule();
  y += 16;
  if (discount > 0 || vat > 0) row("Tạm tính", money(subtotal), 19, false, "#4b5563");
  if (discount > 0) {
    row(order.discount < 100 ? `Giảm giá (${order.discount}%)` : "Giảm giá", `-${money(discount)}`, 19, false, "#dc2626");
  }
  if (vat > 0) row(`VAT (${vat}%)`, money(calculateVatFromOrder(order)), 19, false, "#4b5563");
  row("TỔNG THANH TOÁN", money(order.totalPrice), 27, true);
  y += 8;
  rule("#9ca3af", true);
  y += 24;

  // Không ghi trạng thái: hoá đơn mới mặc định "Đã thanh toán" dù khách chưa trả
  if (order.totalPrice > 0) {
    font(21, true);
    text(qr ? "Quét mã QR để thanh toán" : "Thông tin chuyển khoản", WIDTH / 2, y, "center");
    y += 38;
    if (qr) {
      const width = 340;
      const height = (width * (qr.naturalHeight || 640)) / (qr.naturalWidth || 540);
      ctx.drawImage(qr, (WIDTH - width) / 2, y, width, height);
      y += height + 14;
    }
    font(18);
    for (const line of [`Ngân hàng: ${BANK.name}`, `Số tài khoản: ${BANK.accountNumber}`, `Tên tài khoản: ${BANK.accountName}`]) {
      text(line, WIDTH / 2, y, "center", "#374151");
      y += 26;
    }
  }

  y += 18;
  font(18);
  text("Cảm ơn quý khách! Hẹn gặp lại!", WIDTH / 2, y, "center", "#4b5563");
  return y + 24 + PADDING;
}

/** Hoá đơn dạng ảnh PNG để gửi khách. */
export async function renderInvoiceImage(order: OrderResponseDTO): Promise<Blob> {
  const [logo, qr] = await Promise.all([
    loadImage("/logo_black.png"),
    order.totalPrice <= 0 ? null : loadImage(qrUrl(order)),
  ]);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ vẽ ảnh");
  // Lượt đầu chỉ để đo chiều cao; đổi kích thước canvas sẽ xoá sạch nội dung
  const height = Math.ceil(draw(ctx, order, logo, qr));
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, height);
  draw(ctx, order, logo, qr);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Không tạo được ảnh"))), "image/png")
  );
}

export function invoiceImageName(order: OrderResponseDTO): string {
  const plate = (order.orderDetails[0]?.vehicle?.licensePlate ?? "").replace(/[^a-z0-9]/gi, "");
  return ["hoa-don", plate, order.code].filter(Boolean).join("-") + ".png";
}
