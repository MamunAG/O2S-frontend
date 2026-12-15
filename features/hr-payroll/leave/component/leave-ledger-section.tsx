"use client"

import { useMemo } from "react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import type { AppDataFilterField } from "@/components/app-data-filter-form"

import type { LeaveLedgerRecord } from "../../operations/operations.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import type { HrOption } from "../../shared/hr.types"
import { day, quantity, statusLabel } from "../leave.types"

export type LedgerFilters = { leaveTypeId: string; year: string }

/** The Balance view's table: every movement of the employee's balances (LeaveLedgerParams: leave type, year). */
export function LeaveLedgerSection({
  data,
  loading,
  page,
  totalPages,
  limit,
  isAdmin,
  employee,
  filters,
  years,
  leaveTypes,
  loadEmployees,
  onEmployeeChange,
  onFilterChange,
  onPageChange,
  onLimitChange,
}: {
  data: LeaveLedgerRecord[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  isAdmin: boolean
  employee: AppComboboxOption | null
  filters: LedgerFilters
  years: string[]
  leaveTypes: HrOption[]
  loadEmployees: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onEmployeeChange: (employee: AppComboboxOption | null) => void
  onFilterChange: (next: LedgerFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (size: number) => void
}) {
  const columns = useMemo<HrDisplayColumn<LeaveLedgerRecord>[]>(
    () => [
      { id: "date", header: "Date", render: (row) => <span className="text-xs">{day(row.transactionDate)}</span> },
      { id: "type", header: "Leave type", render: (row) => <span className="text-xs">{row.leaveTypeName ?? "-"}</span> },
      { id: "transaction", header: "Transaction", render: (row) => <span className="text-xs">{statusLabel(row.transactionType)}</span> },
      {
        id: "reference",
        header: "Reference",
        render: (row) => (
          <div className="text-xs">
            <p>{row.reference || "-"}</p>
            {row.description ? <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.description}</p> : null}
          </div>
        ),
      },
      { id: "credit", header: "Credit", render: (row) => <span className="block text-right text-xs">{row.credit ? quantity(row.credit) : "-"}</span> },
      { id: "debit", header: "Debit", render: (row) => <span className="block text-right text-xs">{row.debit ? quantity(row.debit) : "-"}</span> },
    ],
    [],
  )

  const filterFields: AppDataFilterField[] = [
    ...(isAdmin
      ? [
          {
            id: "ledger-employee",
            label: "Employee",
            kind: "custom" as const,
            control: (
              <AppCombobox
                value={employee}
                onValueChange={onEmployeeChange}
                loadItems={loadEmployees}
                placeholder="Select employee"
                inputClassName="h-7 text-xs"
              />
            ),
          },
        ]
      : []),
    {
      id: "ledger-type",
      label: "Leave type",
      kind: "select",
      value: filters.leaveTypeId || "ALL",
      options: [{ value: "ALL", label: "All leave types" }, ...leaveTypes],
      onValueChange: (value) => onFilterChange({ ...filters, leaveTypeId: value === "ALL" ? "" : value }),
    },
    {
      id: "ledger-year",
      label: "Year",
      kind: "select",
      value: filters.year,
      options: years.map((year) => ({ value: year, label: year })),
      onValueChange: (year) => onFilterChange({ ...filters, year }),
    },
  ]

  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(row) => row.id}
      filterFields={filterFields}
      onReset={() => onFilterChange({ leaveTypeId: "", year: years[1] ?? filters.year })}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage={employee ? "No leave balance movements in this year." : "Select an employee to see their leave balances."}
    />
  )
}
