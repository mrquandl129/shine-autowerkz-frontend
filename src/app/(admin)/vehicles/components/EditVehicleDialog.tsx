"use client";

import { useEffect, useState } from "react";
import { addToast } from "@heroui/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Lock } from "lucide-react";
import { useBrandManager, type BrandResponse } from "@/services/useBrandManager";
import { useModelManager, type ModelWithoutBrand } from "@/services/useModelManager";
import { useVehicleService } from "@/services/useVehicleService";
import type { ManagedVehicle } from "@/types/Vehicle";

interface Props {
  vehicle: ManagedVehicle | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function EditVehicleDialog({ vehicle, onOpenChange, onSaved }: Props) {
  const { getAllBrands } = useBrandManager();
  const { getModelsByBrandCode } = useModelManager();
  const { updateVehicleInfo } = useVehicleService();

  const [brands, setBrands] = useState<BrandResponse[]>([]);
  const [models, setModels] = useState<ModelWithoutBrand[]>([]);
  const [brandCode, setBrandCode] = useState("");
  const [modelCode, setModelCode] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!vehicle) return;
    setBrandCode(vehicle.brandCode ?? "");
    setModelCode(vehicle.modelCode ?? "");
    setImageUrl(vehicle.imageUrl ?? "");
    setNote(vehicle.note ?? "");
    if (brands.length === 0) getAllBrands().then(setBrands).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle]);

  // Danh sách dòng xe theo hãng đang chọn
  useEffect(() => {
    if (!brandCode) {
      setModels([]);
      return;
    }
    let cancelled = false;
    getModelsByBrandCode(brandCode)
      .then((list) => !cancelled && setModels(list))
      .catch(() => !cancelled && setModels([]));
    return () => {
      cancelled = true;
    };
  }, [brandCode, getModelsByBrandCode]);

  const selectedModel = models.find((m) => m.code === modelCode);

  const handleBrandChange = (code: string) => {
    setBrandCode(code);
    setModelCode(""); // dòng xe cũ không thuộc hãng mới
  };

  const handleSave = async () => {
    if (!vehicle) return;
    if (brandCode && !modelCode) {
      addToast({ title: "Thiếu dòng xe", description: "Chọn dòng xe cho hãng đã chọn.", color: "warning" });
      return;
    }
    setSaving(true);
    try {
      await updateVehicleInfo(vehicle.id, {
        brandCode: brandCode || undefined,
        modelCode: modelCode || undefined,
        imageUrl: imageUrl.trim(),
        note: note.trim(),
      });
      addToast({ title: "Đã lưu", description: `Đã cập nhật xe ${vehicle.licensePlate}.`, color: "success" });
      onSaved();
    } catch (error: any) {
      addToast({
        title: "Không thể lưu",
        description: error?.response?.data?.message ?? "Vui lòng thử lại.",
        color: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(vehicle)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Sửa thông tin xe</DialogTitle>
          <DialogDescription>
            {vehicle?.customerName ? `Chủ xe: ${vehicle.customerName}` : "Xe chưa có khách hàng"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Biển số xe</Label>
            <div className="flex h-9 items-center gap-2 rounded-md border bg-muted px-3 font-mono font-semibold">
              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
              {vehicle?.licensePlate}
            </div>
            <p className="text-xs text-muted-foreground">Biển số không thể thay đổi.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Hãng xe</Label>
              <Select value={brandCode} onValueChange={handleBrandChange}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn hãng" />
                </SelectTrigger>
                <SelectContent>
                  {brands.map((b) => (
                    <SelectItem key={b.code} value={b.code}>
                      {b.brandName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Dòng xe</Label>
              <Select value={modelCode} onValueChange={setModelCode} disabled={!brandCode}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={brandCode ? "Chọn dòng xe" : "Chọn hãng trước"} />
                </SelectTrigger>
                <SelectContent>
                  {models.map((m) => (
                    <SelectItem key={m.code} value={m.code}>
                      {m.modelName} {m.size ? `(${m.size})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {selectedModel?.size && (
            <p className="-mt-2 text-xs text-muted-foreground">
              Kích thước xe: <b>{selectedModel.size}</b> (theo dòng xe — dùng để tính giá dịch vụ)
            </p>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Link ảnh xe</Label>
            <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Ghi chú</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Màu xe, tình trạng, lưu ý khi chăm sóc..."
              rows={3}
              className="resize-none"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Hủy
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Lưu thay đổi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
