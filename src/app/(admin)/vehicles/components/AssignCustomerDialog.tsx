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
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, Loader2, Search, UserPlus } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { useCustomerManager } from "@/services/useCustomerManager";
import { useCustomerService } from "@/services/useCustomerService";
import { useVehicleService } from "@/services/useVehicleService";
import { contactLabel, validateCustomerContact } from "@/shared/utils/customerContact";
import type { CustomerDTO } from "@/types/OrderResponse";
import type { ManagedVehicle } from "@/types/Vehicle";

interface Props {
  vehicle: ManagedVehicle | null;
  onOpenChange: (open: boolean) => void;
  onAssigned: () => void;
}

type Mode = "existing" | "new";

export function AssignCustomerDialog({ vehicle, onOpenChange, onAssigned }: Props) {
  const { getCustomersByPhoneOrPlate } = useCustomerManager();
  const { createCustomer } = useCustomerService();
  const { assignVehicleToCustomer } = useVehicleService();

  const [mode, setMode] = useState<Mode>("existing");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 400);
  const [results, setResults] = useState<CustomerDTO[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<CustomerDTO | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zaloName, setZaloName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [includeOrders, setIncludeOrders] = useState(true);
  const [saving, setSaving] = useState(false);

  // Mở cho xe khác → làm mới form
  useEffect(() => {
    if (!vehicle) return;
    setMode("existing");
    setQuery("");
    setResults([]);
    setSelected(null);
    setName("");
    setPhone("");
    setZaloName("");
    setFormError(null);
    setIncludeOrders(true);
  }, [vehicle]);

  useEffect(() => {
    const term = debouncedQuery.trim();
    if (!vehicle || term.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    getCustomersByPhoneOrPlate(term)
      .then((list) => !cancelled && setResults(list.slice(0, 20)))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, vehicle, getCustomersByPhoneOrPlate]);

  const handleSave = async () => {
    if (!vehicle) return;
    setSaving(true);
    try {
      let customerId: string;
      let customerName: string;

      if (mode === "existing") {
        if (!selected) {
          addToast({ title: "Chưa chọn khách", description: "Hãy chọn một khách hàng.", color: "warning" });
          return;
        }
        customerId = selected.id;
        customerName = selected.name;
      } else {
        if (!name.trim()) {
          setFormError("Nhập tên khách hàng");
          return;
        }
        const contactError = validateCustomerContact({ phone, zaloName });
        if (contactError) {
          setFormError(contactError);
          return;
        }
        // Tạo khách và gắn luôn xe đang có (linkVehicleId) trong một lần gọi
        const created = await createCustomer({
          name: name.trim(),
          phone: phone.trim() || undefined,
          zaloName: zaloName.trim() || undefined,
          vehicle: { licensePlate: vehicle.licensePlate, linkVehicleId: vehicle.id },
        });
        if (!created) throw new Error("Không thể tạo khách hàng");
        customerId = created.id;
        customerName = created.name;
      }

      // Gắn xe (an toàn khi đã gắn sẵn) + tuỳ chọn gán hoá đơn cũ
      const ordersAssigned = await assignVehicleToCustomer(
        vehicle.id,
        customerId,
        includeOrders && vehicle.unassignedOrderCount > 0
      );

      addToast({
        title: "Đã gắn khách hàng",
        description:
          `Xe ${vehicle.licensePlate} đã thuộc về ${customerName}` +
          (ordersAssigned > 0 ? `, kèm ${ordersAssigned} hoá đơn cũ.` : "."),
        color: "success",
      });
      onAssigned();
    } catch (error: any) {
      addToast({
        title: "Không thể gắn khách hàng",
        description: error?.response?.data?.message ?? error?.message ?? "Vui lòng thử lại.",
        color: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const canSave =
    mode === "existing" ? Boolean(selected) : Boolean(name.trim() && (phone.trim() || zaloName.trim()));

  return (
    <Dialog open={Boolean(vehicle)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Gắn khách hàng cho xe {vehicle?.licensePlate}</DialogTitle>
          <DialogDescription>
            {[vehicle?.brandName, vehicle?.modelName].filter(Boolean).join(" ") || "Chưa rõ hãng/dòng xe"}
            {vehicle?.visitCount ? ` · ${vehicle.visitCount} lượt vào xưởng` : ""}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="existing">
              <Search className="mr-1 h-4 w-4" />
              Chọn khách có sẵn
            </TabsTrigger>
            <TabsTrigger value="new">
              <UserPlus className="mr-1 h-4 w-4" />
              Tạo khách mới
            </TabsTrigger>
          </TabsList>

          <TabsContent value="existing" className="space-y-3 pt-3">
            <Input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(null);
              }}
              placeholder="Tìm theo tên, số điện thoại hoặc tên Zalo..."
            />
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {searching && <Loader2 className="mx-auto my-4 h-5 w-5 animate-spin text-muted-foreground" />}
              {!searching && query.trim().length >= 2 && results.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Không tìm thấy khách.{" "}
                  <button type="button" className="text-primary underline" onClick={() => {
                    setMode("new");
                    setName(query.trim());
                  }}>
                    Tạo khách mới
                  </button>
                </p>
              )}
              {results.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c)}
                  className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-muted ${
                    selected?.id === c.id ? "border-primary bg-primary/5" : ""
                  }`}
                >
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {contactLabel(c)}
                      {c.vehicles?.length ? ` · ${c.vehicles.length} xe` : ""}
                    </div>
                  </div>
                  {selected?.id === c.id && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="new" className="space-y-3 pt-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Tên khách hàng <span className="text-red-500">*</span></Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Số điện thoại</Label>
                <Input value={phone} onChange={(e) => { setPhone(e.target.value); setFormError(null); }} placeholder="0912345678" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Tên Zalo</Label>
                <Input value={zaloName} onChange={(e) => { setZaloName(e.target.value); setFormError(null); }} placeholder="Nếu không có SĐT" />
              </div>
            </div>
            {formError && <p className="text-xs text-red-600">{formError}</p>}
          </TabsContent>
        </Tabs>

        {vehicle && vehicle.unassignedOrderCount > 0 && (
          <label className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
            <Checkbox
              checked={includeOrders}
              onCheckedChange={(v) => setIncludeOrders(v === true)}
              className="mt-0.5"
            />
            <span>
              Gán luôn <b>{vehicle.unassignedOrderCount} hoá đơn cũ</b> của xe này (đang là &quot;Khách lẻ&quot;) cho
              khách hàng — để lịch sử và tổng chi tiêu của khách được đầy đủ.
            </span>
          </label>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Hủy
          </Button>
          <Button onClick={handleSave} disabled={saving || !canSave}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            {mode === "new" ? "Tạo khách và gắn xe" : "Gắn khách hàng"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
