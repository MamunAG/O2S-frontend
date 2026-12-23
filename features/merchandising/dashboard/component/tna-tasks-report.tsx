"use client"

import { useCallback, useState } from "react"
import { AlertTriangle, CalendarCheck, CalendarClock, ListTodo } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { Card, CardContent } from "@/components/ui/card"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { cn } from "@/lib/utils"

import { fetchTnaTasks } from "../dashboard.api"
import { EMPTY_DASHBOARD_FILTERS, formatDay, TNA_TASK_STATE_LABELS, type DashboardFilterValues, type DashboardTnaTask, type TnaTaskState } from "../dashboard.types"
import { useDashboardLoad } from "../use-dashboard-load"
import { DashboardFilters } from "./dashboard-filters"
import { CELL_CLASS, pageSummaryOf, ReportFrame, rightHeader, TILE_CLASS, TwoLines, useReportExport, useReportQuery, type ReportProps } from "./report-common"

const KEYS: Array<keyof DashboardFilterValues> = ["companyId", "buyerId", "merchandiserTeamId", "jobNo", "taskName", "taskState", "upcomingDays"]

const STATE_LOOK: Record<TnaTaskState, { icon: typeof AlertTriangle | null; className: string }> = {
  OVERDUE: { icon: AlertTriangle, className: "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200" },
  TODAY: { icon: CalendarCheck, className: "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200" },
  UPCOMING: { icon: CalendarClock, className: "bg-sky-50 text-sky-900 ring-1 ring-sky-200 ring-inset dark:bg-sky-500/10 dark:text-sky-200 dark:ring-sky-500/30" },
  LATER: { icon: null, className: "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200" },
}

/** The task's state in words with an icon; the tint only stands beside them. */
function StateBadge({ state }: { state: TnaTaskState }) {
  const look = STATE_LOOK[state] ?? STATE_LOOK.LATER
  const Icon = look.icon
  return (
    <span className={cn("inline-flex h-5 max-w-full items-center gap-1 rounded-md px-1.5 text-[11px] font-medium whitespace-nowrap", look.className)}>
      {Icon ? <Icon className="size-3 shrink-0" aria-hidden /> : null}
      <span className="truncate">{TNA_TASK_STATE_LABELS[state] ?? state}</span>
    </span>
  )
}

function whenOf(task: DashboardTnaTask) {
  if (task.state === "OVERDUE") return `${task.daysLate} day${task.daysLate === 1 ? "" : "s"} late`
  if (task.state === "TODAY") return "Today"
  return task.daysLeft === 1 ? "Tomorrow" : `In ${task.daysLeft} days`
}

const COLUMNS: ColumnDef<DashboardTnaTask>[] = [
  { id: "state", header: "Status", cell: ({ row }) => <StateBadge state={row.original.state} /> },
  { id: "task", header: "Task", cell: ({ row }) => <TwoLines strong top={row.original.taskName || "-"} bottom={whenOf(row.original)} /> },
  { id: "planned", header: rightHeader("Planned"), cell: ({ row }) => <TwoLines align="right" top={formatDay(row.original.plannedDate)} /> },
  {
    id: "job",
    header: "Job",
    cell: ({ row }) => <TwoLines top={row.original.jobNo || "-"} bottom={[row.original.buyerName, row.original.styleNos].filter(Boolean).join(" · ") || "-"} />,
  },
  { id: "company", header: "Company", cell: ({ row }) => <TwoLines top={row.original.companyName || "-"} /> },
  { id: "ship", header: rightHeader("Ship date"), cell: ({ row }) => <TwoLines align="right" top={formatDay(row.original.shipDate)} /> },
]

const COLUMN_CLASS_NAMES = Object.fromEntries(COLUMNS.map((column) => [column.id as string, CELL_CLASS]))

/** A count tile that filters the list to its state (pressed while it is the filter). */
function StateTile({ label, value, detail, pressed, alert, onClick }: { label: string; value: number; detail: string; pressed: boolean; alert?: boolean; onClick: () => void }) {
  return (
    <Card className={cn(TILE_CLASS, "min-w-0", pressed && "ring-2 ring-slate-900 dark:ring-slate-100")}>
      <button type="button" aria-pressed={pressed} onClick={onClick} className="h-full w-full rounded-xl text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
        <CardContent className="space-y-0.5 p-3">
          <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className={cn("text-lg font-semibold tabular-nums text-slate-950 dark:text-slate-50", alert && value > 0 && "text-red-700 dark:text-red-300")}>{value}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{detail}</p>
        </CardContent>
      </button>
    </Card>
  )
}

/** M-22 TNA Tasks: every TNA task not done of the open jobs, missed / today / upcoming / later, with the counts. */
export function TnaTasksReport({ ctx, header, filters, onFiltersChange, onAuthFailure, refreshVersion, onRefresh, loaders, picked, onPick }: ReportProps) {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const query = useReportQuery(filters, KEYS)
  const requestKey = JSON.stringify([ctx.organizationId, query, page, limit, refreshVersion])
  const load = useCallback(() => fetchTnaTasks(ctx, { page, limit, filters: query }), [ctx, limit, page, query])
  const { data, loading, error } = useDashboardLoad(true, requestKey, load, "Unable to load the TNA tasks.", onAuthFailure)
  const exporter = useReportExport(ctx, "tna-tasks", query, onAuthFailure)
  const rows = data?.items ?? []
  const meta = data?.meta
  const counts = data?.metaData

  function changeFilters(next: DashboardFilterValues) {
    onFiltersChange(next)
    setPage(1)
  }

  function toggleState(state: TnaTaskState | "") {
    changeFilters({ ...filters, taskState: filters.taskState === state ? "" : state })
  }

  const days = counts?.upcomingDays ?? 7
  const stateLabel = filters.taskState ? TNA_TASK_STATE_LABELS[filters.taskState as TnaTaskState]?.toLowerCase() : "open"

  return (
    <ReportFrame
      header={header()}
      title="TNA Tasks"
      summary={loading ? "Loading..." : `${meta?.total ?? 0} ${stateLabel} task${meta?.total === 1 ? "" : "s"} · Print prints this page; Export Excel has every task`}
      disabled={loading || rows.length === 0}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run("tna-tasks")}
      error={error}
      onRetry={onRefresh}
      filters={
        <DashboardFilters
          idPrefix="tnaTasks"
          fields={["taskState", "upcomingDays", "companyId", "buyerId", "merchandiserTeamId", "jobNo", "taskName"]}
          filters={filters}
          loaders={loaders}
          picked={picked}
          onPick={onPick}
          onFilterChange={changeFilters}
          onReset={() => changeFilters(EMPTY_DASHBOARD_FILTERS)}
        />
      }
    >
      {counts ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
          <StateTile label="Missed" value={counts.overdue} detail="Planned date passed, not done" alert pressed={filters.taskState === "OVERDUE"} onClick={() => toggleState("OVERDUE")} />
          <StateTile label="Today" value={counts.today} detail="Planned for today" pressed={filters.taskState === "TODAY"} onClick={() => toggleState("TODAY")} />
          <StateTile label="Upcoming" value={counts.upcoming} detail={`In the next ${days} days`} pressed={filters.taskState === "UPCOMING"} onClick={() => toggleState("UPCOMING")} />
          <StateTile label="Every open task" value={counts.open} detail="Not done, on open jobs" pressed={!filters.taskState} onClick={() => toggleState("")} />
        </div>
      ) : null}
      <AppDataSection
        data={rows}
        columns={COLUMNS}
        loading={loading}
        pageSummary={pageSummaryOf(meta, "tasks")}
        page={page}
        totalPages={meta?.totalPages ?? 1}
        pageSize={limit}
        pageSizeOptions={[10, 25, 50, 100]}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        getRowId={(row) => row.tnaDetailId}
        columnClassNames={COLUMN_CLASS_NAMES}
        emptyState={<LcEmptyState icon={<ListTodo className="size-5" />} title="No TNA task found" description="No open TNA task matches these filters." />}
        renderMobileItem={(row) => (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.taskName || "-"}</p>
              <StateBadge state={row.state} />
            </div>
            <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">{[row.jobNo, row.buyerName, row.styleNos].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Planned {formatDay(row.plannedDate)} · {whenOf(row)}
              {row.companyName ? ` · ${row.companyName}` : ""}
            </p>
          </article>
        )}
      />
    </ReportFrame>
  )
}
