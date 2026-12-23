"use client"

import { useCallback, useMemo, useState } from "react"
import { AlertTriangle, CalendarClock, CheckCircle2, Clock } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { cn } from "@/lib/utils"

import { fetchTnaDelay } from "../dashboard.api"
import { EMPTY_DASHBOARD_FILTERS, formatDay, type DashboardFilterValues, type TnaDelayCell, type TnaDelayRow, type TnaDelayTask } from "../dashboard.types"
import { useDashboardLoad } from "../use-dashboard-load"
import { DashboardFilters } from "./dashboard-filters"
import { CELL_CLASS, FigureTile, pageSummaryOf, ReportFrame, TwoLines, useReportExport, useReportQuery, type ReportProps } from "./report-common"

const KEYS: Array<keyof DashboardFilterValues> = ["companyId", "buyerId", "merchandiserTeamId", "jobNo", "delayedOnly", "includeShipped"]

const SHORT_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const shortDay = (value?: string | null) => (value ? SHORT_DAY.format(new Date(`${value.slice(0, 10)}T00:00:00`)) : "")

type CellLook = { label: string; icon: typeof CheckCircle2 | null; className: string }

/** A task cell's state as words with an icon; the tint only stands beside them (status colours are never alone). */
function lookOf(cell: TnaDelayCell): CellLook {
  if (cell.state === "OVERDUE")
    return {
      label: `${cell.daysLate}d late`,
      icon: AlertTriangle,
      className: "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200",
    }
  if (cell.state === "DONE" && cell.daysLate > 0)
    return {
      label: `Done +${cell.daysLate}d`,
      icon: Clock,
      className: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
    }
  if (cell.state === "DONE")
    return { label: "Done", icon: CheckCircle2, className: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200" }
  if (cell.state === "DUE_SOON")
    return {
      label: `Due ${shortDay(cell.plannedDate)}`,
      icon: CalendarClock,
      className: "bg-sky-50 text-sky-900 ring-1 ring-sky-200 ring-inset dark:bg-sky-500/10 dark:text-sky-200 dark:ring-sky-500/30",
    }
  return { label: shortDay(cell.plannedDate), icon: null, className: "text-slate-500 dark:text-slate-400" }
}

function HeatCell({ cell }: { cell?: TnaDelayCell }) {
  if (!cell) return <span className="block text-center text-[11px] text-slate-300 dark:text-slate-600">–</span>
  const look = lookOf(cell)
  const Icon = look.icon
  const title = `Planned ${formatDay(cell.plannedDate)}${cell.actualDate ? ` · done ${formatDay(cell.actualDate)}` : ""}`
  return (
    <span title={title} className={cn("flex h-6 min-w-0 items-center justify-center gap-1 rounded-md px-1 text-[11px] font-medium whitespace-nowrap", look.className)}>
      {Icon ? <Icon className="size-3 shrink-0" aria-hidden /> : null}
      <span className="truncate">{look.label}</span>
    </span>
  )
}

const LEGEND: Array<{ label: string; cell: TnaDelayCell }> = [
  { label: "Overdue", cell: { taskId: "", tnaDetailId: "", state: "OVERDUE", daysLate: 5, plannedDate: "" } },
  { label: "Done late", cell: { taskId: "", tnaDetailId: "", state: "DONE", daysLate: 2, plannedDate: "" } },
  { label: "Done on time", cell: { taskId: "", tnaDetailId: "", state: "DONE", daysLate: 0, plannedDate: "" } },
  { label: "Due within 3 days", cell: { taskId: "", tnaDetailId: "", state: "DUE_SOON", daysLate: 0, plannedDate: "2026-12-16" } },
]

function columns(tasks: TnaDelayTask[]): ColumnDef<TnaDelayRow>[] {
  return [
    {
      id: "job",
      header: "Job",
      cell: ({ row }) => <TwoLines strong top={row.original.jobNo || "-"} bottom={[row.original.buyerName, row.original.styleNos].filter(Boolean).join(" · ") || "-"} />,
    },
    {
      id: "progress",
      header: "Tasks",
      cell: ({ row }) => (
        <TwoLines
          top={`${row.original.doneCount} / ${row.original.taskCount} done`}
          bottom={row.original.overdueCount > 0 ? `${row.original.overdueCount} overdue · max ${row.original.maxDaysLate}d` : row.original.shipDate ? `Ship ${formatDay(row.original.shipDate)}` : "-"}
        />
      ),
    },
    ...tasks.map<ColumnDef<TnaDelayRow>>((task) => ({
      id: `task-${task.taskId}`,
      header: () => (
        <span className="block truncate" title={task.taskName}>
          {task.taskName}
        </span>
      ),
      cell: ({ row }) => <HeatCell cell={row.original.cells.find((cell) => cell.taskId === task.taskId)} />,
    })),
  ]
}

/** M-22 TNA delay heat-map: a row per job, a column per TNA task, each cell the task's state (worst first). */
export function TnaDelayReport({ ctx, header, filters, onFiltersChange, onAuthFailure, refreshVersion, onRefresh, loaders, picked, onPick }: ReportProps) {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const query = useReportQuery(filters, KEYS)
  const requestKey = JSON.stringify([ctx.organizationId, query, page, limit, refreshVersion])
  const load = useCallback(() => fetchTnaDelay(ctx, { page, limit, filters: query }), [ctx, limit, page, query])
  const { data, loading, error } = useDashboardLoad(true, requestKey, load, "Unable to load the TNA delays.", onAuthFailure)
  const exporter = useReportExport(ctx, "tna-delay", query, onAuthFailure)
  const rows = data?.items ?? []
  const meta = data?.meta
  const tasks = useMemo(() => data?.tasks ?? [], [data])
  const tableColumns = useMemo(() => columns(tasks), [tasks])

  function changeFilters(next: DashboardFilterValues) {
    onFiltersChange(next)
    setPage(1)
  }

  const columnClassNames = Object.fromEntries(tableColumns.map((column) => [column.id as string, CELL_CLASS]))

  return (
    <ReportFrame
      header={header()}
      title="TNA Delay"
      landscape
      summary={loading ? "Loading..." : `${meta?.total ?? 0} job${meta?.total === 1 ? "" : "s"} · ${tasks.length} tasks · Print prints this page; Export Excel has every job`}
      disabled={loading || rows.length === 0}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run("tna-delay")}
      error={error}
      onRetry={onRefresh}
      filters={
        <DashboardFilters
          idPrefix="tnaDelay"
          fields={["companyId", "buyerId", "merchandiserTeamId", "jobNo", "delayedOnly", "includeShipped"]}
          filters={filters}
          loaders={loaders}
          picked={picked}
          onPick={onPick}
          onFilterChange={changeFilters}
          onReset={() => changeFilters(EMPTY_DASHBOARD_FILTERS)}
        />
      }
    >
      {data ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <FigureTile
            label="Overdue tasks"
            value={data.overdueTaskCount ?? 0}
            detail="Past their planned date and not done"
            tone={(data.overdueTaskCount ?? 0) > 0 ? "alert" : undefined}
          />
          <FigureTile label="Jobs with an overdue task" value={data.jobsWithOverdueTasks ?? 0} detail={`Of ${meta?.total ?? 0} jobs listed`} />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
        {LEGEND.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            <span className="w-20">
              <HeatCell cell={item.cell} />
            </span>
            {item.label}
          </span>
        ))}
        <span>· a plain date: planned, not due yet</span>
      </div>
      <AppDataSection
        data={rows}
        columns={tableColumns}
        loading={loading}
        pageSummary={pageSummaryOf(meta, "jobs")}
        page={page}
        totalPages={meta?.totalPages ?? 1}
        pageSize={limit}
        pageSizeOptions={[10, 25, 50, 100]}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        getRowId={(row) => row.jobId}
        pinnedLeftColumnIds={["job"]}
        columnClassNames={columnClassNames}
        emptyState={<LcEmptyState icon={<CalendarClock className="size-5" />} title="No TNA found" description="No job with a TNA matches these filters." />}
        renderMobileItem={(row) => (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.jobNo || "-"}</p>
            <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">{[row.buyerName, row.styleNos].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {row.doneCount} / {row.taskCount} done · {row.overdueCount} overdue
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1">
              {row.cells
                .filter((cell) => cell.state === "OVERDUE" || cell.daysLate > 0 || cell.state === "DUE_SOON")
                .map((cell) => (
                  <div key={cell.tnaDetailId} className="min-w-0 space-y-0.5">
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{tasks.find((task) => task.taskId === cell.taskId)?.taskName ?? "-"}</p>
                    <HeatCell cell={cell} />
                  </div>
                ))}
            </div>
          </article>
        )}
      />
    </ReportFrame>
  )
}
