"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { addToast } from "@heroui/react";
import { Download, Loader2, Plus, Save, Trash2 } from "lucide-react";
import HeaderBreadcrumb from "@/shared/components/layout/Header";
import { SidebarInset } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebounce } from "@/hooks/useDebounce";
import { useBonusService } from "@/services/useBonusService";
import { useEmployeeManager } from "@/services/useEmployeeManager";
import {
  adviceTier, bonusPeriod, bonusRow, currentBonusMonth, DEFAULT_TECH_RATE, OVERTIME_CAR_BONUS, parseRate, splitBonus,
  toCsv,
} from "@/shared/utils/bonus";
import type {
  BonusCar, BonusManualCar, BonusMember, BonusPeriodData, BonusPeriodRecord, BonusRowEdit,
} from "@/types/Bonus";
import type { Employee } from "@/types/Employee";

const DEFAULT_MIN_PRICE = 790_000;
const DEFAULT_COEFFICIENT = 0.8;
const EMPTY_CHOICES: BonusPeriodData = {
  minPrice: DEFAULT_MIN_PRICE, excluded: [], edits: {}, manual: [], overtimeCars: 0,
};

/** Bản đã tải của một kỳ: `choices` khác `saved` nghĩa là còn thay đổi chưa lưu */
interface LoadedPeriod {
  month: string;
  record: BonusPeriodRecord;
  saved: BonusPeriodData;
}

const number = (value: number) => new Intl.NumberFormat("vi-VN").format(value);
const money = (value: number) => `${number(value)}đ`;
const viDate = (iso: string) => iso.split("-").reverse().join("/");
const viMonth = (month: string) => month.split("-").reverse().join("/");
const digits = (text: string) => Number(text.replace(/\D/g, ""));
const isPaid = (car: BonusCar) => ["DONE", "PAID"].includes((car.paymentStatus ?? "").toUpperCase());
/** Dán phim, PPF, decal thường thuê thợ ngoài nên mức kỹ thuật thay đổi theo xe */
const isFilm = (names: string) =>
  names.split(" + ").some((name) => !/hiệu chỉnh/i.test(name) && /ppf|film|phim|decal|wrap|shield|vision|\bcr\b/i.test(name));

const UNSAVED_MESSAGE = "Bảng chia thưởng có thay đổi chưa lưu. Bỏ các thay đổi này?";
const selectClass = "h-9 w-32 rounded-md border bg-background px-2 text-sm";

export default function BonusPage() {
  const { getLargeServices, getPeriod, savePeriod } = useBonusService();
  const { getAllEmployees } = useEmployeeManager();

  const [month, setMonth] = useState(() => currentBonusMonth());
  const [choices, setChoices] = useState<BonusPeriodData>(EMPTY_CHOICES);
  const debouncedMinPrice = useDebounce(choices.minPrice, 400);
  const [loaded, setLoaded] = useState<LoadedPeriod | null>(null);
  const [saving, setSaving] = useState(false);
  const [cars, setCars] = useState<BonusCar[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [carsLoading, setCarsLoading] = useState(true);
  const [carsFailed, setCarsFailed] = useState(false);
  const [periodFailed, setPeriodFailed] = useState(false);
  const requestId = useRef(0);
  const periodRequestId = useRef(0);
  const period = useMemo(() => bonusPeriod(month), [month]);

  const dirty = loaded !== null && choices !== loaded.saved;

  const applyRecord = useCallback((record: BonusPeriodRecord) => {
    const saved = { ...EMPTY_CHOICES, ...record.data };
    setLoaded({ month: record.month, record, saved });
    setChoices(saved);
  }, []);

  const loadPeriod = useCallback(async () => {
    const id = ++periodRequestId.current;
    setLoaded(null);
    setPeriodFailed(false);
    try {
      const record = await getPeriod(month);
      if (id === periodRequestId.current) applyRecord(record);
    } catch {
      if (id === periodRequestId.current) setPeriodFailed(true);
    }
  }, [getPeriod, month, applyRecord]);

  useEffect(() => {
    loadPeriod();
  }, [loadPeriod]);

  // Rời trang khi chưa lưu: hỏi lại, cả khi đóng tab lẫn khi bấm menu
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || link.hasAttribute("download")) return;
      if (!window.confirm(UNSAVED_MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  const changeMonth = (next: string) => {
    if (!next || next === month || (dirty && !window.confirm(UNSAVED_MESSAGE))) return;
    setLoaded(null);
    setChoices(EMPTY_CHOICES);
    setMonth(next);
  };

  const updateChoices = (patch: Partial<BonusPeriodData>) => setChoices((current) => ({ ...current, ...patch }));

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setCarsLoading(true);
    setCarsFailed(false);
    setCars([]);
    try {
      const result = await getLargeServices(period.from, period.to, debouncedMinPrice);
      if (id === requestId.current) setCars(result.cars);
    } catch {
      if (id === requestId.current) setCarsFailed(true);
    } finally {
      if (id === requestId.current) setCarsLoading(false);
    }
  }, [getLargeServices, period, debouncedMinPrice]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    getAllEmployees("active")
      .then(setEmployees)
      .catch(() =>
        addToast({ title: "Lỗi", description: "Không tải được danh sách nhân viên.", color: "danger" })
      );
  }, [getAllEmployees]);

  const failed = carsFailed || periodFailed;
  const ready = loaded?.month === month && !carsLoading && !failed && debouncedMinPrice === choices.minPrice;
  const loading = !ready && !failed;

  const members: BonusMember[] =
    choices.members ??
    // Ghi chú là nhận xét riêng của kỳ, không mang sang kỳ sau
    loaded?.record.previousMembers?.map((m) => ({ ...m, note: "" })) ??
    employees.map((e) => ({ id: String(e.id), name: e.name, coefficient: DEFAULT_COEFFICIENT, note: "" }));

  const updateMembers = (next: BonusMember[]) => updateChoices({ members: next });
  const editMember = (id: string, patch: Partial<BonusMember>) =>
    updateMembers(members.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const editRow = (code: string, patch: BonusRowEdit) =>
    updateChoices({ edits: { ...choices.edits, [code]: { ...choices.edits[code], ...patch } } });
  const removeManual = (code: string) => {
    const edits = { ...choices.edits };
    delete edits[code];
    updateChoices({ manual: choices.manual.filter((car) => car.code !== code), edits });
  };

  const memberName = (id: string) => members.find((m) => m.id === id)?.name;
  const invoiceStaff = (car: BonusCar) =>
    (car.employeeIds ?? "")
      .split(",")
      .map((id) => employees.find((e) => String(e.id) === id.trim())?.name)
      .filter(Boolean)
      .join(", ");

  const rows = [
    ...cars.map((car) => ({ car, manual: null as BonusManualCar | null, code: car.code, services: car.serviceNames, base: car.price })),
    ...choices.manual.map((manual) => ({ car: null, manual, code: manual.code, services: manual.serviceNames, base: 0 })),
  ].map((row) => {
    const edit = choices.edits[row.code] ?? {};
    // Bỏ người tư vấn đã bị xoá khỏi đội để không chia đôi với người không còn trong danh sách
    const advisers = (edit.advisers ?? []).filter((id) => memberName(id) !== undefined);
    return { ...row, edit, active: !choices.excluded.includes(row.code), result: bonusRow(row.base, { ...edit, advisers }) };
  });
  const included = rows.filter((row) => row.active);
  const { techFund, totalCoefficient, adviceTotal, shares } = splitBonus(
    included.map((row) => row.result), members, choices.overtimeCars
  );
  const revenue = included.reduce((sum, row) => sum + row.result.price, 0);
  const unpaid = included.filter((row) => row.car && !isPaid(row.car)).length;
  const techSplit = members.length > 0 && totalCoefficient > 0;
  const total = adviceTotal + (techSplit ? techFund : 0);

  const savedResult = loaded?.saved.result;
  const invoicesChanged =
    ready && !dirty && !!savedResult && (savedResult.advice !== adviceTotal || savedResult.tech !== techFund);

  const save = async () => {
    if (!ready || !loaded || saving) return;
    setSaving(true);
    try {
      const result = { advice: adviceTotal, tech: techFund, total };
      applyRecord(await savePeriod(month, { ...choices, members, result }, loaded.record.version));
      addToast({ title: "Đã lưu", description: `Bảng chia thưởng kỳ ${viMonth(month)}.`, color: "success" });
    } catch (e) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      addToast({ title: "Chưa lưu được", description: message ?? "Vui lòng thử lại.", color: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const table: Array<Array<string | number>> = [
      [`Thưởng dịch vụ lớn kỳ ${month}`, `${viDate(period.from)} - ${viDate(period.to)}`],
      ["Hoa hồng tư vấn", adviceTotal],
      ["Quỹ kỹ thuật", techFund],
      ["Xe rửa tăng ca", choices.overtimeCars],
      ["Tổng", total],
      [],
      ["Nhân viên", "Số DV tư vấn", "Hoa hồng tư vấn", "Hệ số", "Thưởng kỹ thuật", "Tổng cộng", "Nhận xét"],
      ...shares.map((s) => [s.member.name, s.cars, s.advice, s.member.coefficient, s.tech, s.total, s.member.note]),
      [],
      ["Ngày", "Hoá đơn", "Biển số", "Xe", "Khách hàng", "Dịch vụ", "Giá bán", "Thanh toán", "TVV", "HH tư vấn (mỗi người)", "HH kỹ thuật"],
      ...included.map(({ car, manual, services, result }) => [
        car ? viDate(car.date) : "", car?.orderCode ?? "Nhập tay", car?.licensePlate ?? manual?.licensePlate ?? "",
        car?.vehicleName ?? "", car ? car.customerName ?? "Khách lẻ" : "", services, result.price,
        car ? (isPaid(car) ? "Đã thanh toán" : "Chưa thanh toán") : "",
        result.advisers.map(memberName).join(", ") || "Công ty", result.advisers.length ? result.advice : 0, result.tech,
      ]),
    ];
    const url = URL.createObjectURL(new Blob([toCsv(table)], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `thuong-dich-vu-lon-${month}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <SidebarInset className="relative w-full min-w-0">
      <HeaderBreadcrumb title="Thưởng dịch vụ lớn" />

      <div className="space-y-5 p-4 lg:p-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="bonus-month">Kỳ thưởng</Label>
            <Input id="bonus-month" type="month" value={month} className="w-44"
              disabled={saving} onChange={(e) => changeMonth(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bonus-min">Tổng dịch vụ mỗi xe từ (đ)</Label>
            <Input id="bonus-min" disabled={!loaded || saving} inputMode="numeric" className="w-44" value={number(choices.minPrice)}
              onChange={(e) => updateChoices({ minPrice: digits(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bonus-overtime">Số xe rửa tăng ca</Label>
            <Input id="bonus-overtime" disabled={!loaded || saving} inputMode="numeric" className="w-36" value={choices.overtimeCars}
              onChange={(e) => updateChoices({ overtimeCars: digits(e.target.value) })} />
          </div>
          <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={!ready || !rows.length}>
            <Download className="mr-1 h-4 w-4" /> Xuất Excel (CSV)
          </Button>
          <Button onClick={save} disabled={!ready || saving || (!dirty && !!loaded?.record.data && !invoicesChanged)}>
            {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />} Lưu
          </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Từ {viDate(period.from)} đến hết {viDate(period.to)}.{" "}
          {!loaded ? "" : dirty ? (
            <span className="font-medium text-amber-700">Có thay đổi chưa lưu.</span>
          ) : loaded.record.savedAt ? (
            `Đã lưu lúc ${new Date(loaded.record.savedAt).toLocaleString("vi-VN")}.`
          ) : "Kỳ này chưa lưu."}
        </p>
        {invoicesChanged && savedResult && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            Hoá đơn trong kỳ đã thay đổi sau lần lưu gần nhất: lúc lưu tổng thưởng là {money(savedResult.total)}, hiện tại là{" "}
            {money(total)}. Bấm Lưu nếu muốn ghi nhận số mới.
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Xe dịch vụ lớn", value: String(included.length), note: `Doanh thu ${money(revenue)}${unpaid ? `, ${unpaid} xe chưa thanh toán` : ""}` },
            { label: "Hoa hồng tư vấn", value: money(adviceTotal), note: "Trả cho người tư vấn từng xe" },
            { label: "Quỹ kỹ thuật", value: money(techFund), note: choices.overtimeCars ? `Gồm ${money(choices.overtimeCars * OVERTIME_CAR_BONUS)} tăng ca` : "Chia theo hệ số" },
            { label: "Tổng thưởng", value: money(total), note: "" },
          ].map((stat) => (
            <Card key={stat.label} className="py-0">
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-semibold">{loading ? "…" : stat.value}</p>
                <p className="min-h-4 text-xs text-muted-foreground">{stat.note}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Chia thưởng ({members.length} người)</CardTitle>
            <p className="text-sm text-muted-foreground">
              Thưởng kỹ thuật = quỹ kỹ thuật × hệ số / tổng hệ số. Hệ số 0 là chỉ hưởng hoa hồng tư vấn.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <fieldset disabled={!ready || saving} className="min-w-0 space-y-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nhân viên</TableHead>
                  <TableHead className="text-right">Số DV</TableHead>
                  <TableHead className="text-right">Hoa hồng tư vấn</TableHead>
                  <TableHead>Hệ số</TableHead>
                  <TableHead className="text-right">Thưởng kỹ thuật</TableHead>
                  <TableHead className="text-right">Tổng cộng</TableHead>
                  <TableHead>Xếp loại, nhận xét</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shares.map(({ member, cars: advised, advice, tech, total: sum }) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <Input aria-label="Tên nhân viên" className="w-36" placeholder="Tên" value={member.name}
                        onChange={(e) => editMember(member.id, { name: e.target.value })} />
                    </TableCell>
                    <TableCell className="text-right">{advised}</TableCell>
                    <TableCell className="text-right">{money(advice)}</TableCell>
                    <TableCell>
                      <Input aria-label={`Hệ số của ${member.name}`} type="number" min={0} step={0.1} className="w-20"
                        value={member.coefficient}
                        onChange={(e) => editMember(member.id, { coefficient: Math.max(0, Number(e.target.value) || 0) })} />
                    </TableCell>
                    <TableCell className="text-right">{money(tech)}</TableCell>
                    <TableCell className="text-right font-semibold">{money(sum)}</TableCell>
                    <TableCell>
                      <Input aria-label={`Nhận xét ${member.name}`} className="w-44" value={member.note}
                        onChange={(e) => editMember(member.id, { note: e.target.value })} />
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" aria-label={`Bỏ ${member.name} khỏi kỳ này`}
                        onClick={() => updateMembers(members.filter((m) => m.id !== member.id))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Button variant="outline" size="sm"
              onClick={() => updateMembers([...members, { id: `m-${Date.now()}`, name: "", coefficient: DEFAULT_COEFFICIENT, note: "" }])}>
              <Plus className="mr-1 h-4 w-4" /> Thêm người
            </Button>
            </fieldset>
            {techFund > 0 && !techSplit && (
              <p className="text-sm font-medium text-amber-700">Quỹ kỹ thuật {money(techFund)} chưa chia vì tổng hệ số bằng 0.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Danh sách xe dịch vụ lớn</CardTitle>
            <p className="text-sm text-muted-foreground">
              Bỏ tick xe không tính thưởng. Hoa hồng nhập được theo % (ví dụ 10%) hoặc số tiền; để trống thì tư vấn tính theo
              bậc giá bán (trên 700.000đ: 80.000đ, trên 1.500.000đ: 150.000đ, trên 3.000.000đ: 200.000đ) và kỹ thuật tính {DEFAULT_TECH_RATE}.
              Hai người tư vấn thì chia đôi mức theo bậc; mức nhập tay là cho mỗi người.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : failed ? (
              <div className="space-y-3 py-10 text-center text-sm">
                <p>Không tải được danh sách xe.</p>
                <Button variant="outline" size="sm" onClick={() => { if (carsFailed) load(); if (periodFailed) loadPeriod(); }}>Thử lại</Button>
              </div>
            ) : !rows.length ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Kỳ này chưa có xe dịch vụ lớn nào.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10" />
                    <TableHead>Xe</TableHead>
                    <TableHead>Dịch vụ</TableHead>
                    <TableHead>Giá bán</TableHead>
                    <TableHead>Người tư vấn</TableHead>
                    <TableHead>HH tư vấn</TableHead>
                    <TableHead>HH kỹ thuật</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ car, manual, code, services, base, edit, active, result }) => {
                    const label = car?.licensePlate ?? manual?.licensePlate ?? "xe nhập tay";
                    const staff = car ? invoiceStaff(car) : "";
                    const editManual = (patch: Partial<BonusManualCar>) =>
                      updateChoices({ manual: choices.manual.map((m) => (m.code === code ? { ...m, ...patch } : m)) });
                    return (
                      <TableRow key={code} className={active ? "" : "opacity-50"}>
                        <TableCell className="align-top">
                          {manual ? (
                            <Button variant="ghost" size="icon" aria-label={`Xoá ${label}`} onClick={() => removeManual(code)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Checkbox aria-label={`Tính thưởng ${label}`} checked={active}
                              onCheckedChange={() =>
                                updateChoices({
                                  excluded: active ? [...choices.excluded, code] : choices.excluded.filter((x) => x !== code),
                                })} />
                          )}
                        </TableCell>
                        <TableCell className="align-top">
                          {manual ? (
                            <Input aria-label="Biển số xe nhập tay" className="w-32" placeholder="Biển số" value={manual.licensePlate}
                              onChange={(e) => editManual({ licensePlate: e.target.value })} />
                          ) : car && (
                            <>
                              <span className="font-medium">{car.licensePlate ?? "—"}</span>
                              <div className="text-xs text-muted-foreground">{car.vehicleName}</div>
                              <div className="text-xs">
                                {viDate(car.date)}, <Link href={`/order/${car.orderId}`} target="_blank" className="text-primary underline">{car.orderCode}</Link>
                              </div>
                              <div className="text-xs text-muted-foreground">{car.customerName ?? "Khách lẻ"}</div>
                              {!isPaid(car) && <Badge variant="outline" className="border-amber-300 text-amber-700">Chưa thanh toán</Badge>}
                            </>
                          )}
                        </TableCell>
                        <TableCell className="min-w-52 whitespace-normal align-top">
                          {manual ? (
                            <Input aria-label="Dịch vụ xe nhập tay" placeholder="Dịch vụ" value={manual.serviceNames}
                              onChange={(e) => editManual({ serviceNames: e.target.value })} />
                          ) : services.split(" + ").map((name, i) => <div key={i}>{name}</div>)}
                        </TableCell>
                        <TableCell className="align-top">
                          <Input aria-label={`Giá bán ${label}`} inputMode="numeric" className="w-32 text-right" disabled={!active}
                            placeholder={number(base)} value={edit.price === undefined ? "" : number(edit.price)}
                            onChange={(e) => editRow(code, { price: /\d/.test(e.target.value) ? digits(e.target.value) : undefined })} />
                        </TableCell>
                        <TableCell className="space-y-1 align-top">
                          {[0, 1].slice(0, result.advisers.length ? 2 : 1).map((slot) => (
                            <select key={slot} className={`${selectClass} block`} disabled={!active}
                              aria-label={`Người tư vấn ${slot + 1} ${label}`} value={result.advisers[slot] ?? ""}
                              onChange={(e) => {
                                const next = [...result.advisers];
                                next[slot] = e.target.value;
                                editRow(code, { advisers: next.filter(Boolean) });
                              }}>
                              <option value="">{slot ? "+ người thứ 2" : "Công ty"}</option>
                              {members.filter((m) => m.id !== result.advisers[1 - slot]).map((m) => (
                                <option key={m.id} value={m.id}>{m.name || "(chưa đặt tên)"}</option>
                              ))}
                            </select>
                          ))}
                          {staff && <div className="text-xs text-muted-foreground">Trên HĐ: {staff}</div>}
                        </TableCell>
                        <TableCell className="align-top">
                          <Input aria-label={`Hoa hồng tư vấn ${label}`} className="w-28 text-right"
                            disabled={!active || !result.advisers.length}
                            aria-invalid={!!edit.adviceRate?.trim() && parseRate(edit.adviceRate, result.price) === null}
                            placeholder={result.advisers.length ? number(Math.round(adviceTier(result.price) / result.advisers.length)) : "—"}
                            value={edit.adviceRate ?? ""} onChange={(e) => editRow(code, { adviceRate: e.target.value })} />
                          {result.advisers.length > 0 && (
                            <div className="mt-1 text-right text-xs text-muted-foreground">
                              {money(result.advice)}{result.advisers.length > 1 && "/người"}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top">
                          <Input aria-label={`Hoa hồng kỹ thuật ${label}`} className="w-28 text-right" disabled={!active}
                            aria-invalid={!!edit.techRate?.trim() && parseRate(edit.techRate, result.price) === null}
                            placeholder={DEFAULT_TECH_RATE} value={edit.techRate ?? ""}
                            onChange={(e) => editRow(code, { techRate: e.target.value })} />
                          <div className="mt-1 text-right text-xs text-muted-foreground">{money(result.tech)}</div>
                          {active && isFilm(services) && !edit.techRate?.trim() && (
                            <div className="w-28 whitespace-normal text-xs text-amber-700">Dán phim/PPF: kiểm tra lại mức này</div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            {!loading && !failed && (
              <Button variant="outline" size="sm"
                onClick={() =>
                  updateChoices({ manual: [...choices.manual, { code: `manual-${Date.now()}`, licensePlate: "", serviceNames: "" }] })}>
                <Plus className="mr-1 h-4 w-4" /> Thêm xe chưa có trên hệ thống
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </SidebarInset>
  );
}
