"use client"

import { useMemo } from "react"
import { MoreHorizontal, UserRound } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import {
  EMPTY_FILTERS,
  type EmployeeAccessRules,
  type EmployeeFilterValues,
  type EmployeeRecord,
  type PaginationMeta,
} from "../employee.types"
import { EmployeeFilters, type EmployeeOptionLoader } from "./employee-filters"

type RowActionHandlers = {
  access: EmployeeAccessRules
  onEdit: (id: string) => void
  /** Transfer, promote, resign, rehire ... and the history. */
  onStatus: (employee: EmployeeRecord) => void
  onDelete: (employee: EmployeeRecord) => void
}

type ActiveEmployeesSectionProps = RowActionHandlers & {
  data: EmployeeRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: EmployeeFilterValues
  loadDesignationOptions: EmployeeOptionLoader
  loadDepartmentOptions: EmployeeOptionLoader
  onFilterChange: (nextValues: EmployeeFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

export function formatEmployeeDate(value?: string | null) {
  if (!value) return "Not set"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(parsed)
}

/** The employee's login user on one line: "Full Name (login)", or "Not linked". */
export function employeeLoginUserLabel(employee: EmployeeRecord) {
  if (!employee.userId) return "Not linked"
  const name = employee.userFullName || employee.userName
  return [name, employee.userName && name !== employee.userName ? `(${employee.userName})` : ""].filter(Boolean).join(" ") || "-"
}

/** The Login User column's cell: the user's name over their login (active and deleted tables). */
export function EmployeeLoginUserCell({ employee }: { employee: EmployeeRecord }) {
  if (!employee.userId) return <p className="text-[11px] text-slate-400 dark:text-slate-500">Not linked</p>
  return (
    <div>
      <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={employee.userEmail ?? undefined}>
        {employee.userFullName || employee.userName || "-"}
      </p>
      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{employee.userName || employee.userEmail || "-"}</p>
    </div>
  )
}

export function employeeCompanyLabel(employee: EmployeeRecord) {
  return employee.company?.displayName?.trim() || employee.company?.name?.trim() || "No company"
}

export function employeeDesignationLabel(employee: EmployeeRecord) {
  return employee.designation?.designationName?.trim() || "No designation"
}

export function employeeDepartmentLabel(employee: EmployeeRecord) {
  return employee.department?.departmentName?.trim() || "No department"
}

function getStatusLabel(employee: EmployeeRecord) {
  if (employee.deleted_at) return "Deleted"
  if (employee.isActive === false) return employee.separationDate ? "Left" : "Inactive"
  // a resignation is recorded and the last working day has not passed yet
  return employee.separationDate ? `Leaving ${formatEmployeeDate(employee.separationDate)}` : "Active"
}

function getStatusTone(employee: EmployeeRecord) {
  if (employee.deleted_at) return "destructive" as const
  return employee.isActive === false ? ("outline" as const) : ("secondary" as const)
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel: string
  /** Leave out for a state without a button. */
  onAction?: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <UserRound className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
      {onAction ? (
        <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

function RowActions({ employee, access, onEdit, onStatus, onDelete }: RowActionHandlers & { employee: EmployeeRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(employee.id)}>Edit employee</DropdownMenuItem> : null}
        <DropdownMenuItem onSelect={() => onStatus(employee)}>Status & history</DropdownMenuItem>
        {access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(employee)}>
            Delete employee
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveEmployeesSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadDesignationOptions,
  loadDepartmentOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onStatus,
  onDelete,
}: ActiveEmployeesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No employees found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<EmployeeRecord>[]>(() => [
    {
      id: "employee",
      header: "Employee",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {(row.original.employeeName?.trim() || "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.employeeName}>
                {row.original.employeeName}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.employeeCode}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "assignment",
      header: "Assignment",
      cell: ({ row }) => (
        <div>
          <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">{employeeCompanyLabel(row.original)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{employeeDesignationLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "department",
      header: "Department",
      cell: ({ row }) => (
        <p className="truncate text-xs text-slate-700 dark:text-slate-200">{employeeDepartmentLabel(row.original)}</p>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row }) => (
        <div>
          <p className="truncate text-xs text-slate-700 dark:text-slate-200">{row.original.phoneNo || "No phone"}</p>
          <p className="max-w-44 truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.email || "No email"}</p>
        </div>
      ),
    },
    {
      id: "loginUser",
      header: "Login User",
      cell: ({ row }) => <EmployeeLoginUserCell employee={row.original} />,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={getStatusTone(row.original)} className="rounded-full px-2 py-0">
          {getStatusLabel(row.original)}
        </Badge>
      ),
    },
    {
      id: "joining",
      header: "Joining",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatEmployeeDate(row.original.joiningDate)}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.original.gender || "No gender"}</p>
        </div>
      ),
    },
    ...appAuditColumns<EmployeeRecord>(),
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) => (
        <div className="pr-4 text-right">
          <RowActions employee={row.original} access={access} onEdit={onEdit} onStatus={onStatus} onDelete={onDelete} />
        </div>
      ),
    },
  ], [access, onDelete, onEdit, onStatus])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No employees found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first employee to get started."
            : "No employee records are available for the selected organization."
      }
      actionLabel="Reset"
      onAction={filtersActive ? clearFilters : undefined}
    />
  )

  return (
    // No title: the active section has no header bar (R15).
    <AppDataSection
      data={data}
      columns={columns}
      loading={loading}
      pageSummary={pageSummary}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      pageSizeOptions={[5, 10, 25, 50]}
      onPageChange={onPageChange}
      onPageSizeChange={(nextPageSize) => {
        onLimitChange(nextPageSize)
        onPageChange(1)
      }}
      getRowId={(employee) => employee.id}
      emptyState={emptyState}
      columnClassNames={{
        employee: "h-8 w-[260px] min-w-[260px] py-1",
        assignment: "h-8 py-1",
        department: "h-8 py-1",
        contact: "h-8 py-1",
        loginUser: "h-8 w-[180px] py-1",
        status: "h-8 py-1",
        joining: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 py-1",
      }}
      filters={
        <EmployeeFilters
          idPrefix="filterEmployee"
          filters={filters}
          loadDesignationOptions={loadDesignationOptions}
          loadDepartmentOptions={loadDepartmentOptions}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(employee) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
                {(employee.employeeName?.trim() || "?").charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{employee.employeeName}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{employee.employeeCode}</p>
              </div>
            </div>
            <RowActions employee={employee} access={access} onEdit={onEdit} onStatus={onStatus} onDelete={onDelete} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(employee)} className="rounded-full px-3 py-1">{getStatusLabel(employee)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{employeeDepartmentLabel(employee)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Company: {employeeCompanyLabel(employee)}</p>
            <p>Designation: {employeeDesignationLabel(employee)}</p>
            <p>Contact: {employee.phoneNo || employee.email || "-"}</p>
            <p>Login User: {employeeLoginUserLabel(employee)}</p>
            <p>Joining: {formatEmployeeDate(employee.joiningDate)}</p>
            <AppAuditLines record={employee} />
          </div>
        </article>
      )}
    />
  )
}
