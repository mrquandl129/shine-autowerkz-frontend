"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList } from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Car, ChevronLeft, ChevronRight, Link2, Loader2, Pencil, Search, UserCheck, UserX } from "lucide-react";
import { addToast } from "@heroui/react";
import { useDebounce } from "@/hooks/useDebounce";
import { useVehicleService } from "@/services/useVehicleService";
import type { ManagedVehicle, VehicleLinkFilter, VehicleManagementPage } from "@/types/Vehicle";
import { AssignCustomerDialog } from "./components/AssignCustomerDialog";
import { EditVehicleDialog } from "./components/EditVehicleDialog";
import { VehicleVisitStats } from "./components/VehicleVisitStats";

const PAGE_SIZE = 20;

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "—";

const formatVND = (value: number) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value || 0) + "đ";

function StatCard({ icon: Icon, label, value, tone, active, onClick }: {
  icon: typeof Car;
  label: string;
  value: number;
  tone: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Card
      className={`py-0 cursor-pointer transition-shadow hover:shadow-md ${active ? "ring-2 ring-primary" : ""}`}
      onClick={onClick}
    >
      <CardContent className="flex items-center gap-3 p-4">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold leading-tight">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function VehiclesPage() {
  const { getManagedVehicles } = useVehicleService();
  const [filter, setFilter] = useState<VehicleLinkFilter>("unlinked");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<VehicleManagementPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [assignTarget, setAssignTarget] = useState<ManagedVehicle | null>(null);
  const [editTarget, setEditTarget] = useState<ManagedVehicle | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const result = await getManagedVehicles({ search: debouncedSearch, linked: filter, page, size: PAGE_SIZE });
      if (id === requestId.current) setData(result);
    } catch (error: any) {
      if (id === requestId.current) {
        addToast({
          title: "Lỗi",
          description: error?.response?.data?.message ?? "Không tải được danh sách xe.",
          color: "danger",
        });
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [getManagedVehicles, debouncedSearch, filter, page]);

  useEffect(() => {
    load();
  }, [load]);

  // Đổi tab hoặc từ khoá → về trang đầu
  useEffect(() => {
    setPage(0);
  }, [filter, debouncedSearch]);

  const summary = data?.summary ?? { total: 0, linked: 0, unlinked: 0 };
  const rows = data?.page.content ?? [];
  const totalPages = Math.max(1, data?.page.totalPages ?? 1);

  return (
    <SidebarInset className="relative w-full">
      <header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b bg-background p-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Xe đã vào xưởng</BreadcrumbLink>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </header>

      <div className="container mx-auto space-y-5 p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard icon={Car} label="Tổng số xe" value={summary.total} tone="bg-blue-50 text-blue-600"
            active={filter === "all"} onClick={() => setFilter("all")} />
          <StatCard icon={UserX} label="Chưa có khách hàng" value={summary.unlinked} tone="bg-amber-50 text-amber-600"
            active={filter === "unlinked"} onClick={() => setFilter("unlinked")} />
          <StatCard icon={UserCheck} label="Đã có khách hàng" value={summary.linked} tone="bg-emerald-50 text-emerald-600"
            active={filter === "linked"} onClick={() => setFilter("linked")} />
        </div>

        <VehicleVisitStats
          onSelect={(keyword) => {
            // Bấm vào hãng / dòng xe → xem tất cả xe thuộc mục đó
            setFilter("all");
            setSearch(keyword);
          }}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={filter} onValueChange={(v) => setFilter(v as VehicleLinkFilter)}>
            <TabsList>
              <TabsTrigger value="unlinked">Chưa có khách ({summary.unlinked})</TabsTrigger>
              <TabsTrigger value="linked">Đã có khách ({summary.linked})</TabsTrigger>
              <TabsTrigger value="all">Tất cả ({summary.total})</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Biển số, hãng, dòng xe, tên / SĐT / Zalo chủ xe..."
              className="pl-8"
            />
          </div>
        </div>

        <div className="rounded-lg border bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Biển số</TableHead>
                <TableHead>Xe</TableHead>
                <TableHead>Chủ xe</TableHead>
                <TableHead className="text-center">Lượt vào xưởng</TableHead>
                <TableHead>Lần gần nhất</TableHead>
                <TableHead className="text-right">Tổng hoá đơn</TableHead>
                <TableHead className="w-[170px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    Không có xe phù hợp
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((v) => (
                  <TableRow key={v.id} className={loading ? "opacity-60" : ""}>
                    <TableCell className="font-mono font-semibold">{v.licensePlate}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>
                          {v.brandName || v.modelName
                            ? `${v.brandName ?? ""} ${v.modelName ?? ""}`.trim()
                            : <span className="text-muted-foreground italic">Chưa rõ hãng/dòng</span>}
                        </span>
                        {v.size && <Badge variant="outline">{v.size}</Badge>}
                      </div>
                      {v.note && <div className="max-w-[260px] truncate text-xs text-muted-foreground">{v.note}</div>}
                    </TableCell>
                    <TableCell>
                      {v.customerId ? (
                        <div>
                          <div className="font-medium">{v.customerName}</div>
                          <div className="text-xs text-muted-foreground">
                            {v.customerPhone || (v.customerZaloName ? `Zalo: ${v.customerZaloName}` : "—")}
                          </div>
                        </div>
                      ) : (
                        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                          Chưa có khách
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">{v.visitCount}</TableCell>
                    <TableCell>{formatDate(v.lastVisitDate)}</TableCell>
                    <TableCell className="text-right">{v.visitCount ? formatVND(v.totalSpending) : "—"}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {!v.customerId && (
                          <Button size="sm" onClick={() => setAssignTarget(v)}>
                            <Link2 className="mr-1 h-4 w-4" />
                            Gắn khách
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => setEditTarget(v)} title="Sửa thông tin xe">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {(data?.page.totalElements ?? 0) > 0 && (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{data?.page.totalElements} xe</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span>Trang {page + 1} / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <AssignCustomerDialog
        vehicle={assignTarget}
        onOpenChange={(open) => !open && setAssignTarget(null)}
        onAssigned={() => {
          setAssignTarget(null);
          load();
        }}
      />
      <EditVehicleDialog
        vehicle={editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
        onSaved={() => {
          setEditTarget(null);
          load();
        }}
      />
    </SidebarInset>
  );
}
