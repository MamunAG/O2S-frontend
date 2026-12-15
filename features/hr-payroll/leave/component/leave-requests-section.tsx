"use client"

import { useMemo } from "react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import type { AppDataFilterField } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"
import { Badge } from "@/components/ui/badge"

import type { LeaveRequestRecord } from "../../operations/operations.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { HrOption } from "../../shared/hr.types"
import {
  EMPTY_LEAVE_FILTERS,
  LEAVE_STATUSES,
  day,
  employeeOf,
  quantity,
  statusLabel,
  statusVariant,
  type LeaveFilters,
  type LeaveView,
} from "../leave.types"

/** The list of a view (My applications, Approval inbox, Administration): the page's main table (R15). */
export function LeaveRequestsSection({
  view,
  data,
  loading,
  page,
  totalPages,
  limit,
  filters,
  employeeFilter,
  leaveTypes,
  loadEmployees,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onView,
  onDecide,
  onResubmit,
  onCancel,
}: {
  view: LeaveView
  data: LeaveRequestRecord[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  filters: LeaveFilters
  employeeFilter: AppComboboxOption | null
  leaveTypes: HrOption[]
  loadEmployees: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  /** A changed filter; `employee` only when the employee combobox changed. */
  onFilterChange: (next: LeaveFilters, employee?: AppComboboxOption | null) => void
  onPageChange: (page: number) => void
  onLimitChange: (size: number) => void
  onView: (record: LeaveRequestRecord) => void
  onDecide: (record: LeaveRequestRecord) => void
  onResubmit: (record: LeaveRequestRecord) => void
  onCancel: (record: LeaveRequestRecord) => void
}) {
  const columns = useMemo<HrDisplayColumn<LeaveRequestRecord>[]>(
    () => [
      {
        id: "application",
        header: "Application #",
        render: (item) => (
          <button type="button" className="text-xs font-medium underline-offset-4 hover:underline" onClick={() => onView(item)}>
            {item.applicationNumber ?? "Leave application"}
          </button>
        ),
      },
      ...(view === "applications"
        ? []
        : [{ id: "employee", header: "Employee", render: (item: LeaveRequestRecord) => <span className="text-xs">{employeeOf(item)}</span> }]),
      { id: "type", header: "Leave type", render: (item) => <span className="text-xs">{item.leaveTypeName ?? "-"}</span> },
      {
        id: "period",
        header: "Dates",
        render: (item) => (
          <div className="text-xs">
            <p>
              {day(item.startDate)} – {day(item.endDate)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {quantity(item.days)} day(s) · {statusLabel(item.durationType ?? "FULL_DAY").toLowerCase()}
            </p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        render: (item) => (
          <div className="text-xs">
            <Badge variant={statusVariant(item.status)} className="rounded-full text-[11px]">
              {statusLabel(item.status)}
            </Badge>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Level {item.approvalLevel}/{item.requiredApprovalLevels}
            </p>
          </div>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        render: (item) => (
          <HrRowActions
            actions={[
              { label: "View details", onSelect: () => onView(item) },
              view === "approvals" && item.status === "PENDING" && { label: "Approve, reject or return", onSelect: () => onDecide(item) },
              view === "applications" && item.status === "RETURNED" && { label: "Resubmit", onSelect: () => onResubmit(item) },
              view === "applications" &&
                ["PENDING", "APPROVED"].includes(item.status) && {
                  label: item.status === "APPROVED" ? "Request cancellation" : "Cancel request",
                  onSelect: () => onCancel(item),
                  destructive: true,
                  separated: true,
                },
            ]}
          />
        ),
      },
    ],
    [onCancel, onDecide, onResubmit, onView, view],
  )

  const set = (patch: Partial<LeaveFilters>) => onFilterChange({ ...filters, ...patch })
  const filterFields: AppDataFilterField[] = [
    ...(view === "administration"
      ? [
          {
            id: "leave-employee",
            label: "Employee",
            kind: "custom" as const,
            control: (
              <AppCombobox
                value={employeeFilter}
                onValueChange={(employee) => onFilterChange({ ...filters, employeeId: employee?.value ?? "" }, employee)}
                loadItems={loadEmployees}
                placeholder="All employees"
                showClear
                inputClassName="h-7 text-xs"
              />
            ),
          },
        ]
      : []),
    {
      id: "leave-type",
      label: "Leave type",
      kind: "select",
      value: filters.leaveTypeId || "ALL",
      options: [{ value: "ALL", label: "All leave types" }, ...leaveTypes],
      onValueChange: (value) => set({ leaveTypeId: value === "ALL" ? "" : value }),
    },
    // The inbox lists pending requests only.
    ...(view === "approvals"
      ? []
      : [
          {
            id: "leave-status",
            label: "Status",
            kind: "select" as const,
            value: filters.status || "ALL",
            options: [{ value: "ALL", label: "All statuses" }, ...LEAVE_STATUSES.map((value) => ({ value, label: statusLabel(value) }))],
            onValueChange: (value: string) => set({ status: value === "ALL" ? "" : value }),
          },
        ]),
    {
      id: "leave-from",
      label: "From",
      kind: "custom",
      control: <AppDatePicker value={filters.fromDate} max={filters.toDate || undefined} onValueChange={(value) => set({ fromDate: value })} className="h-7 w-full text-xs" />,
    },
    {
      id: "leave-to",
      label: "To",
      kind: "custom",
      control: <AppDatePicker value={filters.toDate} min={filters.fromDate || undefined} onValueChange={(value) => set({ toDate: value })} className="h-7 w-full text-xs" />,
    },
  ]

  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      search={filters.search}
      searchPlaceholder="Application no. or reason"
      onSearchChange={(search) => set({ search })}
      filterFields={filterFields}
      onReset={() => onFilterChange(EMPTY_LEAVE_FILTERS, null)}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage={
        view === "applications"
          ? "You have not submitted any leave applications."
          : view === "approvals"
            ? "You have no pending leave approvals."
            : "No leave applications match these filters."
      }
    />
  )
}
