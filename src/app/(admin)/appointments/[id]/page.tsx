"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, Loader2, X } from "lucide-react";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppointmentManager } from "@/services/useAppointmentManager";
import { useBrandManager } from "@/services/useBrandManager";
import { useModelManager } from "@/services/useModelManager";
import { useServiceManager } from "@/services/useServiceAll";
import { useServiceCatalogManager } from "@/services/userServiceCatalogManager";
import { useAuth } from "@/contexts/AuthContext";
import type { Appointment, AppointmentStatus } from "@/types/Appointment";
import type { BrandDTO, ModelDTO, ServiceCatalogDTO, ServiceDTO } from "@/types/OrderResponse";

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  PENDING_CONFIRMATION: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  CANCELLED: "Đã hủy",
  CONVERTED: "Đã chuyển đơn",
};

const STATUS_CLASSES: Record<AppointmentStatus, string> = {
  PENDING_CONFIRMATION: "border-amber-200 bg-amber-50 text-amber-700",
  CONFIRMED: "border-blue-200 bg-blue-50 text-blue-700",
  CANCELLED: "border-red-200 bg-red-50 text-red-700",
  CONVERTED: "border-green-200 bg-green-50 text-green-700",
};

function getErrorStatus(error: unknown) {
  const candidate = error as { response?: { status?: number } };
  return candidate?.response?.status;
}

function formatMoney(value: number | null) {
  return value == null ? "—" : `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
}

function formatDate(date: string) {
  if (!date) return "—";
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString("vi-VN");
}

export default function AppointmentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const role = (user?.role ?? "").toUpperCase().replace(/^ROLE_/, "");
  const canManageAppointment = role === "ADMIN";
  const canConvertAppointment = role === "ADMIN" || role === "STAFF";
  const id = params.id;
  const {
    getAppointmentById,
    confirmAppointment,
    cancelAppointment,
    convertAppointment,
  } = useAppointmentManager();
  const { getAllBrands } = useBrandManager();
  const { getModelsByBrandCode } = useModelManager();
  const { getAllServiceCode } = useServiceManager();
  const { getServiceCatalogByServiceId } = useServiceCatalogManager();

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDate, setConfirmDate] = useState("");
  const [confirmTime, setConfirmTime] = useState("");
  const [confirmPrice, setConfirmPrice] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [brandCode, setBrandCode] = useState("");
  const [modelCode, setModelCode] = useState("");
  const [serviceCatalogCode, setServiceCatalogCode] = useState("");
  const [brands, setBrands] = useState<BrandDTO[]>([]);
  const [models, setModels] = useState<ModelDTO[]>([]);
  const [catalogs, setCatalogs] = useState<ServiceCatalogDTO[]>([]);
  const [masterLoading, setMasterLoading] = useState(false);
  const [masterError, setMasterError] = useState<string | null>(null);
  const [modelsLoading, setModelsLoading] = useState(false);
  const masterAttemptedRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAppointmentById(id);
      setAppointment(data);
      if (data) {
        setConfirmDate(data.requestedDate ?? "");
        setConfirmTime(data.requestedTime?.slice(0, 5) ?? "");
        setConfirmPrice(data.confirmedPrice != null ? String(data.confirmedPrice) : data.estimatedPrice != null ? String(data.estimatedPrice) : "");
        setServiceCatalogCode(data.serviceCatalogCode ?? "");
      }
    } catch {
      setError("Không thể tải lịch hẹn. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [getAppointmentById, id]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMasterData = useCallback(async () => {
    if (masterAttemptedRef.current) return;
    masterAttemptedRef.current = true;
    setMasterLoading(true);
    setMasterError(null);
    try {
      const [brandData, serviceData] = await Promise.all([getAllBrands(), getAllServiceCode()]);
      setBrands((brandData ?? []) as BrandDTO[]);
      const typedServices = (serviceData ?? []) as ServiceDTO[];
      const servicesWithIds = typedServices.filter((service) => service.id);
      let catalogFailures = 0;
      const catalogGroups = await Promise.all(
        servicesWithIds.map(async (service) => {
          try {
            return { items: await getServiceCatalogByServiceId(service.id), failed: false };
          } catch {
            catalogFailures += 1;
            return { items: [], failed: true };
          }
        })
      );
      if (servicesWithIds.length > 0 && catalogFailures === servicesWithIds.length) {
        throw new Error("catalog-load-failed");
      }
      const unique = new Map<string, ServiceCatalogDTO>();
      catalogGroups.flatMap((group) => group.items).forEach((catalog: ServiceCatalogDTO) => {
        if (catalog?.code) unique.set(catalog.code, catalog);
      });
      setCatalogs(Array.from(unique.values()));
    } catch {
      masterAttemptedRef.current = false;
      setMasterError("Không thể tải danh mục xe và dịch vụ.");
      setFeedback("Không thể tải danh mục xe và dịch vụ. Bạn có thể thử lại.");
    } finally {
      setMasterLoading(false);
    }
  }, [getAllBrands, getAllServiceCode, getServiceCatalogByServiceId]);

  useEffect(() => {
    if (appointment?.status === "CONFIRMED") loadMasterData();
  }, [appointment?.status, loadMasterData]);

  const retryMasterData = () => {
    masterAttemptedRef.current = false;
    void loadMasterData();
  };

  useEffect(() => {
    if (!brandCode) {
      setModels([]);
      setModelCode("");
      return;
    }
    let mounted = true;
    setModelsLoading(true);
    getModelsByBrandCode(brandCode)
      .then((data) => {
        if (mounted) setModels((data ?? []) as ModelDTO[]);
      })
      .catch(() => {
        if (mounted) setFeedback("Không thể tải mẫu xe của hãng đã chọn.");
      })
      .finally(() => {
        if (mounted) setModelsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [brandCode, getModelsByBrandCode]);

  const selectedCatalog = useMemo(() => catalogs.find((catalog) => catalog.code === serviceCatalogCode), [catalogs, serviceCatalogCode]);

  const handleConfirm = async () => {
    if (!appointment || submitting || !canManageAppointment) return;
    const rawPrice = confirmPrice.trim();
    const price = Number(rawPrice);
    if (!confirmDate || !confirmTime || !rawPrice || !Number.isFinite(price) || price < 0) {
      setFeedback("Vui lòng nhập ngày, giờ và giá xác nhận hợp lệ.");
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const updated = await confirmAppointment(appointment.id, {
        version: appointment.version,
        requestedDate: confirmDate,
        requestedTime: confirmTime,
        confirmedPrice: price,
      });
      setAppointment(updated);
      setFeedback("Đã xác nhận lịch và giá. Nhân viên có thể bổ sung xe để chuyển order.");
    } catch (error) {
      if (getErrorStatus(error) === 409) {
        setFeedback("Lịch hẹn đã thay đổi. Đang tải lại dữ liệu mới nhất.");
        await load();
      } else setFeedback("Không thể xác nhận lịch hẹn. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!appointment || submitting || !canManageAppointment || !window.confirm("Bạn chắc chắn muốn hủy lịch hẹn này?")) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const updated = await cancelAppointment(appointment.id, { version: appointment.version });
      setAppointment(updated);
      setFeedback("Đã hủy lịch hẹn.");
    } catch (error) {
      if (getErrorStatus(error) === 409) {
        setFeedback("Lịch hẹn đã thay đổi. Đang tải lại dữ liệu mới nhất.");
        await load();
      } else setFeedback("Không thể hủy lịch hẹn. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvert = async () => {
    if (!appointment || submitting || !canConvertAppointment) return;
    if (!licensePlate.trim() || !brandCode || !modelCode || !serviceCatalogCode) {
      setFeedback("Vui lòng nhập biển số và chọn đầy đủ hãng, mẫu xe, bảng giá dịch vụ.");
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const updated = await convertAppointment(appointment.id, {
        version: appointment.version,
        licensePlate: licensePlate.trim(),
        brandCode,
        modelCode,
        serviceCatalogCode,
      });
      setAppointment(updated);
      setFeedback("Đã chuyển lịch hẹn thành order.");
      if (updated.orderId) router.push(`/order/${updated.orderId}`);
    } catch (error) {
      if (getErrorStatus(error) === 409) {
        setFeedback("Lịch hẹn đã thay đổi hoặc đã được chuyển. Đang tải lại dữ liệu mới nhất.");
        await load();
      } else setFeedback("Không thể chuyển lịch hẹn thành order. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <SidebarInset><div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-muted-foreground" /></div></SidebarInset>;
  if (error || !appointment) {
    return <SidebarInset><div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 p-6 text-center"><p className="text-sm text-red-600">{error ?? "Không tìm thấy lịch hẹn."}</p><Button variant="outline" onClick={load}>Thử lại</Button><Button variant="link" asChild><Link href="/appointments">Quay lại danh sách</Link></Button></div></SidebarInset>;
  }

  return (
    <SidebarInset className="relative w-full">
      <header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b bg-background p-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <Breadcrumb><BreadcrumbList><BreadcrumbItem><BreadcrumbLink href="/appointments">Lịch hẹn</BreadcrumbLink></BreadcrumbItem><BreadcrumbItem>{appointment.code}</BreadcrumbItem></BreadcrumbList></Breadcrumb>
      </header>

      <div className="space-y-6 bg-gray-50 p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div><Button variant="ghost" className="mb-2 -ml-3" asChild><Link href="/appointments"><ArrowLeft className="h-4 w-4" />Danh sách lịch hẹn</Link></Button><h1 className="text-2xl font-bold">{appointment.code}</h1></div>
          <Badge variant="outline" className={STATUS_CLASSES[appointment.status]}>{STATUS_LABELS[appointment.status]}</Badge>
        </div>

        {feedback && <div role="alert" className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">{feedback}</div>}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>Thông tin lịch hẹn</CardTitle><CardDescription>Thông tin do khách cung cấp qua AI.</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
            <div><Label>Khách hàng</Label><p className="mt-1 font-medium">{appointment.customerName}</p></div>
            <div><Label>Số điện thoại</Label><p className="mt-1">{appointment.phone || "—"}</p></div>
            <div><Label>Xe mô tả</Label><p className="mt-1">{appointment.vehicleDescription || "—"}</p></div>
            <div><Label>Dịch vụ yêu cầu</Label><p className="mt-1">{appointment.requestedService || "—"}</p></div>
            <div><Label>Ngày yêu cầu</Label><p className="mt-1">{formatDate(appointment.requestedDate)}</p></div>
            <div><Label>Giờ yêu cầu</Label><p className="mt-1">{appointment.requestedTime?.slice(0, 5)} {appointment.timezone}</p></div>
            <div><Label>Giá dự kiến</Label><p className="mt-1 font-medium">{formatMoney(appointment.estimatedPrice)}</p></div>
            <div><Label>Mã bảng giá gợi ý</Label><p className="mt-1 font-mono text-sm">{appointment.serviceCatalogCode || "—"}</p></div>
            {appointment.note && <div className="sm:col-span-2"><Label>Ghi chú</Label><p className="mt-1 whitespace-pre-wrap">{appointment.note}</p></div>}
          </CardContent></Card>

          {appointment.status === "PENDING_CONFIRMATION" && <Card><CardHeader><CardTitle>Xác nhận lịch và giá</CardTitle><CardDescription>Quản lý chọn lại ngày, giờ và giá trước khi xác nhận với khách.</CardDescription></CardHeader><CardContent className="space-y-4">
            {canManageAppointment ? <>
              <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="confirm-date">Ngày xác nhận</Label><Input id="confirm-date" type="date" value={confirmDate} onChange={(event) => setConfirmDate(event.target.value)} /></div><div className="space-y-2"><Label htmlFor="confirm-time">Giờ xác nhận</Label><Input id="confirm-time" type="time" value={confirmTime} onChange={(event) => setConfirmTime(event.target.value)} /></div></div>
              <div className="space-y-2"><Label htmlFor="confirm-price">Giá xác nhận (VNĐ)</Label><Input id="confirm-price" type="number" min="0" step="1000" value={confirmPrice} onChange={(event) => setConfirmPrice(event.target.value)} /></div>
              <div className="flex flex-wrap justify-end gap-2"><Button variant="destructive" onClick={handleCancel} disabled={submitting}><X className="h-4 w-4" />Hủy lịch</Button><Button onClick={handleConfirm} disabled={submitting}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Xác nhận lịch</Button></div>
            </> : <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">Bạn cần quyền quản lý để xác nhận lịch hoặc hủy lịch hẹn.</p>}
          </CardContent></Card>}

          {appointment.status === "CONFIRMED" && canConvertAppointment && <Card className="lg:col-span-2"><CardHeader><CardTitle>Thông tin xe và chuyển order</CardTitle><CardDescription>Nhân viên bổ sung biển số xe sau khi quản lý đã xác nhận lịch và giá.</CardDescription></CardHeader><CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"><div className="space-y-2"><Label htmlFor="license-plate">Biển số xe *</Label><Input id="license-plate" placeholder="51A-12345" value={licensePlate} onChange={(event) => setLicensePlate(event.target.value)} /></div><div className="space-y-2"><Label htmlFor="brand-code">Hãng xe *</Label><select id="brand-code" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={brandCode} onChange={(event) => { setBrandCode(event.target.value); setModelCode(""); }} disabled={masterLoading}><option value="">{masterLoading ? "Đang tải..." : "Chọn hãng xe"}</option>{brands.map((brand) => <option key={brand.code} value={brand.code}>{brand.brandName || brand.code}</option>)}</select></div><div className="space-y-2"><Label htmlFor="model-code">Mẫu xe *</Label><select id="model-code" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={modelCode} onChange={(event) => setModelCode(event.target.value)} disabled={!brandCode || modelsLoading}><option value="">{modelsLoading ? "Đang tải..." : "Chọn mẫu xe"}</option>{models.map((model) => <option key={model.code} value={model.code}>{model.modelName}</option>)}</select></div><div className="space-y-2"><Label htmlFor="service-catalog-code">Bảng giá dịch vụ *</Label><select id="service-catalog-code" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={serviceCatalogCode} onChange={(event) => setServiceCatalogCode(event.target.value)} disabled={masterLoading}><option value="">{masterLoading ? "Đang tải..." : "Chọn bảng giá"}</option>{catalogs.map((catalog) => <option key={catalog.code} value={catalog.code}>{catalog.code} · {catalog.size} · {formatMoney(catalog.listedPrice)}</option>)}</select></div></div>
            {masterError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"><span>{masterError}</span><Button type="button" variant="outline" size="sm" onClick={retryMasterData} disabled={masterLoading}>Thử tải lại</Button></div>}
            {selectedCatalog && <p className="text-sm text-muted-foreground">Đã chọn {selectedCatalog.code}, giá niêm yết {formatMoney(selectedCatalog.listedPrice)}.</p>}
            <div className="flex justify-end"><Button onClick={handleConvert} disabled={submitting || masterLoading}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Chuyển thành order</Button></div>
          </CardContent></Card>}

          {appointment.status === "CONFIRMED" && !canConvertAppointment && <Card className="lg:col-span-2"><CardHeader><CardTitle>Thông tin xe và chuyển order</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Bạn cần quyền nhân viên hoặc quản lý để bổ sung xe và chuyển lịch hẹn thành order.</p></CardContent></Card>}

          {appointment.status === "CONVERTED" && <Card className="lg:col-span-2"><CardHeader><CardTitle>Đã chuyển thành order</CardTitle><CardDescription>Lịch hẹn này đã được chuyển sang quy trình vận hành.</CardDescription></CardHeader><CardContent>{appointment.orderId ? <Button asChild><Link href={`/order/${appointment.orderId}`}>Mở order {appointment.orderCode ?? ""}<ExternalLink className="h-4 w-4" /></Link></Button> : <p className="text-sm text-muted-foreground">Order chưa có mã liên kết.</p>}</CardContent></Card>}

          {(appointment.status === "CONFIRMED" || appointment.status === "CONVERTED") && <Card><CardHeader><CardTitle>Giá đã xác nhận</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-green-600">{formatMoney(appointment.confirmedPrice)}</p><p className="mt-1 text-xs text-muted-foreground">Xác nhận bởi {appointment.confirmedBy || "quản lý"}</p></CardContent></Card>}
        </div>
      </div>
    </SidebarInset>
  );
}
