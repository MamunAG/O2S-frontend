"use client"

import { useMemo } from "react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import type { AppDataFilterField } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"

import type { ReportRow } from "../../operations/operations.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { EMPTY_REPORT_FILTERS, LANGUAGES, REPORT_TYPES, cellText, columnLabel, reportLabel, type ReportFilters } from "../reports.types"

export type PreviewRow = ReportRow & { __rowId: string }
type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/** The report's rows, a page at a time (R20: the toolbar above exports every row): the page's main section (R15). */
export function ReportPreviewSection({
  data,
  loading,
  page,
  totalPages,
  limit,
  filters,
  factoryFilter,
  employeeFilter,
  loadFactories,
  loadEmployees,
  onFilterChange,
  onPageChange,
  onLimitChange,
}: {
  data: PreviewRow[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  filters: ReportFilters
  factoryFilter: AppComboboxOption | null
  employeeFilter: AppComboboxOption | null
  loadFactories: Loader
  loadEmployees: Loader
  /** A changed filter; `factory` / `employee` only when that combobox changed. */
  onFilterChange: (next: ReportFilters, picked?: { factory?: AppComboboxOption | null; employee?: AppComboboxOption | null }) => void
  onPageChange: (page: number) => void
  onLimitChange: (size: number) => void
}) {
  // A column per key the rows carry, in the order the API sends them.
  const columns = useMemo<HrDisplayColumn<PreviewRow>[]>(() => {
    const keys = Array.from(new Set(data.flatMap((row) => Object.keys(row).filter((key) => key !== "__rowId"))))
    return keys.map((key) => ({
      id: key,
      header: columnLabel(key),
      render: (row) => <span className="text-xs break-words">{cellText(row[key])}</span>,
    }))
  }, [data])

  const set = (patch: Partial<ReportFilters>) => onFilterChange({ ...filters, ...patch })
  const filterFields: AppDataFilterField[] = [
    {
      id: "report-type",
      label: "Report",
      kind: "select",
      value: filters.type,
      options: REPORT_TYPES.map((value) => ({ value, label: reportLabel(value) })),
      onValueChange: (type) => set({ type }),
    },
    {
      id: "report-from",
      label: "From",
      kind: "custom",
      control: (
        <AppDatePicker
          value={filters.fromDate}
          max={filters.toDate || undefined}
          onValueChange={(fromDate) => set({ fromDate })}
          className="h-7 w-full text-xs"
        />
      ),
    },
    {
      id: "report-to",
      label: "To",
      kind: "custom",
      control: (
        <AppDatePicker
          value={filters.toDate}
          min={filters.fromDate || undefined}
          onValueChange={(toDate) => set({ toDate })}
          className="h-7 w-full text-xs"
        />
      ),
    },
    {
      id: "report-factory",
      label: "Factory",
      kind: "custom",
      control: (
        <AppCombobox
          value={factoryFilter}
          onValueChange={(factory) => onFilterChange({ ...filters, factoryId: factory?.value ?? "" }, { factory })}
          loadItems={loadFactories}
          placeholder="All factories"
          showClear
          inputClassName="h-7 text-xs"
        />
      ),
    },
    {
      id: "report-employee",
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
      id: "report-language",
      label: "Language",
      kind: "select",
      value: filters.language,
      options: LANGUAGES,
      onValueChange: (language) => set({ language }),
    },
  ]

  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(row) => row.__rowId}
      filterFields={filterFields}
      onReset={() => onFilterChange(EMPTY_REPORT_FILTERS, { factory: null, employee: null })}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No rows for these filters. Widen the dates or pick another report."
    />
  )
}
