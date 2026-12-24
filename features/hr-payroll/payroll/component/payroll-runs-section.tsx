"use client"

import { useMemo } from "react"

import type { AppDataFilterField } from "@/components/app-data-filter-form"
import { Badge } from "@/components/ui/badge"

import type { PayrollRunRecord } from "../../operations/operations.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import {
  ACTION_LABELS,
  EMPTY_PAYROLL_FILTERS,
  PAYROLL_STATUSES,
  day,
  label,
  money,
  payrollActions,
  scopeLabel,
  statusVariant,
  type PayrollAction,
  type PayrollFilters,
} from "../payroll.types"

function runColumns(onView: (run: PayrollRunRecord) => void, onAction?: (run: PayrollRunRecord, action: PayrollAction) => void): HrDisplayColumn<PayrollRunRecord>[] {
  return [
    {
      id: "scope",
      header: "Payroll scope",
      render: (run) => (
        <button type="button" className="min-w-0 text-left text-xs" onClick={() => onView(run)}>
          <p className="font-medium underline-offset-4 hover:underline">{run.companyName || "Company"} · {run.payGroupName || "Pay group"}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {scopeLabel(run)} · {label(run.runType)} · {run.frequency.toLowerCase()} · seq {run.sequence}
          </p>
        </button>
      ),
    },
    {
      id: "period",
      header: "Period",
      render: (run) => (
        <div className="text-xs">
          <p>
            {day(run.periodStart)} – {day(run.periodEnd)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Pay {day(run.paymentDate)}</p>
        </div>
      ),
    },
    {
      id: "net",
      header: "Net pay",
      render: (run) => (
        <div className="text-right text-xs">
          <p className="font-medium tabular-nums">{run.totals ? money(run.totals.net, run.currency) : "-"}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {run.totals?.employees ?? 0} employee(s){run.totals?.failed ? ` · ${run.totals.failed} failed` : ""}
          </p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      render: (run) => (
        <div className="flex flex-col items-start gap-0.5 text-xs">
          <Badge variant={statusVariant(run.status)} className="rounded-full text-[11px]">
            {label(run.status)}
          </Badge>
          {run.status === "LOCKED" ? <span className="text-[11px] text-slate-500 dark:text-slate-400">{label(run.paidStatus)}</span> : null}
          {run.statusReason ? <span className="text-[11px] wrap-break-word text-slate-500 dark:text-slate-400">{run.statusReason}</span> : null}
        </div>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      render: (run) => (
        <HrRowActions
          actions={[
            { label: "View salary details", onSelect: () => onView(run) },
            ...(onAction
              ? payrollActions(run).map((action, index) => ({
                  label: action === "calculate" && run.status !== "DRAFT" ? "Calculate again" : ACTION_LABELS[action],
                  onSelect: () => onAction(run, action),
                  destructive: action === "reject" || action === "cancel" || action === "reverse",
                  separated: index === 0,
                }))
              : []),
          ]}
        />
      ),
    },
  ]
}

/** The page's main table (R15): every run but the reversed and cancelled ones, of the company selected in the top bar. */
export function PayrollRunsSection({
  data,
  loading,
  page,
  totalPages,
  limit,
  filters,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onView,
  onAction,
}: {
  data: PayrollRunRecord[]
  loading: boolean
  page: number
  totalPages: number
  limit: number
  filters: PayrollFilters
  onFilterChange: (next: PayrollFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (size: number) => void
  onView: (run: PayrollRunRecord) => void
  onAction: (run: PayrollRunRecord, action: PayrollAction) => void
}) {
  const columns = useMemo(() => runColumns(onView, onAction), [onAction, onView])
  const filterFields: AppDataFilterField[] = [
    {
      id: "payroll-status",
      label: "Status",
      kind: "select",
      value: filters.status || "ALL",
      options: [{ value: "ALL", label: "All statuses" }, ...PAYROLL_STATUSES.map((value) => ({ value, label: label(value) }))],
      onValueChange: (value) => onFilterChange({ ...filters, status: value === "ALL" ? "" : value }),
    },
  ]
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(run) => run.id}
      search={filters.search}
      searchPlaceholder="Company, pay group, run type"
      onSearchChange={(search) => onFilterChange({ ...filters, search })}
      filterFields={filterFields}
      onReset={() => onFilterChange(EMPTY_PAYROLL_FILTERS)}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No payroll runs match these filters."
    />
  )
}

/** Reversed and cancelled runs (R14): kept for the audit, never deleted; a REVERSAL run of negative amounts stands beside each reversed one. */
export function ClosedRunsSection({
  data,
  total,
  loading,
  page,
  totalPages,
  onPageChange,
  onView,
}: {
  data: PayrollRunRecord[]
  total: number
  loading: boolean
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  onView: (run: PayrollRunRecord) => void
}) {
  const columns = useMemo(() => runColumns(onView), [onView])
  return (
    <HrRecordsSection
      kind="secondary"
      title="Reversed and cancelled runs"
      description="উল্টানো আর বাতিল রান অডিটের জন্য থেকে যায়; উল্টানোটির পাশে ঋণাত্মক অঙ্কের একটি REVERSAL রান থাকে।"
      countLabel="closed"
      count={total}
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(run) => run.id}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
      emptyMessage="No reversed or cancelled payroll runs."
    />
  )
}
