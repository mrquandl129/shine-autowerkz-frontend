"use client";

import React, { useState, useEffect, useCallback } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Employee } from "@/types/Employee";
import { addToast } from "@heroui/react";
import { AlertCircle, ExternalLink } from "lucide-react";
import {
  EMPLOYEE_SHEET_URL,
  EMPLOYMENT_TYPE_OPTIONS,
  POSITION_OPTIONS,
  WORK_STATUS_OPTIONS,
} from "../constants";

interface EmployeeDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee | null;
  onSave: (employee: Omit<Employee, "id"> & { id?: number }) => void;
}

type FieldErrors = Partial<
  Record<
    "name" | "phone" | "email" | "bankAccount" | "identityNumber" | "dateOfBirth" | "joinDate" | "resignDate" | "profileUrl",
    string
  >
>;

const FieldWithError = ({ children, error }: { children: React.ReactNode; error?: string }) => (
  <div>
    {children}
    {error && (
      <div className="flex items-start gap-1 mt-1 text-xs text-red-600">
        <AlertCircle className="h-3 w-3 flex-shrink-0 mt-0.5" />
        <span className="break-words">{error}</span>
      </div>
    )}
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-3">
    <h3 className="text-sm font-semibold border-b pb-1">{title}</h3>
    {children}
  </div>
);

const Field = ({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1 min-w-0">
    <Label className="text-xs font-medium">
      {label} {required && <span className="text-red-500">*</span>}
    </Label>
    <FieldWithError error={error}>{children}</FieldWithError>
  </div>
);

const errorClass = (error?: string) => (error ? "border-red-500 focus-visible:ring-red-500" : "");
const today = () => new Date().toISOString().substring(0, 10);

export const EmployeeDialog = React.memo(function EmployeeDialog({
  isOpen,
  onOpenChange,
  employee,
  onSave,
}: EmployeeDialogProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [identityNumber, setIdentityNumber] = useState("");
  const [position, setPosition] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [joinDate, setJoinDate] = useState("");
  const [workStatus, setWorkStatus] = useState("Working");
  const [resignDate, setResignDate] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    setName(employee?.name ?? "");
    setPhone(employee?.phone ?? "");
    setEmail(employee?.email ?? "");
    setBankName(employee?.bankName ?? "");
    setBankAccount(employee?.bankAccount ?? "");
    setDateOfBirth(employee?.dateOfBirth?.substring(0, 10) ?? "");
    setIdentityNumber(employee?.identityNumber ?? "");
    setPosition(employee?.position ?? "");
    // Nhân viên mới mặc định là thử việc
    setEmploymentType(employee ? employee.employmentType ?? "" : "PROBATION");
    setJoinDate(employee?.joinDate?.substring(0, 10) ?? (employee ? "" : today()));
    setWorkStatus(employee?.workStatus || "Working");
    setResignDate(employee?.resignDate?.substring(0, 10) ?? "");
    setProfileUrl(employee?.profileUrl ?? "");
    setNote(employee?.note ?? "");
    setErrors({});
  }, [employee, isOpen]);

  const handleWorkStatusChange = (value: string) => {
    setWorkStatus(value);
    if (value === "Resigned" && !resignDate) setResignDate(today());
  };

  const validate = useCallback((): FieldErrors => {
    const e: FieldErrors = {};
    const now = new Date();

    if (!name.trim()) e.name = "Tên nhân viên là bắt buộc";
    else if (name.length > 100) e.name = "Tên nhân viên không được vượt quá 100 ký tự";

    if (!phone.trim()) e.phone = "Số điện thoại là bắt buộc";
    else if (!/^0\d{9}$/.test(phone)) e.phone = "Số điện thoại phải có đúng 10 số và bắt đầu bằng số 0";

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Email không hợp lệ";

    if (bankAccount.trim() && !/^\d{6,20}$/.test(bankAccount.trim()))
      e.bankAccount = "Số tài khoản ngân hàng không hợp lệ (6-20 chữ số)";

    if (identityNumber.trim() && !/^\d{12}$/.test(identityNumber.trim()))
      e.identityNumber = "Số căn cước công dân phải gồm đúng 12 chữ số";

    if (dateOfBirth) {
      const dob = new Date(dateOfBirth);
      const adult = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate());
      if (dob > now) e.dateOfBirth = "Ngày sinh không được lớn hơn ngày hiện tại";
      else if (dob > adult) e.dateOfBirth = "Nhân viên phải đủ 18 tuổi trở lên";
    }

    if (joinDate) {
      const jd = new Date(joinDate);
      if (jd > now) e.joinDate = "Ngày vào làm không được lớn hơn ngày hiện tại";
      else if (dateOfBirth && jd < new Date(dateOfBirth)) e.joinDate = "Ngày vào làm không được nhỏ hơn ngày sinh";
    }

    if (workStatus === "Resigned" && resignDate && joinDate && new Date(resignDate) < new Date(joinDate))
      e.resignDate = "Ngày nghỉ việc không được trước ngày vào làm";

    if (profileUrl.trim() && !/^https?:\/\//i.test(profileUrl.trim()))
      e.profileUrl = "Link phải bắt đầu bằng http:// hoặc https://";

    return e;
  }, [name, phone, email, bankAccount, identityNumber, dateOfBirth, joinDate, workStatus, resignDate, profileUrl]);

  const handleSubmit = useCallback(() => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      addToast({ title: "Lỗi", description: "Vui lòng kiểm tra lại thông tin đã nhập.", color: "danger" });
      return;
    }

    onSave({
      ...(employee?.id && { id: employee.id }),
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      bankName: bankName.trim(),
      bankAccount: bankAccount.trim(),
      dateOfBirth,
      identityNumber: identityNumber.trim(),
      position,
      employmentType,
      joinDate,
      workStatus,
      resignDate: workStatus === "Resigned" ? resignDate : "",
      profileUrl: profileUrl.trim(),
      note,
    });
  }, [validate, employee?.id, name, phone, email, bankName, bankAccount, dateOfBirth, identityNumber, position, employmentType, joinDate, workStatus, resignDate, profileUrl, note, onSave]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[820px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {employee ? "Chỉnh sửa nhân viên" : "Thêm nhân viên"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Các trường có dấu <span className="text-red-500">*</span> là bắt buộc.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 py-2">
          <Section title="Thông tin cá nhân">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Field label="Họ và tên" required error={errors.name}>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" className={`h-8 text-sm ${errorClass(errors.name)}`} />
              </Field>
              <Field label="Số điện thoại" required error={errors.phone}>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0912345678" type="tel" maxLength={10} className={`h-8 text-sm ${errorClass(errors.phone)}`} />
              </Field>
              <Field label="Email" error={errors.email}>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@gmail.com" type="email" className={`h-8 text-sm ${errorClass(errors.email)}`} />
              </Field>
              <Field label="Ngày sinh" error={errors.dateOfBirth}>
                <Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={`h-8 text-sm ${errorClass(errors.dateOfBirth)}`} />
              </Field>
              <Field label="Số CCCD" error={errors.identityNumber}>
                <Input value={identityNumber} onChange={(e) => setIdentityNumber(e.target.value)} placeholder="12 chữ số" className={`h-8 text-sm ${errorClass(errors.identityNumber)}`} />
              </Field>
            </div>
          </Section>

          <Section title="Công việc">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Field label="Chức vụ">
                <Select value={position} onValueChange={setPosition}>
                  <SelectTrigger className="h-8 text-sm w-full">
                    <SelectValue placeholder="Chọn chức vụ" />
                  </SelectTrigger>
                  <SelectContent>
                    {POSITION_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Loại hình">
                <Select value={employmentType} onValueChange={setEmploymentType}>
                  <SelectTrigger className="h-8 text-sm w-full">
                    <SelectValue placeholder="Chọn loại hình" />
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT_TYPE_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Trạng thái">
                <Select value={workStatus} onValueChange={handleWorkStatusChange}>
                  <SelectTrigger className="h-8 text-sm w-full">
                    <SelectValue placeholder="Chọn trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    {WORK_STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Ngày vào làm" error={errors.joinDate}>
                <Input type="date" value={joinDate} onChange={(e) => setJoinDate(e.target.value)} className={`h-8 text-sm ${errorClass(errors.joinDate)}`} />
              </Field>
              {workStatus === "Resigned" && (
                <Field label="Ngày nghỉ việc" error={errors.resignDate}>
                  <Input type="date" value={resignDate} onChange={(e) => setResignDate(e.target.value)} className={`h-8 text-sm ${errorClass(errors.resignDate)}`} />
                </Field>
              )}
            </div>
          </Section>

          <Section title="Ngân hàng">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Tên ngân hàng">
                <Input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Vietcombank, Techcombank..." className="h-8 text-sm" />
              </Field>
              <Field label="Số tài khoản" error={errors.bankAccount}>
                <Input value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} placeholder="6-20 chữ số" className={`h-8 text-sm ${errorClass(errors.bankAccount)}`} />
              </Field>
            </div>
          </Section>

          <Section title="Hồ sơ">
            <Field label="Link hồ sơ trên Google Drive" error={errors.profileUrl}>
              <div className="flex gap-2">
                <Input
                  value={profileUrl}
                  onChange={(e) => setProfileUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className={`h-8 text-sm ${errorClass(errors.profileUrl)}`}
                />
                {/^https?:\/\//i.test(profileUrl.trim()) && (
                  <Button variant="outline" size="sm" className="h-8" asChild>
                    <a href={profileUrl.trim()} target="_blank" rel="noopener noreferrer" title="Mở link">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                )}
              </div>
            </Field>
            {EMPLOYEE_SHEET_URL && (
              <p className="text-xs text-muted-foreground">
                Ảnh CCCD, BHXH và thông tin đầy đủ lưu trên{" "}
                <a href={EMPLOYEE_SHEET_URL} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                  Google Sheet hồ sơ nhân viên
                </a>
                .
              </p>
            )}
            <Field label="Ghi chú">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú về nhân viên (tùy chọn)" className="text-sm resize-none" rows={2} />
            </Field>
          </Section>
        </div>

        <DialogFooter className="pt-3 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="mr-2 h-8 text-sm">
            Hủy
          </Button>
          <Button type="submit" onClick={handleSubmit} className="h-8 text-sm">
            {employee ? "Cập nhật" : "Tạo mới"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});
