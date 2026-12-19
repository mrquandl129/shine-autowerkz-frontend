"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3, Loader2 } from "lucide-react";
import { useVehicleService } from "@/services/useVehicleService";
import type { VehicleVisitGroup, VehicleVisitStats as Stats } from "@/types/Vehicle";

type Period = "30d" | "90d" | "365d" | "all";

const PERIODS: { value: Period; label: string; days?: number }[] = [
  { value: "30d", label: "30 ngày qua", days: 30 },
  { value: "90d", label: "3 tháng qua", days: 90 },
  { value: "365d", label: "12 tháng qua", days: 365 },
  { value: "all", label: "Toàn bộ thời gian" },
];

/** yyyy-MM-dd theo giờ máy (không dùng toISOString để tránh lệch ngày theo UTC). */
const toLocalDate = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

function RankList({
  title,
  items,
  total,
  emptyText,
  unknownVisits,
  unknownLabel,
  onSelect,
  showBrand,
}: {
  title: string;
  items: VehicleVisitGroup[];
  total: number;
  emptyText: string;
  unknownVisits: number;
  unknownLabel: string;
  onSelect?: (name: string) => void;
  showBrand?: boolean;
}) {
  const max = Math.max(1, ...items.map((i) => i.visits));
  return (
    <div className="space-y-2">
      <h4 className="text-sm font-semibold">{title}</h4>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ol className="space-y-1.5">
          {items.map((item, index) => {
            const percent = total ? Math.round((item.visits / total) * 1000) / 10 : 0;
            return (
              <li key={item.code}>
                <button
                  type="button"
                  onClick={() => onSelect?.(item.name)}
                  className="group w-full rounded-md px-2 py-1.5 text-left hover:bg-muted"
                  title="Lọc danh sách xe theo mục này"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                          index < 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span className="truncate font-medium">
                        {item.name}
                        {showBrand && item.brandName && (
                          <span className="font-normal text-muted-foreground"> · {item.brandName}</span>
                        )}
                      </span>
                      {item.size && <Badge variant="outline" className="shrink-0">{item.size}</Badge>}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <b>{item.visits}</b> lượt
                      <span className="text-muted-foreground"> · {item.vehicles} xe · {percent}%</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-primary/70 transition-all group-hover:bg-primary"
                      style={{ width: `${(item.visits / max) * 100}%` }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {unknownVisits > 0 && (
        <p className="px-2 text-xs text-muted-foreground">
          + {unknownVisits} lượt của xe {unknownLabel} (không xếp hạng)
        </p>
      )}
    </div>
  );
}

export function VehicleVisitStats({ onSelect }: { onSelect?: (keyword: string) => void }) {
  const { getVehicleVisitStats } = useVehicleService();
  const [period, setPeriod] = useState<Period>("365d");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const days = PERIODS.find((p) => p.value === period)?.days;
    const today = new Date();
    const from = days ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - days + 1) : null;
    let cancelled = false;
    setLoading(true);
    setError(false);
    getVehicleVisitStats({
      dateFrom: from ? toLocalDate(from) : undefined,
      dateTo: days ? toLocalDate(today) : undefined,
      limit: 10,
    })
      .then((result) => !cancelled && setStats(result))
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [period, getVehicleVisitStats]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4" />
            Hãng & dòng xe vào xưởng nhiều nhất
          </CardTitle>
          {stats && (
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.totalVisits} lượt vào xưởng · {stats.totalVehicles} xe khác nhau
            </p>
          )}
        </div>
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger className="w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {loading && !stats ? (
          <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />
        ) : error ? (
          <p className="py-6 text-center text-sm text-red-600">Không tải được thống kê.</p>
        ) : (
          <div className={`grid gap-6 md:grid-cols-2 ${loading ? "opacity-60" : ""}`}>
            <RankList
              title="Top hãng xe"
              items={stats?.topBrands ?? []}
              total={stats?.totalVisits ?? 0}
              emptyText="Chưa có lượt vào xưởng trong khoảng này"
              unknownVisits={stats?.unknownBrandVisits ?? 0}
              unknownLabel="chưa rõ hãng"
              onSelect={onSelect}
            />
            <RankList
              title="Top dòng xe"
              items={stats?.topModels ?? []}
              total={stats?.totalVisits ?? 0}
              emptyText="Chưa có lượt vào xưởng trong khoảng này"
              unknownVisits={stats?.unknownModelVisits ?? 0}
              unknownLabel="chưa rõ dòng xe"
              onSelect={onSelect}
              showBrand
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
