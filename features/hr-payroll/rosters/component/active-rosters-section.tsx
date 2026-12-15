"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import type { HrPaginationMeta } from "../../shared/hr.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import { rosterShift, WEEK_DAYS, type RosterFilters, type RosterRow } from "../roster.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

function day(value?: string | null) {
  return value ? value.slice(0, 10) : "-"
}

export function rosterColumns(): HrDisplayColumn<RosterRow>[] {
  return [
    {
      id: "employee",
      header: "Employee",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{row.employeeName ?? row.employeeId}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{row.employeeCode ?? ""}</p>
        </div>
      ),
    },
    {
      id: "shift",
      header: "Shift",
      render: (row) => {
        const shift = rosterShift(row)
        return (
          <div className="min-w-0 text-xs">
            <p className="truncate font-medium">{shift?.name ?? "-"}</p>
            {shift?.startTime ? (
              <p className="text-muted-foreground">
                {String(shift.startTime).slice(0, 5)} – {String(shift.endTime ?? "").slice(0, 5)}
              </p>
            ) : null}
          </div>
        )
      },
    },
    {
      id: "period",
      header: "Effective",
      render: (row) => (
        <span className="text-xs">
          {day(row.effectiveFrom)} → {row.effectiveTo ? day(row.effectiveTo) : "open"}
        </span>
      ),
    },
    {
      id: "weeklyOff",
      header: "Weekly off",
      render: (row) => (
        <span className="text-xs">{(row.weeklyOffDays ?? []).map((value) => WEEK_DAYS[value] ?? value).join(", ") || "-"}</span>
      ),
    },
  ]
}

export function ActiveRostersSection({
  data,
  meta,
  loading,
  page,
  limit,
  filters,
  employeeFilter,
  shiftFilter,
  loadEmployees,
  loadShifts,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
}: {
  data: RosterRow[]
  meta: HrPaginationMeta | null
  loading: boolean
  page: number
  limit: number
  filters: RosterFilters
  employeeFilter: AppComboboxOption | null
  shiftFilter: AppComboboxOption | null
  loadEmployees: Loader
  loadShifts: Loader
  onFilterChange: (filters: RosterFilters, picked?: { employee?: AppComboboxOption | null; shift?: AppComboboxOption | null }) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onEdit: (row: RosterRow) => void
  onDelete: (row: RosterRow) => void
}) {
  const columns: HrDisplayColumn<RosterRow>[] = [
    ...rosterColumns(),
    {
      id: "actions",
      header: "Actions",
      render: (row) => (
        <HrRowActions
          actions={[
            { label: "Edit roster", onSelect: () => onEdit(row) },
            { label: "Delete roster", onSelect: () => onDelete(row), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(row) => row.id}
      filterFields={[
        {
          id: "roster-employee",
          label: "Employee",
          kind: "custom",
          control: (
            <AppCombobox
              value={employeeFilter}
              onValueChange={(employee) => onFilterChange({ ...filters, employeeId: employee?.value ?? "" }, { employee })}
              loadItems={loadEmployees}
              placeholder="All employees"
              showClear
              inputClassName="h-7 text-xs"
            />
          ),
        },
        {
          id: "roster-shift",
          label: "Shift",
          kind: "custom",
          control: (
            <AppCombobox
              value={shiftFilter}
              onValueChange={(shift) => onFilterChange({ ...filters, shiftId: shift?.value ?? "" }, { shift })}
              loadItems={loadShifts}
              placeholder="All shifts"
              showClear
              inputClassName="h-7 text-xs"
            />
          ),
        },
        {
          id: "roster-active-on",
          label: "Active on",
          kind: "custom",
          control: (
            <AppDatePicker
              value={filters.activeOn}
              onValueChange={(activeOn) => onFilterChange({ ...filters, activeOn })}
              placeholder="Any day"
              className="h-7 w-full text-xs"
            />
          ),
        },
      ]}
      onReset={() => onFilterChange({ employeeId: "", shiftId: "", activeOn: "" }, { employee: null, shift: null })}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No roster assignments match the current filters."
    />
  )
}
