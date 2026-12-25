"use client";

import { useCallback, useEffect, useState } from "react";
import { addToast } from "@heroui/react";
import { Copy, Download, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useOrderManager } from "@/services/useOrderManager";
import { invoiceAddsUp, invoiceImageName, renderInvoiceImage } from "@/shared/utils/order/invoiceImage";

interface InvoiceImageDialogProps {
  /** Hoá đơn cần xuất; null là đóng */
  orderId: string | null;
  onClose: () => void;
}

export default function InvoiceImageDialog({ orderId, onClose }: InvoiceImageDialogProps) {
  const { getOrderById } = useOrderManager();
  const [image, setImage] = useState<{ file: File; url: string; addsUp: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let url: string | null = null;
    setImage(null);
    setFailed(false);
    (async () => {
      try {
        const order = await getOrderById(orderId);
        if (!order) throw new Error("Không tìm thấy hóa đơn");
        const blob = await renderInvoiceImage(order);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({
          file: new File([blob], invoiceImageName(order), { type: "image/png" }),
          url,
          addsUp: invoiceAddsUp(order),
        });
      } catch (error) {
        console.warn("Không tạo được ảnh hóa đơn:", error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [orderId, attempt, getOrderById]);

  const canShare = !!image && !!navigator.canShare?.({ files: [image.file] });
  const canCopy = typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;

  const download = useCallback(() => {
    if (!image) return;
    const anchor = document.createElement("a");
    anchor.href = image.url;
    anchor.download = image.file.name;
    anchor.click();
  }, [image]);

  const share = async () => {
    if (!image) return;
    try {
      await navigator.share({ files: [image.file] });
    } catch (error) {
      // Người dùng tự đóng bảng chia sẻ thì không phải lỗi
      if ((error as DOMException)?.name === "AbortError") return;
      addToast({ title: "Không mở được chia sẻ", description: "Hãy tải ảnh về rồi gửi khách.", color: "warning" });
    }
  };

  const copy = async () => {
    if (!image) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": image.file })]);
      addToast({ title: "Đã sao chép ảnh", description: "Dán vào Zalo hoặc Messenger để gửi khách.", color: "success" });
    } catch {
      addToast({ title: "Không sao chép được", description: "Hãy tải ảnh về rồi gửi khách.", color: "warning" });
    }
  };

  return (
    <Dialog open={!!orderId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)_auto]">
        <DialogHeader>
          <DialogTitle>Ảnh hóa đơn</DialogTitle>
          <DialogDescription>Kiểm tra lại rồi gửi cho khách.</DialogDescription>
          {image && !image.addsUp && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Các dòng dịch vụ không khớp tổng tiền đã lưu. Hãy xem lại hóa đơn trước khi gửi.
            </p>
          )}
        </DialogHeader>
        <div className="min-h-40 overflow-y-auto rounded-md border bg-gray-50">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image.url} alt="Ảnh hóa đơn" className="w-full" />
          ) : (
            <div className="flex h-40 flex-col items-center justify-center gap-3 text-sm">
              {failed ? (
                <>
                  <p>Không tạo được ảnh hóa đơn.</p>
                  <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>Thử lại</Button>
                </>
              ) : (
                <Loader2 className="h-6 w-6 animate-spin" />
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canShare && (
            <Button className="flex-1" onClick={share}><Send className="mr-1 h-4 w-4" /> Gửi khách</Button>
          )}
          <Button variant={canShare ? "outline" : "default"} className="flex-1" onClick={download} disabled={!image}>
            <Download className="mr-1 h-4 w-4" /> Tải ảnh
          </Button>
          {canCopy && (
            <Button variant="outline" className="flex-1" onClick={copy} disabled={!image}>
              <Copy className="mr-1 h-4 w-4" /> Sao chép
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
