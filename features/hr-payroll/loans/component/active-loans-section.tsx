"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { Badge } from "@/components/ui/badge"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import { LOAN_NEXT, LOAN_STATUSES, loanEmployee, money, type LoanFilters, type LoanRow } from "../loan.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export function loanColumns(): HrDisplayColumn<LoanRow>[] {
  return [
    {
      id: "loan",
      header: "Loan",
      render: (item) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{item.loanNumber}</p>
          <p className="truncate text-[11px] text-muted-foreground">{loanEmployee(item)}</p>
        </div>
      ),
    },
    { id: "start", header: "Start", render: (item) => <span className="text-xs">{item.startDate?.slice(0, 10) ?? "-"}</span> },
    {
      id: "amounts",
      header: "Principal / Installment",
      render: (item) => (
        <div className="text-right text-xs tabular-nums">
          <p>{money(item.principal)}</p>
          <p className="text-muted-foreground">{money(item.installmentAmount)} / month</p>
        </div>
      ),
    },
    {
      id: "outstanding",
      header: "Outstanding",
      render: (item) => <span className="block text-right text-xs tabular-nums">{money(item.outstandingAmount ?? item.outstanding)}</span>,
    },
    {
      id: "status",
      header: "Status",
      render: (item) => (
        <Badge variant={item.status === "ACTIVE" ? "secondary" : "outline"} className="rounded-full">
          {item.status}
        </Badge>
      ),
    },
  ]
}

export function ActiveLoansSection({
  data,
  loading,
  page,
  totalPages,
  limit,
  filters,
  employeeFilter,
  loadEmployees,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onView,
  onStatus,
}: {
  data: LoanRow[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  filters: LoanFilters
  employeeFilter: AppComboboxOption | null
  loadEmployees: Loader
  onFilterChange: (filters: LoanFilters, employee?: AppComboboxOption | null) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onView: (row: LoanRow) => void
  onStatus: (row: LoanRow, status: string, label: string) => void
}) {
  const columns: HrDisplayColumn<LoanRow>[] = [
    ...loanColumns(),
    {
      id: "actions",
      header: "Actions",
      render: (item) => (
        <HrRowActions
          actions={[
            { label: "View loan", onSelect: () => onView(item) },
            ...(LOAN_NEXT[item.status] ?? []).map((next, index) => ({
              label: next.label,
              onSelect: () => onStatus(item, next.status, next.label),
              destructive: next.status === "CANCELLED",
              separated: index === 0,
            })),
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
      searchLabel="Loan number"
      searchPlaceholder="Search loan number"
      search={filters.search}
      onSearchChange={(search) => onFilterChange({ ...filters, search })}
      filterFields={[
        {
          id: "loan-employee",
          label: "Employee",
          kind: "custom",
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
        {
          id: "loan-status",
          label: "Status",
          kind: "select",
          value: filters.status,
          placeholder: "All open",
          options: [
            { value: "", label: "All open" },
            ...LOAN_STATUSES.filter((status) => !["SETTLED", "CANCELLED"].includes(status)).map((status) => ({
              value: status,
              label: status.charAt(0) + status.slice(1).toLowerCase(),
            })),
          ],
          onValueChange: (status) => onFilterChange({ ...filters, status }),
        },
      ]}
      onReset={() => onFilterChange({ search: "", employeeId: "", status: "" }, null)}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No open loans match the current filters."
    />
  )
}
