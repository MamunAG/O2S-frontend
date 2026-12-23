"use client"

import { useCallback } from "react"
import { FlaskConical } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { cn } from "@/lib/utils"

import { fetchSampleStatus } from "../dashboard.api"
import { EMPTY_DASHBOARD_FILTERS, formatDay, type DashboardFilterValues, type SampleOverdue, type SampleStatusRow } from "../dashboard.types"
import { useDashboardLoad } from "../use-dashboard-load"
import { DashboardFilters } from "./dashboard-filters"
import { CELL_CLASS, FigureTile, ReportFrame, rightHeader, TwoLines, useReportExport, useReportQuery, type ReportProps } from "./report-common"

const KEYS: Array<keyof DashboardFilterValues> = ["buyerId", "merchandiserTeamId", "fromRequestDate", "toRequestDate"]

const STATUS_LABELS: Record<string, string> = {
  OPEN: "Open",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  APPROVED_WITH_COMMENTS: "Approved with comments",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
}

const count = (key: keyof SampleStatusRow, header: string, alert = false): ColumnDef<SampleStatusRow> => ({
  id: key,
  header: rightHeader(header),
  cell: ({ row }) => {
    const value = Number(row.original[key]) || 0
    return (
      <span
        className={cn(
          "block text-right text-xs tabular-nums text-slate-700 dark:text-slate-200",
          value === 0 && "text-slate-400 dark:text-slate-500",
          alert && value > 0 && "font-semibold text-red-700 dark:text-red-300",
        )}
      >
        {value}
      </span>
    )
  },
})

const TYPE_COLUMNS: ColumnDef<SampleStatusRow>[] = [
  { id: "typeName", header: "Type", cell: ({ row }) => <TwoLines strong top={row.original.typeName || "-"} /> },
  count("total", "Total"),
  count("open", "Open"),
  count("submitted", "Submitted"),
  count("approved", "Approved"),
  count("approvedWithComments", "With comments"),
  count("rejected", "Rejected"),
  count("cancelled", "Cancelled"),
  count("overdue", "Overdue", true),
]

const TYPE_CELLS = Object.fromEntries(TYPE_COLUMNS.map((column) => [column.id as string, CELL_CLASS]))

const OVERDUE_COLUMNS: ColumnDef<SampleOverdue>[] = [
  {
    id: "document",
    header: "Document",
    cell: ({ row }) => <TwoLines strong top={row.original.documentNo || "-"} bottom={`${row.original.kind === "SAMPLE" ? "Sample" : "Approval"} · ${row.original.typeName || "-"}`} />,
  },
  {
    id: "buyer",
    header: "Buyer / Style",
    cell: ({ row }) => <TwoLines top={row.original.buyerName || "-"} bottom={row.original.styleNo || "-"} />,
  },
  { id: "status", header: "Status", cell: ({ row }) => <TwoLines top={STATUS_LABELS[row.original.status] ?? row.original.status} /> },
  {
    id: "dates",
    header: "Requested / Required",
    cell: ({ row }) => <TwoLines top={formatDay(row.original.requestDate)} bottom={`Required ${formatDay(row.original.requiredDate)}`} />,
  },
  {
    id: "daysOverdue",
    header: rightHeader("Overdue"),
    cell: ({ row }) => <span className="block text-right text-xs font-semibold tabular-nums text-red-700 dark:text-red-300">{row.original.daysOverdue}d</span>,
  },
]

const sum = (rows: SampleStatusRow[], key: "total" | "open" | "submitted" | "overdue") => rows.reduce((total, row) => total + row[key], 0)

function typeCard(row: SampleStatusRow) {
  return (
    <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
      <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.typeName || "-"}</p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {row.total} total · {row.open} open · {row.submitted} submitted · {row.approved + row.approvedWithComments} approved · {row.rejected} rejected
        {row.overdue ? ` · ${row.overdue} overdue` : ""}
      </p>
    </article>
  )
}

/** M-22 Sample status: sample requests and approvals per type and status, and the ones past their required date. */
export function SampleStatusReport({ ctx, header, filters, onFiltersChange, onAuthFailure, refreshVersion, onRefresh, loaders, picked, onPick }: ReportProps) {
  const query = useReportQuery(filters, KEYS)
  const requestKey = JSON.stringify([ctx.organizationId, query, refreshVersion])
  const load = useCallback(() => fetchSampleStatus(ctx, query), [ctx, query])
  const { data, loading, error } = useDashboardLoad(true, requestKey, load, "Unable to load the sample status.", onAuthFailure)
  const exporter = useReportExport(ctx, "sample-status", query, onAuthFailure)
  const samples = data?.samples ?? []
  const approvals = data?.approvals ?? []
  const overdue = data?.overdue ?? []
  const nothing = samples.length === 0 && approvals.length === 0

  return (
    <ReportFrame
      header={header()}
      title="Sample Status"
      summary={loading ? "Loading..." : `${sum(samples, "total")} samples · ${sum(approvals, "total")} approvals`}
      disabled={loading || nothing}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run("sample-status")}
      error={error}
      onRetry={onRefresh}
      filters={
        <DashboardFilters
          idPrefix="sampleStatus"
          fields={["buyerId", "merchandiserTeamId", "requestDates"]}
          filters={filters}
          loaders={loaders}
          picked={picked}
          onPick={onPick}
          onFilterChange={onFiltersChange}
          onReset={() => onFiltersChange(EMPTY_DASHBOARD_FILTERS)}
        />
      }
    >
      {data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <FigureTile label="Samples awaiting the buyer" value={sum(samples, "submitted")} detail={`${sum(samples, "open")} not sent yet`} />
          <FigureTile label="Approvals awaiting the buyer" value={sum(approvals, "submitted")} detail={`${sum(approvals, "open")} not sent yet`} />
          <FigureTile label="Overdue samples" value={sum(samples, "overdue")} tone={sum(samples, "overdue") > 0 ? "alert" : undefined} detail="Required date passed, not decided" />
          <FigureTile label="Overdue approvals" value={sum(approvals, "overdue")} tone={sum(approvals, "overdue") > 0 ? "alert" : undefined} detail="Required date passed, not decided" />
        </div>
      ) : null}
      <AppDataSection
        title="Samples by type"
        data={samples}
        columns={TYPE_COLUMNS}
        loading={loading}
        getRowId={(row) => `sample-${row.typeId}`}
        columnClassNames={TYPE_CELLS}
        columnResizeStorageKey="merchandising-dashboard-sample-types"
        emptyState={<LcEmptyState icon={<FlaskConical className="size-5" />} title="No sample requests" description="No sample request matches these filters." />}
        renderMobileItem={typeCard}
      />
      <AppDataSection
        title="Approvals by type"
        data={approvals}
        columns={TYPE_COLUMNS}
        loading={loading}
        getRowId={(row) => `approval-${row.typeId}`}
        columnClassNames={TYPE_CELLS}
        columnResizeStorageKey="merchandising-dashboard-approval-types"
        emptyState={<LcEmptyState icon={<FlaskConical className="size-5" />} title="No approvals" description="No approval matches these filters." />}
        renderMobileItem={typeCard}
      />
      <AppDataSection
        title={data && data.overdueCount > overdue.length ? `Overdue (the ${overdue.length} most overdue of ${data.overdueCount})` : "Overdue"}
        data={overdue}
        columns={OVERDUE_COLUMNS}
        loading={loading}
        getRowId={(row) => `${row.kind}-${row.id}`}
        columnClassNames={{ document: CELL_CLASS, buyer: CELL_CLASS, status: CELL_CLASS, dates: CELL_CLASS, daysOverdue: CELL_CLASS }}
        emptyState={<LcEmptyState icon={<FlaskConical className="size-5" />} title="Nothing overdue" description="Every open sample and approval is within its required date." />}
        renderMobileItem={(row) => (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.documentNo || "-"}</p>
              <span className="text-xs font-semibold text-red-700 dark:text-red-300">{row.daysOverdue}d overdue</span>
            </div>
            <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
              {[row.kind === "SAMPLE" ? "Sample" : "Approval", row.typeName, row.buyerName, row.styleNo].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {STATUS_LABELS[row.status] ?? row.status} · required {formatDay(row.requiredDate)}
            </p>
          </article>
        )}
      />
    </ReportFrame>
  )
}
