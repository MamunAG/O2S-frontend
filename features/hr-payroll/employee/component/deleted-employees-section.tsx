"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines, formatAuditDateTime } from "@/components/app-audit-columns"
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
import {
  EmployeeLoginUserCell,
  employeeCompanyLabel,
  employeeDepartmentLabel,
  employeeDesignationLabel,
  employeeLoginUserLabel,
} from "./active-employees-section"
import { EmployeeFilters, type EmployeeOptionLoader } from "./employee-filters"

export type DeletedEmployeeActionMode = "restore" | "permanent"

type DeletedEmployeesSectionProps = {
  data: EmployeeRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: EmployeeFilterValues
  access: EmployeeAccessRules
  loadDesignationOptions: EmployeeOptionLoader
  loadDepartmentOptions: EmployeeOptionLoader
  onFilterChange: (nextValues: EmployeeFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (employee: EmployeeRecord, mode: DeletedEmployeeActionMode) => void
}

function getDeletedByLabel(employee: EmployeeRecord) {
  const user = employee.deleted_by_user?.name?.trim() || employee.deleted_by_id?.trim() || ""
  return user ? `Deleted by ${user}` : "Deleted item"
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Trash2 className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
    </div>
  )
}

function RowActions({
  employee,
  onOpenAction,
}: {
  employee: EmployeeRecord
  onOpenAction: (employee: EmployeeRecord, mode: DeletedEmployeeActionMode) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted item actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onOpenAction(employee, "restore")}>Restore employee</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(employee, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedEmployeesSection({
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
  onOpenAction,
}: DeletedEmployeesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  // The API asks for Delete on Employee Setup for both restore and permanent delete (SoftDeleteRoutes).
  const canAct = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted employees found"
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
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.employeeName}>
            {row.original.employeeName}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.employeeCode}</p>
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
      id: "loginUser",
      header: "Login User",
      cell: ({ row }) => <EmployeeLoginUserCell employee={row.original} />,
    },
    {
      id: "status",
      header: "Status",
      cell: () => <Badge variant="destructive" className="rounded-full px-2 py-0">Deleted</Badge>,
    },
    ...appAuditColumns<EmployeeRecord>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deleted_at)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{getDeletedByLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) =>
        canAct ? (
          <div className="pr-4 text-right">
            <RowActions employee={row.original} onOpenAction={onOpenAction} />
          </div>
        ) : (
          <div className="pr-4 text-right text-xs text-slate-400 dark:text-slate-500">No actions</div>
        ),
    },
  ], [canAct, onOpenAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No deleted employees found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : "Soft deleted employees will appear here when users remove them."
      }
    />
  )

  return (
    <AppDataSection
      title="Deleted employees"
      collapsible
      defaultCollapsed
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
      mobileSkeletonClassName="h-28 rounded-2xl"
      columnClassNames={{
        employee: "h-8 py-1",
        assignment: "h-8 py-1",
        department: "h-8 py-1",
        loginUser: "h-8 w-[180px] py-1",
        status: "h-8 py-1",
        deleted: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 py-1",
      }}
      headerBadges={
        <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
          {meta?.total ?? data.length} deleted
        </Badge>
      }
      filters={
        <EmployeeFilters
          idPrefix="deletedEmployee"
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
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{employee.employeeName}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{employee.employeeCode}</p>
            </div>
            {canAct ? <RowActions employee={employee} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{employeeDepartmentLabel(employee)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Login User: {employeeLoginUserLabel(employee)}</p>
            <AppAuditLines record={employee} />
            <p>Deleted At: {formatAuditDateTime(employee.deleted_at)}</p>
            <p>{getDeletedByLabel(employee)}</p>
          </div>
        </article>
      )}
    />
  )
}
