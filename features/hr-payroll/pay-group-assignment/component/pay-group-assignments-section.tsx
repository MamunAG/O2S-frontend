"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { Badge } from "@/components/ui/badge"
import type { HrPaginationMeta } from "../../shared/hr.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import {
  DEFAULT_PAY_GROUP_FILTERS,
  PAY_GROUP_STATUS_OPTIONS,
  payGroupPeriod,
  type PayGroupAssignmentFilters,
  type PayGroupAssignmentRow,
} from "../pay-group-assignment.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const STATUS = {
  CURRENT: { label: "Current", variant: "secondary" },
  UPCOMING: { label: "Upcoming", variant: "default" },
  ENDED: { label: "Ended", variant: "outline" },
} as const

/** Every employee's pay groups by date. Once a payroll was made since one started, only its remarks change (the API answers 409). */
export function PayGroupAssignmentsSection({
  data,
  meta,
  loading,
  page,
  limit,
  filters,
  loadEmployees,
  loadPayGroups,
  loadDepartments,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onChangeGroup,
  onEdit,
  onDelete,
}: {
  data: PayGroupAssignmentRow[]
  meta: HrPaginationMeta | null
  loading: boolean
  page: number
  limit: number
  filters: PayGroupAssignmentFilters
  loadEmployees: Loader
  loadPayGroups: Loader
  loadDepartments: Loader
  onFilterChange: (filters: PayGroupAssignmentFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onChangeGroup: (row: PayGroupAssignmentRow) => void
  onEdit: (row: PayGroupAssignmentRow) => void
  onDelete: (row: PayGroupAssignmentRow) => void
}) {
  const columns: HrDisplayColumn<PayGroupAssignmentRow>[] = [
    {
      id: "employee",
      header: "Employee",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">{row.employeeName || row.employeeId}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{[row.employeeCode, row.companyName].filter(Boolean).join(" · ") || "-"}</p>
        </div>
      ),
    },
    {
      id: "job",
      header: "Department / Designation",
      render: (row) => (
        <div className="min-w-0 text-xs">
          <p className="truncate">{row.departmentName || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.designationName || "-"}</p>
        </div>
      ),
    },
    { id: "payGroup", header: "Pay group", render: (row) => <span className="text-xs font-medium">{row.payGroupName || "No pay group"}</span> },
    { id: "period", header: "Effective period", render: (row) => <span className="text-xs">{payGroupPeriod(row.effectiveFrom, row.effectiveTo)}</span> },
    {
      id: "status",
      header: "Status",
      render: (row) => {
        const status = STATUS[row.status ?? "CURRENT"]
        return (
          <Badge variant={status.variant} className="rounded-full text-[11px]">
            {status.label}
          </Badge>
        )
      },
    },
    { id: "remarks", header: "Remarks", render: (row) => <span className="text-xs break-words">{row.remarks || "-"}</span> },
    {
      id: "actions",
      header: "Actions",
      render: (row) => (
        <HrRowActions
          actions={[
            { label: "Change pay group", onSelect: () => onChangeGroup(row) },
            { label: "Edit", onSelect: () => onEdit(row) },
            { label: "Delete", onSelect: () => onDelete(row), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  const lookup = (id: string, label: string, placeholder: string, key: "employee" | "payGroup" | "department", load: Loader) => ({
    id: `pay-group-${id}`,
    label,
    kind: "custom" as const,
    control: (
      <AppCombobox
        value={filters[key]}
        onValueChange={(value) => onFilterChange({ ...filters, [key]: value })}
        loadItems={load}
        placeholder={placeholder}
        showClear
        inputClassName="h-7 text-xs"
      />
    ),
  })
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(row) => row.id}
      filterFields={[
        lookup("employee", "Employee", "All employees", "employee", loadEmployees),
        lookup("group", "Pay group", "All pay groups", "payGroup", loadPayGroups),
        lookup("department", "Department", "All departments", "department", loadDepartments),
        {
          id: "pay-group-status",
          label: "Status",
          kind: "select",
          value: filters.status,
          options: PAY_GROUP_STATUS_OPTIONS,
          onValueChange: (status: string) => onFilterChange({ ...filters, status }),
        },
      ]}
      onReset={() => onFilterChange(DEFAULT_PAY_GROUP_FILTERS)}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No pay group assignments match the filters."
    />
  )
}
