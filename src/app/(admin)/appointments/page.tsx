"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Eye, Loader2, Search } from "lucide-react";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAppointmentManager } from "@/services/useAppointmentManager";
import type { Appointment, AppointmentStatus } from "@/types/Appointment";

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

function formatDate(date: string) {
  if (!date) return "—";
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString("vi-VN");
}

function formatMoney(value: number | null) {
  return value == null ? "—" : `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
}

export default function AppointmentsPage() {
  const { getAppointments } = useAppointmentManager();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | AppointmentStatus>("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAppointments(await getAppointments());
    } catch {
      setError("Không thể tải danh sách lịch hẹn. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [getAppointments]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return appointments.filter((item) => {
      const matchesStatus = status === "ALL" || item.status === status;
      const matchesSearch = !query || [
        item.code,
        item.customerName,
        item.phone,
        item.vehicleDescription,
        item.requestedService,
      ].some((value) => value?.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [appointments, search, status]);

  return (
    <SidebarInset className="relative w-full">
      <header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b bg-background p-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/appointments">Lịch hẹn</BreadcrumbLink>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </header>

      <div className="space-y-5 p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Lịch hẹn tư vấn</h1>
            <p className="text-sm text-muted-foreground">{filtered.length} lịch hẹn</p>
          </div>
          <Button variant="outline" onClick={load} disabled={loading}>
            <CalendarClock className="h-4 w-4" />
            Làm mới
          </Button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Tìm mã, khách hàng, SĐT, xe..." value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <select className="h-9 rounded-md border bg-background px-3 text-sm" value={status} onChange={(event) => setStatus(event.target.value as "ALL" | AppointmentStatus)} aria-label="Lọc trạng thái">
            <option value="ALL">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
            <p>{error}</p>
            <Button variant="outline" className="mt-3" onClick={load}>Thử lại</Button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Mã lịch</TableHead>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Thời gian yêu cầu</TableHead>
                  <TableHead>Dịch vụ</TableHead>
                  <TableHead className="text-right">Giá dự kiến</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right"> </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="py-16 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" /></TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="py-16 text-center text-muted-foreground">Không có lịch hẹn phù hợp.</TableCell></TableRow>
                ) : filtered.map((item) => (
                  <TableRow key={item.id} className="hover:bg-muted/30">
                    <TableCell className="font-mono font-medium text-blue-600">{item.code}</TableCell>
                    <TableCell>
                      <div className="font-medium">{item.customerName}</div>
                      <div className="text-xs text-muted-foreground">{item.phone || "—"}</div>
                    </TableCell>
                    <TableCell>
                      <div>{formatDate(item.requestedDate)}</div>
                      <div className="text-xs text-muted-foreground">{item.requestedTime?.slice(0, 5)} {item.timezone}</div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-52 truncate">{item.requestedService || "—"}</div>
                      <div className="text-xs text-muted-foreground">{item.vehicleDescription || "Chưa có mô tả xe"}</div>
                    </TableCell>
                    <TableCell className="text-right font-medium">{formatMoney(item.estimatedPrice)}</TableCell>
                    <TableCell><Badge variant="outline" className={STATUS_CLASSES[item.status]}>{STATUS_LABELS[item.status]}</Badge></TableCell>
                    <TableCell className="text-right"><Button asChild variant="ghost" size="icon" aria-label={`Xem ${item.code}`}><Link href={`/appointments/${item.id}`}><Eye className="h-4 w-4" /></Link></Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </SidebarInset>
  );
}
