"use client"

import { useState, useMemo, useEffect } from "react"
import { Table } from "antd"
import type { ColumnsType } from "antd/es/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Employee } from "@/types/Employee"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ChevronLeft, ChevronRight, ExternalLink, Pencil, Search } from "lucide-react"
import {
  employmentTypeLabel,
  formatDateVN,
  maskTail,
  positionLabel,
  tenureLabel,
  workStatusClass,
  workStatusLabel,
} from "../constants"

interface EmployeeTableProps {
  employees: Employee[]
  onEditEmployee: (employee: Employee) => void
}

const initials = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")

export function EmployeeTable({ employees, onEditEmployee }: EmployeeTableProps) {
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)

  // Danh sách thay đổi (lọc/tìm kiếm) → quay về trang 1
  useEffect(() => {
    setCurrentPage(1)
  }, [employees])

  const totalPages = Math.max(1, Math.ceil(employees.length / itemsPerPage))
  const currentData = employees.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)

  const columns = useMemo<ColumnsType<Employee>>(
    () => [
      {
        title: "Nhân viên",
        key: "name",
        fixed: "left",
        width: 240,
        render: (_, e) => (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {initials(e.name)}
            </div>
            <div className="min-w-0">
              <div className="truncate font-medium">{e.name}</div>
              <div className="truncate text-xs text-muted-foreground">{e.email || e.phone}</div>
            </div>
          </div>
        ),
      },
      {
        title: "Chức vụ",
        key: "position",
        width: 170,
        render: (_, e) =>
          e.position ? <span>{positionLabel(e.position)}</span> : <span className="text-muted-foreground">Chưa phân loại</span>,
      },
      {
        title: "Loại hình",
        key: "employmentType",
        width: 120,
        render: (_, e) =>
          e.employmentType ? (
            <Badge variant="outline">{employmentTypeLabel(e.employmentType)}</Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      { title: "Điện thoại", dataIndex: "phone", key: "phone", width: 120 },
      {
        title: "Ngày vào làm",
        key: "joinDate",
        width: 140,
        render: (_, e) => (
          <div>
            <div>{formatDateVN(e.joinDate)}</div>
            {e.joinDate && (
              <div className="text-xs text-muted-foreground">
                {tenureLabel(e.joinDate, e.workStatus === "Resigned" ? e.resignDate : null)}
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Trạng thái",
        key: "workStatus",
        width: 140,
        render: (_, e) => (
          <div>
            <Badge variant="outline" className={workStatusClass(e.workStatus)}>
              {workStatusLabel(e.workStatus || "Working")}
            </Badge>
            {e.workStatus === "Resigned" && e.resignDate && (
              <div className="mt-0.5 text-xs text-muted-foreground">từ {formatDateVN(e.resignDate)}</div>
            )}
          </div>
        ),
      },
      {
        title: "Ngân hàng",
        key: "bank",
        width: 160,
        render: (_, e) =>
          e.bankName || e.bankAccount ? (
            <div>
              <div>{e.bankName || "—"}</div>
              <div className="font-mono text-xs text-muted-foreground">{maskTail(e.bankAccount)}</div>
            </div>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        title: "",
        key: "action",
        fixed: "right",
        width: 96,
        align: "center",
        render: (_, e) => (
          <div className="flex justify-center gap-1">
            {e.profileUrl && (
              <Button variant="ghost" size="icon" asChild title="Mở hồ sơ trên Drive">
                <a href={e.profileUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={() => onEditEmployee(e)} title="Chỉnh sửa">
              <Pencil className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [onEditEmployee],
  )

  return (
    <div className="space-y-3">
      <Table
        columns={columns}
        dataSource={currentData}
        rowKey="id"
        scroll={{ x: "max-content" }}
        rowClassName={(e) => (e.workStatus === "Resigned" ? "opacity-60" : "")}
        locale={{
          emptyText: (
            <div className="flex flex-col items-center gap-3 py-10">
              <Search className="h-10 w-10 text-gray-300" />
              <p className="text-gray-500">Không có nhân viên phù hợp</p>
            </div>
          ),
        }}
        pagination={false}
        size="middle"
        className="w-full rounded-lg border bg-white shadow-sm"
      />

      {employees.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 sm:flex-row">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>Hiển thị</span>
            <Select
              value={itemsPerPage.toString()}
              onValueChange={(v) => {
                setItemsPerPage(Number(v))
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-8 w-[72px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map((count) => (
                  <SelectItem key={count} value={count.toString()}>
                    {count}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span>/ {employees.length} nhân viên</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-gray-600">
              Trang {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
