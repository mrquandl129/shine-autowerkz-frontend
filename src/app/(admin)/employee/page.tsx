"use client"

import { useState, useMemo, useEffect, useCallback } from "react"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList } from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent } from "@/components/ui/card"
import { Users, UserCheck, CalendarOff, UserX } from "lucide-react"
import { EmployeeDialog } from "./components/dialog"
import { EmployeeTable } from "./components/table"
import { ALL, EmployeeManagementHeader } from "./components/header"
import { useEmployeeManager } from "@/services/useEmployeeManager"
import type { Employee } from "@/types/Employee"
import { addToast } from "@heroui/toast"
import { positionLabel } from "./constants"

type StatusTab = "active" | "resigned" | "all"

const isResigned = (e: Employee) => e.workStatus === "Resigned"

function StatCard({ icon: Icon, label, value, tone }: {
  icon: typeof Users
  label: string
  value: number
  tone: string
}) {
  return (
    <Card className="py-0">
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
  )
}

function ManageEmployees() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusTab, setStatusTab] = useState<StatusTab>("active")
  const [position, setPosition] = useState(ALL)
  const [employmentType, setEmploymentType] = useState(ALL)

  const { getAllEmployees, insertEmployee, updateEmployee } = useEmployeeManager()

  const loadEmployees = useCallback(async () => {
    try {
      // Lấy tất cả để tính thống kê; việc ẩn người đã nghỉ do tab trạng thái quyết định.
      setEmployees(await getAllEmployees())
    } catch (error) {
      console.error("Lỗi khi tải danh sách nhân viên:", error)
      addToast({ title: "Lỗi", description: "Không tải được danh sách nhân viên.", color: "danger" })
    }
  }, [getAllEmployees])

  useEffect(() => {
    loadEmployees()
  }, [loadEmployees])

  const handleAddEmployee = () => {
    setCurrentEmployee(null)
    setIsDialogOpen(true)
  }

  const handleEditEmployee = useCallback((employee: Employee) => {
    setCurrentEmployee(employee)
    setIsDialogOpen(true)
  }, [])

  const handleSaveEmployee = async (employeeData: Omit<Employee, "id"> & { id?: number }) => {
    try {
      if (employeeData.id) {
        await updateEmployee(employeeData.id, employeeData)
        addToast({ title: "Thành công", description: "Cập nhật nhân viên thành công.", color: "success" })
      } else {
        await insertEmployee(employeeData)
        addToast({ title: "Thành công", description: "Tạo mới nhân viên thành công.", color: "success" })
      }
      await loadEmployees()
      setIsDialogOpen(false)
    } catch (error: any) {
      console.error("Lỗi khi lưu nhân viên:", error)
      addToast({
        title: "Lỗi",
        description: error.message || "Có lỗi xảy ra khi lưu nhân viên",
        color: "danger",
      })
    }
  }

  const stats = useMemo(() => {
    const working = employees.filter((e) => e.workStatus === "Working" || !e.workStatus).length
    const onLeave = employees.filter((e) => e.workStatus === "OnLeave").length
    const resigned = employees.filter(isResigned).length
    return { working, onLeave, resigned, active: working + onLeave }
  }, [employees])

  const filteredEmployees = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return employees.filter((emp) => {
      if (statusTab === "active" && isResigned(emp)) return false
      if (statusTab === "resigned" && !isResigned(emp)) return false
      if (position !== ALL && emp.position !== position) return false
      if (employmentType !== ALL && emp.employmentType !== employmentType) return false
      if (!q) return true
      return (
        emp.name?.toLowerCase().includes(q) ||
        emp.phone?.includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        positionLabel(emp.position).toLowerCase().includes(q)
      )
    })
    // Back-end đã sắp: đang làm trước, ngày vào làm mới nhất trước.
  }, [employees, searchTerm, statusTab, position, employmentType])

  return (
    <SidebarInset className="relative w-full">
      <header className="sticky top-0 flex shrink-0 items-center gap-2 border-b bg-background p-4 z-10">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden md:block">
              <BreadcrumbLink href="#">Quản lý nhân viên</BreadcrumbLink>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </header>

      <div className="container mx-auto space-y-5 p-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={Users} label="Nhân sự hiện tại" value={stats.active} tone="bg-blue-50 text-blue-600" />
          <StatCard icon={UserCheck} label="Đang làm việc" value={stats.working} tone="bg-emerald-50 text-emerald-600" />
          <StatCard icon={CalendarOff} label="Nghỉ phép" value={stats.onLeave} tone="bg-amber-50 text-amber-600" />
          <StatCard icon={UserX} label="Đã nghỉ việc" value={stats.resigned} tone="bg-gray-100 text-gray-500" />
        </div>

        <Tabs value={statusTab} onValueChange={(v) => setStatusTab(v as StatusTab)}>
          <TabsList>
            <TabsTrigger value="active">Đang làm việc ({stats.active})</TabsTrigger>
            <TabsTrigger value="resigned">Đã nghỉ việc ({stats.resigned})</TabsTrigger>
            <TabsTrigger value="all">Tất cả ({employees.length})</TabsTrigger>
          </TabsList>
        </Tabs>

        <EmployeeManagementHeader
          searchTerm={searchTerm}
          onSearch={setSearchTerm}
          position={position}
          onPositionChange={setPosition}
          employmentType={employmentType}
          onEmploymentTypeChange={setEmploymentType}
          onAddEmployee={handleAddEmployee}
        />

        <EmployeeTable employees={filteredEmployees} onEditEmployee={handleEditEmployee} />

        <EmployeeDialog
          isOpen={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          employee={currentEmployee}
          onSave={handleSaveEmployee}
        />
      </div>
    </SidebarInset>
  )
}

export default ManageEmployees
