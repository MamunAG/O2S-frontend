"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { money, period, type AssignmentRow } from "../compensation.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/** Salary assignments: effective-dated history, never edited or deleted by the API. */
export function SalaryAssignmentsSection({
  data,
  count,
  loading,
  page,
  totalPages,
  employee,
  loadEmployees,
  onEmployeeChange,
  onPageChange,
}: {
  data: AssignmentRow[]
  count: number
  loading: boolean
  page: number
  totalPages: number
  employee: AppComboboxOption | null
  loadEmployees: Loader
  onEmployeeChange: (employee: AppComboboxOption | null) => void
  onPageChange: (page: number) => void
}) {
  const columns: HrDisplayColumn<AssignmentRow>[] = [
    {
      id: "employee",
      header: "Employee",
      render: (item) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-medium">{item.employeeName || item.employeeId}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{item.employeeCode || "-"}</p>
        </div>
      ),
    },
    { id: "structure", header: "Structure", render: (item) => <span className="font-mono text-xs">{item.structureCode ?? "-"} · v{item.structureVersion}</span> },
    { id: "amount", header: "Base amount", render: (item) => <span className="text-xs tabular-nums">{item.currency ?? ""} {money(item.baseAmount)}</span> },
    { id: "period", header: "Effective period", render: (item) => <span className="text-xs">{period(item.effectiveFrom, item.effectiveTo)}</span> },
    {
      id: "overrides",
      header: "Overrides",
      render: (item) => {
        const entries = Object.entries(item.componentOverrides ?? {})
        return <span className="text-xs break-words">{entries.length ? entries.map(([code, amount]) => `${code} ${money(amount)}`).join(", ") : "-"}</span>
      },
    },
  ]
  return (
    <HrRecordsSection
      kind="secondary"
      title="Salary assignments"
      description="কর্মীর বেতন কাঠামো আর মূল বেতন তারিখ অনুযায়ী ইতিহাস হিসেবে থাকে; বদলাতে নতুন তারিখ থেকে নতুন অ্যাসাইনমেন্ট দিন।"
      countLabel="assignments"
      count={count}
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      filterFields={[
        {
          id: "assignment-employee",
          label: "Employee",
          kind: "custom",
          control: (
            <AppCombobox
              value={employee}
              onValueChange={onEmployeeChange}
              loadItems={loadEmployees}
              placeholder="All employees"
              showClear
              inputClassName="h-7 text-xs"
            />
          ),
        },
      ]}
      onReset={() => onEmployeeChange(null)}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
      emptyMessage="No salary assignments yet."
    />
  )
}
