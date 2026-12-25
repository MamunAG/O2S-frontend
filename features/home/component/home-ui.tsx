"use client"

import Link from "@/components/app-link"
import { useState, type ReactNode } from "react"
import { AlertTriangle, ArrowRight, BarChart3, RotateCw, Table2, type LucideIcon } from "lucide-react"

import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { ChartConfig } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

import type { SectionLoad } from "../use-section-loads"

export const HOME_CARD_CLASS =
  "gap-0 border-slate-200/70 bg-white/85 py-0 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// The dataviz palette's first two categorical slots (validated light and dark). Slot 2 sits below 3:1 on the light
// surface, so every two-series chart keeps its legend and a table view (ChartOrTable).
export const SERIES_1 = { light: "#257de0", dark: "#338ced" }
export const SERIES_2 = { light: "#f47230", dark: "#e76624" }

export const oneSeries = (key: string, label: string) => ({ [key]: { label, theme: SERIES_1 } }) satisfies ChartConfig
export const twoSeries = (first: [string, string], second: [string, string]) =>
  ({
    [first[0]]: { label: first[1], theme: SERIES_1 },
    [second[0]]: { label: second[1], theme: SERIES_2 },
  }) satisfies ChartConfig

/** The 2px surface gap between touching marks: a stroke in the card's own colour. */
export const BAR_GAP_CLASS = "[&_.recharts-bar-rectangle_path]:stroke-white dark:[&_.recharts-bar-rectangle_path]:stroke-slate-950"

export const TH_CLASS = "h-7 px-2 text-left text-[11px] font-medium text-slate-500 dark:text-slate-400"
export const TD_CLASS = "h-7 px-2 text-xs tabular-nums text-slate-700 dark:text-slate-200"

/** A text link to a screen, shown only when the user may open it. */
export function OpenLink({ href, label = "Open", canOpen }: { href?: string; label?: string; canOpen: (href: string) => boolean }) {
  if (!href || !canOpen(href)) return null
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-300"
    >
      {label}
      <ArrowRight className="size-3" aria-hidden />
    </Link>
  )
}

/** A home card: an icon, a title and a one-line note, an action on the right, the body. */
export function HomeCard({
  title,
  note,
  icon: Icon,
  iconClassName,
  action,
  className,
  bodyClassName,
  children,
}: {
  title: string
  note?: string
  icon?: LucideIcon
  iconClassName?: string
  action?: ReactNode
  className?: string
  bodyClassName?: string
  children: ReactNode
}) {
  return (
    <Card className={cn(HOME_CARD_CLASS, "min-w-0", className)}>
      <CardContent className={cn("flex h-full min-w-0 flex-col gap-3 p-3 sm:p-4", bodyClassName)}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2">
            {Icon ? (
              <span
                className={cn(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ring-1",
                  iconClassName ?? "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
              </span>
            ) : null}
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
              {note ? <p className="text-[11px] leading-4 text-slate-500 dark:text-slate-400">{note}</p> : null}
            </div>
          </div>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

export function EmptyNote({ text, className }: { text: string; className?: string }) {
  return (
    <p
      className={cn(
        "flex min-h-24 items-center justify-center rounded-lg border border-dashed border-slate-200 px-3 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400",
        className,
      )}
    >
      {text}
    </p>
  )
}

/** A card's own failure: the message and Try again (only this card loads again). */
export function SectionFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-24 flex-col items-center justify-center gap-2 text-center">
      <p className="flex items-center gap-1 text-xs text-red-700 dark:text-red-300">
        <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
        <span>{message}</span>
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-6 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
      >
        <RotateCw className="size-3" aria-hidden />
        Try again
      </button>
    </div>
  )
}

/**
 * A card's body from its own call: a skeleton until the first answer, its error with Try again, else the content (dimmed
 * while the next answer loads, so the last one stays readable).
 */
export function SectionBody<T>({
  state,
  onRetry,
  skeleton = "h-40",
  children,
}: {
  state: SectionLoad<T>
  onRetry: () => void
  skeleton?: string
  children: (data: T) => ReactNode
}) {
  if (state.error) return <SectionFailure message={state.error} onRetry={onRetry} />
  if (!state.data) return <Skeleton className={cn("w-full rounded-lg", skeleton)} />
  return (
    <div aria-busy={state.loading} className={cn("min-w-0 space-y-3 transition-opacity", state.loading && "opacity-60")}>
      {children(state.data)}
    </div>
  )
}

/** A headline figure: its label, the number, a line under it; a link when the screen can be opened. */
export function StatTile({
  label,
  value,
  detail,
  alert,
  href,
  canOpen,
  className,
}: {
  label: string
  value: ReactNode
  detail?: ReactNode
  /** The figure needs action: an icon and red text say so (never colour alone). */
  alert?: boolean
  href?: string
  canOpen?: (href: string) => boolean
  className?: string
}) {
  const body = (
    <>
      <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="truncate text-xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">{value}</p>
      {detail ? (
        <p
          className={cn(
            "flex min-w-0 items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400",
            alert && "font-medium text-red-700 dark:text-red-300",
          )}
        >
          {alert ? <AlertTriangle className="size-3 shrink-0" aria-hidden /> : null}
          <span className="truncate">{detail}</span>
        </p>
      ) : null}
    </>
  )
  const boxClass = cn(
    "block min-w-0 rounded-lg border border-slate-200/70 bg-white/70 p-2.5 dark:border-white/10 dark:bg-white/[0.03]",
    className,
  )
  return href && canOpen?.(href) ? (
    <Link href={href} className={cn(boxClass, "transition hover:border-blue-300 hover:bg-blue-50/40 dark:hover:border-blue-400/30 dark:hover:bg-blue-500/5")}>
      {body}
    </Link>
  ) : (
    <div className={boxClass}>{body}</div>
  )
}

export type BarListRow = { key: string; label: string; value: number; detail?: string }

/**
 * Magnitudes as a ranked list: one hue (slot 1), the label and the number in text beside every bar, so the bar is never
 * the only cue. Bars start at the same baseline and are scaled to the largest row.
 */
export function BarList({
  rows,
  format = (value) => String(value),
  empty = "Nothing yet.",
}: {
  rows: BarListRow[]
  format?: (value: number) => string
  empty?: string
}) {
  if (rows.length === 0) return <EmptyNote text={empty} className="min-h-16" />
  const max = Math.max(...rows.map((row) => row.value), 1)
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => (
        <li key={row.key} className="min-w-0">
          <div className="flex min-w-0 items-baseline justify-between gap-2 text-xs">
            <span className="truncate text-slate-700 dark:text-slate-200" title={row.label}>
              {row.label}
            </span>
            <span className="shrink-0 font-medium text-slate-900 tabular-nums dark:text-slate-50">
              {format(row.value)}
              {row.detail ? <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">{row.detail}</span> : null}
            </span>
          </div>
          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="presentation">
            <div
              className="h-full rounded-full bg-[#257de0] dark:bg-[#338ced]"
              style={{ width: `${row.value > 0 ? Math.max(2, (row.value / max) * 100) : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** A chart with its table view one click away (the dataviz rule: identity never by colour alone, numbers readable). */
export function ChartOrTable({ chart, table, label }: { chart: ReactNode; table: ReactNode; label: string }) {
  const [view, setView] = useState<"chart" | "table">("chart")
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex justify-end">
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-white/10" role="group" aria-label={`${label}: chart or table`}>
          {(
            [
              ["chart", "Chart", BarChart3],
              ["table", "Table", Table2],
            ] as const
          ).map(([id, text, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={cn(
                "inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[10px] font-medium text-slate-500 transition dark:text-slate-400",
                view === id && "bg-slate-900 text-white dark:bg-white dark:text-slate-900",
              )}
            >
              <Icon className="size-3" aria-hidden />
              {text}
            </button>
          ))}
        </div>
      </div>
      {view === "chart" ? chart : table}
    </div>
  )
}

export type MiniColumn = AppGridColumn & { label: string; align?: "right" }

/** A small read-only table (R28: its columns resize, widths kept per grid id). */
export function MiniTable<T>({
  gridId,
  columns,
  rows,
  rowKey,
  cell,
  className,
}: {
  gridId: string
  columns: MiniColumn[]
  rows: T[]
  rowKey: (row: T) => string
  cell: (row: T, column: string) => ReactNode
  className?: string
}) {
  return (
    <div className={cn("min-w-0 overflow-auto rounded-lg border border-slate-200/70 dark:border-white/10", className)}>
      <AppGridTable gridId={gridId} columns={columns} className="w-full">
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900">
          <tr>
            {columns.map((column) => (
              <AppGridTh key={column.id} column={column.id} className={cn(TH_CLASS, column.align === "right" && "text-right")}>
                {column.label}
              </AppGridTh>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-t border-slate-100 dark:border-white/5">
              {columns.map((column) => (
                <td key={column.id} className={cn(TD_CLASS, column.align === "right" && "text-right")}>
                  {cell(row, column.id)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </AppGridTable>
    </div>
  )
}
