"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import type { HrPaginationMeta } from "../../shared/hr.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import {
  EMPTY_ROSTER_FILTER_OPTIONS,
  EMPTY_ROSTER_FILTERS,
  rosterShift,
  WEEK_DAYS,
  type RosterFilterOptions,
  type RosterFilters,
  type RosterRow,
} from "../roster.types"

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
  filterOptions,
  loadEmployees,
  loadCompanies,
  loadDepartments,
  loadDesignations,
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
  filterOptions: RosterFilterOptions
  loadEmployees: Loader
  loadCompanies: Loader
  loadDepartments: Loader
  loadDesignations: Loader
  loadShifts: Loader
  onFilterChange: (filters: RosterFilters, picked?: Partial<RosterFilterOptions>) => void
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
              value={filterOptions.employee}
              onValueChange={(employee) => onFilterChange({ ...filters, employeeId: employee?.value ?? "" }, { employee })}
              loadItems={loadEmployees}
              placeholder="All employees"
              showClear
              inputClassName="h-7 text-xs"
            />
          ),
        },
        {
          id: "roster-company",
          label: "Company",
          kind: "custom",
          control: (
            <AppCombobox
              value={filterOptions.company}
              onValueChange={(company) => onFilterChange({ ...filters, employeeCompanyId: company?.value ?? "" }, { company })}
              loadItems={loadCompanies}
              placeholder="All companies"
              showClear
              inputClassName="h-7 text-xs"
            />
          ),
        },
        {
          id: "roster-department",
          label: "Department",
          kind: "custom",
          control: (
            <AppCombobox
              value={filterOptions.department}
              onValueChange={(department) => onFilterChange({ ...filters, departmentId: department?.value ?? "" }, { department })}
              loadItems={loadDepartments}
              placeholder="All departments"
              showClear
              inputClassName="h-7 text-xs"
            />
          ),
        },
        {
          id: "roster-designation",
          label: "Designation",
          kind: "custom",
          control: (
            <AppCombobox
              value={filterOptions.designation}
              onValueChange={(designation) => onFilterChange({ ...filters, designationId: designation?.value ?? "" }, { designation })}
              loadItems={loadDesignations}
              placeholder="All designations"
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
              value={filterOptions.shift}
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
      onReset={() => onFilterChange(EMPTY_ROSTER_FILTERS, EMPTY_ROSTER_FILTER_OPTIONS)}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No roster assignments match the current filters."
    />
  )
}
