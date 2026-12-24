"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import { money, period, type AssignmentRow } from "../../salary-structure/salary-structure.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/**
 * Salary assignments: effective-dated history. A raise is "Revise salary" (ends this one, starts the next). Once a payroll
 * under review, approved or locked paid one, only its end date changes and it cannot be deleted (the API answers 409).
 */
export function SalaryAssignmentsSection({
  data,
  loading,
  page,
  totalPages,
  limit,
  employee,
  loadEmployees,
  onEmployeeChange,
  onPageChange,
  onLimitChange,
  onRevise,
  onEdit,
  onDelete,
}: {
  data: AssignmentRow[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  employee: AppComboboxOption | null
  loadEmployees: Loader
  onEmployeeChange: (employee: AppComboboxOption | null) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onRevise: (row: AssignmentRow) => void
  onEdit: (row: AssignmentRow) => void
  onDelete: (row: AssignmentRow) => void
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
    {
      id: "actions",
      header: "Actions",
      render: (item) => (
        <HrRowActions
          actions={[
            { label: "Revise salary", onSelect: () => onRevise(item) },
            { label: "Edit", onSelect: () => onEdit(item) },
            { label: "Delete", onSelect: () => onDelete(item), destructive: true, separated: true },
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
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage={employee ? "This employee has no salary assignment." : "No salary assignments yet."}
    />
  )
}
