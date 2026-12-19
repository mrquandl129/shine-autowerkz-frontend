"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExternalLink, PlusIcon, Search } from "lucide-react";
import { EMPLOYEE_SHEET_URL, EMPLOYMENT_TYPE_OPTIONS, POSITION_OPTIONS } from "../constants";

export const ALL = "ALL";

interface EmployeeManagementHeaderProps {
  searchTerm: string;
  onSearch: (searchTerm: string) => void;
  position: string;
  onPositionChange: (value: string) => void;
  employmentType: string;
  onEmploymentTypeChange: (value: string) => void;
  onAddEmployee: () => void;
}

export function EmployeeManagementHeader({
  searchTerm,
  onSearch,
  position,
  onPositionChange,
  employmentType,
  onEmploymentTypeChange,
  onAddEmployee,
}: EmployeeManagementHeaderProps) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={searchTerm}
            placeholder="Tìm theo tên, SĐT, email..."
            className="pl-8"
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>

        <Select value={position} onValueChange={onPositionChange}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Chức vụ" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả chức vụ</SelectItem>
            {POSITION_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={employmentType} onValueChange={onEmploymentTypeChange}>
          <SelectTrigger className="w-full sm:w-[170px]">
            <SelectValue placeholder="Loại hình" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả loại hình</SelectItem>
            {EMPLOYMENT_TYPE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex gap-2">
        {EMPLOYEE_SHEET_URL && (
          <Button variant="outline" asChild>
            <a href={EMPLOYEE_SHEET_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Hồ sơ trên Google Sheet
            </a>
          </Button>
        )}
        <Button onClick={onAddEmployee}>
          <PlusIcon className="mr-2 h-4 w-4" />
          Thêm nhân viên mới
        </Button>
      </div>
    </div>
  );
}
