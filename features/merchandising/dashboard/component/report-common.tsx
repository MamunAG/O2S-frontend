"use client"

import { useMemo, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { AppReportToolbar } from "@/components/app-report-toolbar"
import { Card, CardContent } from "@/components/ui/card"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { errorMessage } from "@/features/merchandising/payments/use-payment-documents"
import { cn } from "@/lib/utils"

import { downloadDashboardReport, saveBlob, type ApiContext, type DashboardReport } from "../dashboard.api"
import { todayValue, type DashboardFilterValues } from "../dashboard.types"
import type { AppComboboxOption } from "@/components/app-combobox"
import type { ModuleHeroHeadline } from "@/components/module-hero"

import type { DashboardLoaders, DashboardLookupKey, DashboardPicked } from "./dashboard-filters"

// Inline-size containment: one-line text and the tables never widen the page on a phone (R25).
export const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"
export const TILE_CLASS = "gap-0 border-slate-200/70 bg-white/85 py-0 shadow-sm dark:border-white/10 dark:bg-slate-950/75"
export const CELL_CLASS = "h-8 py-1"

/** What every report tab gets from the workspace. */
export type ReportProps = {
  ctx: ApiContext
  /** The page's hero with the tab row, shown under the toolbar; the Overview passes its headline figures. */
  header: (headlines?: ModuleHeroHeadline[]) => ReactNode
  filters: DashboardFilterValues
  onFiltersChange: (next: DashboardFilterValues) => void
  onAuthFailure: (message: string) => boolean
  /** Bumped by the header's Refresh. */
  refreshVersion: number
  onRefresh: () => void
  loaders: DashboardLoaders
  picked: DashboardPicked
  onPick: (key: DashboardLookupKey, option: AppComboboxOption | null) => void
}

/** The report's Export Excel: the API's .xlsx of the report's filters (every row), named by the page and today's date. */
export function useReportExport(ctx: ApiContext, report: DashboardReport, filters: Partial<DashboardFilterValues>, onAuthFailure: (message: string) => boolean) {
  const [exporting, setExporting] = useState(false)
  async function run(fileName: string) {
    setExporting(true)
    try {
      const blob = await downloadDashboardReport(ctx, report, filters)
      saveBlob(blob, `${fileName}-${todayValue()}.xlsx`)
      toast.success("The report was exported.")
    } catch (caught) {
      const message = errorMessage(caught, "The report could not be exported.")
      if (!onAuthFailure(message)) toast.error(message)
    } finally {
      setExporting(false)
    }
  }
  return { exporting, run }
}

/**
 * A report tab: R20's toolbar first in the page's scroll area (sticky), then the header, the filters and the report.
 * Everything from `children` on is the printable `app-print-area`; `title` prints above it in place of the header.
 * Without `onExportExcel` (the Overview, the module's home page) there is no toolbar.
 */
export function ReportFrame({
  header,
  summary,
  disabled = false,
  exporting = false,
  onExportExcel,
  filters,
  title,
  error,
  onRetry,
  landscape = false,
  children,
}: {
  header: ReactNode
  summary?: ReactNode
  disabled?: boolean
  exporting?: boolean
  onExportExcel?: () => void
  filters?: ReactNode
  title: string
  error?: string
  onRetry: () => void
  /** A wide report (a column per task or month) prints across the page. */
  landscape?: boolean
  children: ReactNode
}) {
  return (
    <>
      {landscape ? <style>{"@media print { @page { size: landscape } }"}</style> : null}
      {onExportExcel ? (
        <AppReportToolbar
          className="px-2 sm:px-3 lg:px-4"
          summary={summary}
          disabled={disabled}
          exporting={exporting}
          onExportExcel={onExportExcel}
          onPrint={() => window.print()}
        />
      ) : null}
      <div className={PAGE_CLASS}>
        <div className="space-y-3 print:hidden">{header}</div>
        {filters ? (
          <Card className={cn(TILE_CLASS, "print:hidden")}>
            <CardContent className="px-3 py-2 sm:px-4">{filters}</CardContent>
          </Card>
        ) : null}
        {error ? (
          <LcEmptyState title={`Unable to load the ${title.toLowerCase()}`} description={error} actionLabel="Try again" onAction={onRetry} />
        ) : (
          <div className="app-print-area min-w-0 space-y-3">
            <h2 className="hidden text-base font-semibold print:block">{title}</h2>
            {children}
          </div>
        )}
      </div>
    </>
  )
}

/** A small figure tile: a label, one number, an optional line under it. */
export function FigureTile({ label, value, detail, tone }: { label: string; value: ReactNode; detail?: ReactNode; tone?: "alert" }) {
  return (
    <Card className={cn(TILE_CLASS, "min-w-0")}>
      <CardContent className="space-y-0.5 p-3">
        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className={cn("text-lg font-semibold text-slate-950 dark:text-slate-50", tone === "alert" && "text-red-700 dark:text-red-300")}>{value}</p>
        {detail ? <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{detail}</div> : null}
      </CardContent>
    </Card>
  )
}

/** Two lines in a cell: the main text and a muted one under it. */
export function TwoLines({ top, bottom, align = "left", strong = false }: { top: ReactNode; bottom?: ReactNode; align?: "left" | "right"; strong?: boolean }) {
  return (
    <div className={cn("min-w-0", align === "right" && "text-right")}>
      <p className={cn("truncate text-xs tabular-nums text-slate-700 dark:text-slate-200", strong && "font-semibold text-slate-950 dark:text-slate-50")}>{top}</p>
      {bottom ? <p className="truncate text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{bottom}</p> : null}
    </div>
  )
}

/** A right-aligned column heading (number columns). */
export function rightHeader(text: string) {
  function RightHeader() {
    return <span className="block text-right">{text}</span>
  }
  return RightHeader
}

/** "Showing 1-25 of 130" for the pager. */
export function pageSummaryOf(meta: { total: number; page: number; limit: number } | null | undefined, noun: string) {
  if (!meta || meta.total === 0) return `No ${noun} found`
  const start = (meta.page - 1) * meta.limit + 1
  const end = Math.min(meta.page * meta.limit, meta.total)
  return `Showing ${start}-${end} of ${meta.total}`
}

/**
 * The filters a report sends, stable while they are the same (a new object only when one of them changes), so the
 * loader's memo and the request key follow the values, not the parent's object.
 */
export function useReportQuery(filters: DashboardFilterValues, keys: Array<keyof DashboardFilterValues>) {
  const queryKey = JSON.stringify(keys.map((key) => [key, filters[key]]))
  return useMemo(() => Object.fromEntries(JSON.parse(queryKey) as Array<[string, string]>) as Partial<DashboardFilterValues>, [queryKey])
}
