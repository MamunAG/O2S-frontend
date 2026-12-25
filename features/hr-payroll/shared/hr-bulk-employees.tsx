"use client"

import { useCallback, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { AppActionButton } from "@/components/app-action-button"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { HR_FIELD_LABEL_CLASS } from "./hr-form-dialog"
import { loadCompanyOptions, loadDepartmentOptions, loadDesignationOptions, loadGradeOptions, loadPayGroupOptions } from "./hr-options"

// The bulk assignments' employee picker (Salary Assignment, Pay Group Assignment, Roster Management): filters used together, then a grid of
// the active employees they match, ticked one by one or all at once.

export type HrBulkFilters = {
  department: AppComboboxOption | null
  designation: AppComboboxOption | null
  grade: AppComboboxOption | null
  payGroup: AppComboboxOption | null
  company: AppComboboxOption | null
}

export const EMPTY_BULK_FILTERS: HrBulkFilters = { department: null, designation: null, grade: null, payGroup: null, company: null }

export function bulkFilterQuery(filters: HrBulkFilters) {
  return {
    departmentId: filters.department?.value,
    designationId: filters.designation?.value,
    gradeId: filters.grade?.value,
    payGroupId: filters.payGroup?.value,
    companyId: filters.company?.value,
  }
}

export type HrBulkEmployee = {
  employeeId: string
  employeeCode: string
  employeeName: string
  companyName?: string | null
  departmentName?: string | null
  designationName?: string | null
  gradeName?: string | null
  payGroupName?: string | null
  /** Why this employee cannot be changed; the row cannot be ticked. */
  problem?: string | null
}

export type HrBulkList<T> = { total: number; limit: number; employees: T[] }

const FILTERS = [
  { key: "department", label: "Department", all: "All departments", load: loadDepartmentOptions },
  { key: "designation", label: "Designation", all: "All designations", load: loadDesignationOptions },
  { key: "grade", label: "Grade", all: "All grades", load: loadGradeOptions },
  { key: "payGroup", label: "Pay group", all: "All pay groups", load: loadPayGroupOptions },
  { key: "company", label: "Company", all: "All companies", load: loadCompanyOptions },
] as const

export function HrBulkEmployeeFilters({
  apiUrl,
  organizationId,
  filters,
  payGroupLabel = "Pay group",
  disabled,
  onChange,
}: {
  apiUrl: string
  organizationId: string
  filters: HrBulkFilters
  /** Where the form also asks for a new pay group, the filter says it is the present one. */
  payGroupLabel?: string
  disabled?: boolean
  onChange: (filters: HrBulkFilters) => void
}) {
  return (
    <div className="grid min-w-0 gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-5">
      {FILTERS.map((filter) => (
        <BulkFilter
          key={filter.key}
          label={filter.key === "payGroup" ? payGroupLabel : filter.label}
          placeholder={filter.all}
          value={filters[filter.key]}
          load={filter.load}
          apiUrl={apiUrl}
          organizationId={organizationId}
          disabled={disabled}
          onChange={(value) => onChange({ ...filters, [filter.key]: value })}
        />
      ))}
    </div>
  )
}

function BulkFilter({
  label,
  placeholder,
  value,
  load,
  apiUrl,
  organizationId,
  disabled,
  onChange,
}: {
  label: string
  placeholder: string
  value: AppComboboxOption | null
  load: (typeof FILTERS)[number]["load"]
  apiUrl: string
  organizationId: string
  disabled?: boolean
  onChange: (value: AppComboboxOption | null) => void
}) {
  const loadItems = useCallback((params: AppComboboxLoadParams) => load({ apiUrl, organizationId }, params), [apiUrl, load, organizationId])
  return (
    <div className="min-w-0 space-y-0.5">
      <label className={HR_FIELD_LABEL_CLASS}>{label}</label>
      <AppCombobox value={value} onValueChange={onChange} loadItems={loadItems} placeholder={placeholder} showClear disabled={disabled} inputClassName="h-7" />
    </div>
  )
}

/** Which employees are ticked: the user's own ticks over a default; one with a problem never is. */
export function useBulkTicks<T extends HrBulkEmployee>(rows: T[], tickedByDefault: (row: T) => boolean) {
  const [ticks, setTicks] = useState<Record<string, boolean>>({})
  const isTicked = (row: T) => !row.problem && (ticks[row.employeeId] ?? tickedByDefault(row))
  return {
    isTicked,
    ticked: rows.filter(isTicked),
    tick: (changed: T[], value: boolean) =>
      setTicks((current) => ({ ...current, ...Object.fromEntries(changed.map((row) => [row.employeeId, value])) })),
  }
}

export type HrBulkColumn<T> = {
  id: string
  header: string
  width: number
  align?: "right"
  /** `index`: the row's place on this page, for `appGridCell`. */
  render: (row: T, index: number) => ReactNode
}

/** The rest of a `fillHeight` dialog: the employees once the day is known, until then what to do first. */
export function HrBulkEmployeePanel({ effectiveFrom, children }: { effectiveFrom: string; children: ReactNode }) {
  return (
    <div className="min-w-0 sm:flex sm:min-h-80 sm:flex-1 sm:flex-col">
      {effectiveFrom ? (
        children
      ) : (
        <p className="flex items-center justify-center rounded-lg border border-dashed p-6 text-center text-xs text-slate-500 sm:flex-1 dark:text-slate-400">
          Effective from তারিখ দিলে এখানে কর্মীদের তালিকা আসবে। কোনো ফিল্টার না দিলে সব সক্রিয় কর্মী দেখাবে।
        </p>
      )}
    </div>
  )
}

const PAGE_SIZE = 50
const TH = "sticky top-0 z-10 border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-slate-900"
const TD = "border-b border-slate-200/70 px-2 py-1 align-middle text-xs dark:border-white/10"
const MUTED = "text-[11px] text-slate-500 dark:text-slate-400"

export function HrBulkEmployeeGrid<T extends HrBulkEmployee>({
  gridId,
  list,
  loading,
  disabled,
  ticks,
  columns,
  actions,
}: {
  gridId: string
  list: HrBulkList<T>
  loading: boolean
  disabled?: boolean
  ticks: ReturnType<typeof useBulkTicks<T>>
  columns: HrBulkColumn<T>[]
  /** Level with the count, on the right (e.g. fill an amount). */
  actions?: ReactNode
}) {
  const [wantedPage, setWantedPage] = useState(1)
  const rows = list.employees
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const page = Math.min(wantedPage, totalPages)
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const allowed = rows.filter((row) => !row.problem)
  const all = allowed.length > 0 && ticks.ticked.length === allowed.length
  const gridColumns: AppGridColumn[] = [
    { id: "select", width: 36, resizable: false },
    { id: "employee", width: 190 },
    { id: "job", width: 170 },
    { id: "group", width: 130 },
    ...columns.map((column) => ({ id: column.id, width: column.width })),
  ]
  return (
    <div className="flex min-w-0 flex-col gap-1.5 sm:min-h-0 sm:flex-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs">
          <span className="font-medium tabular-nums">{ticks.ticked.length}</span> of {rows.length} employees ticked
          {allowed.length < rows.length ? ` · ${rows.length - allowed.length} cannot be changed` : ""}
        </p>
        {actions}
      </div>
      {list.total > rows.length ? (
        <p className="text-[11px] text-amber-700 dark:text-amber-300">
          মোট {list.total} জনের মধ্যে প্রথম {rows.length} জন দেখানো হচ্ছে। বাকিদের জন্য Department বা অন্য ফিল্টার দিন।
        </p>
      ) : null}
      <div className="max-w-full overflow-auto rounded-lg border border-slate-200/70 [contain:inline-size] sm:min-h-0 sm:flex-1 dark:border-white/10">
        <AppGridTable gridId={gridId} columns={gridColumns} className="w-full">
          <thead>
            <tr>
              <AppGridTh column="select" className={TH}>
                <Checkbox
                  aria-label="Tick every employee"
                  checked={all ? true : ticks.ticked.length ? "indeterminate" : false}
                  disabled={disabled || loading || !allowed.length}
                  onCheckedChange={() => ticks.tick(allowed, !all)}
                />
              </AppGridTh>
              <AppGridTh column="employee" className={TH}>Employee</AppGridTh>
              <AppGridTh column="job" className={TH}>Department / Designation</AppGridTh>
              <AppGridTh column="group" className={TH}>Grade / Pay group</AppGridTh>
              {columns.map((column) => (
                <AppGridTh key={column.id} column={column.id} className={cn(TH, column.align === "right" && "text-right")}>
                  {column.header}
                </AppGridTh>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }, (_, index) => (
                <tr key={index}>
                  <td colSpan={gridColumns.length} className={TD}>
                    <Skeleton className="h-6 w-full" />
                  </td>
                </tr>
              ))
            ) : shown.length ? (
              shown.map((row, index) => (
                <tr key={row.employeeId} className={row.problem ? "bg-slate-50/70 dark:bg-white/[0.03]" : undefined}>
                  <td className={TD}>
                    <Checkbox
                      aria-label={`Tick ${row.employeeName}`}
                      checked={ticks.isTicked(row)}
                      disabled={disabled || Boolean(row.problem)}
                      onCheckedChange={(value) => ticks.tick([row], value === true)}
                    />
                  </td>
                  <td className={TD}>
                    <p className="font-medium">{row.employeeName}</p>
                    <p className={MUTED}>{[row.employeeCode, row.companyName].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className={TD}>
                    <p>{row.departmentName || "-"}</p>
                    <p className={MUTED}>{row.designationName || "-"}</p>
                  </td>
                  <td className={TD}>
                    <p>{row.gradeName || "-"}</p>
                    <p className={MUTED}>{row.payGroupName || "No pay group"}</p>
                  </td>
                  {columns.map((column) => (
                    <td key={column.id} className={cn(TD, column.align === "right" && "text-right")}>
                      {column.render(row, index)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={gridColumns.length} className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No active employee matches these filters.
                </td>
              </tr>
            )}
          </tbody>
        </AppGridTable>
      </div>
      {totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-xs">
          <span className="tabular-nums">
            Page {page} of {totalPages}
          </span>
          <AppActionButton iconOnly icon={<ChevronLeft />} aria-label="Previous page" disabled={page <= 1} onClick={() => setWantedPage(page - 1)} />
          <AppActionButton iconOnly icon={<ChevronRight />} aria-label="Next page" disabled={page >= totalPages} onClick={() => setWantedPage(page + 1)} />
        </div>
      ) : null}
    </div>
  )
}
