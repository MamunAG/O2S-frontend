"use client"

import type { ReactNode } from "react"
import { Ban, CircleCheck, FileLock2, Loader2, RotateCcw, ScrollText } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import { formatDay, formatMoney, todayValue, type LcAmendment } from "../export-lc.types"

// Pieces the three L/C pages share (Export LCs, Back to Back LCs; the badge also on Proforma Invoices).

const STATUS_CLASS: Record<string, string> = {
  DRAFT: "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
  OPEN: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  OPENED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  CLOSED: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-200",
  CANCELLED: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-200",
}

const STATUS_LABELS: Record<string, string> = { DRAFT: "Draft", OPEN: "Open", OPENED: "Opened", CLOSED: "Closed", CANCELLED: "Cancelled" }

export function LcStatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const value = status || "DRAFT"
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_CLASS[value] ?? STATUS_CLASS.DRAFT, className)}>
      {STATUS_LABELS[value] ?? value}
    </Badge>
  )
}

export function LcEmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  icon?: ReactNode
}) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        {icon ?? <ScrollText className="size-5" />}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
      {onAction && actionLabel ? (
        <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

const TD_CLASS = "px-2 py-1.5 align-top text-xs text-slate-700 dark:text-slate-200"

const AMENDMENT_COLUMNS: AppGridColumn[] = [
  { id: "no", width: 56 },
  { id: "date", width: 110 },
  { id: "reason", width: 220 },
  { id: "changes", width: 360 },
  { id: "value", width: 170 },
  { id: "by", width: 170 },
]

/** The L/C's amendments, newest first (read only). */
export function LcAmendmentsTable({ gridId, amendments }: { gridId: string; amendments: LcAmendment[] }) {
  if (amendments.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
        No amendments yet.
      </p>
    )
  }
  const rows = [...amendments].sort((a, b) => b.amendmentNo - a.amendmentNo)
  return (
    <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
      <AppGridTable gridId={gridId} columns={AMENDMENT_COLUMNS} className="text-left text-xs">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
          <tr>
            <AppGridTh column="no" className="px-2 py-2 text-center">No</AppGridTh>
            <AppGridTh column="date" className="px-2 py-2">Date</AppGridTh>
            <AppGridTh column="reason" className="px-2 py-2">Reason</AppGridTh>
            <AppGridTh column="changes" className="px-2 py-2">Changes</AppGridTh>
            <AppGridTh column="value" className="px-2 py-2 text-right">Value (before → after)</AppGridTh>
            <AppGridTh column="by" className="px-2 py-2">Entered</AppGridTh>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
          {rows.map((row) => (
            <tr key={row.id} className="bg-white dark:bg-transparent">
              <td className={cn(TD_CLASS, "text-center font-semibold")}>{row.amendmentNo}</td>
              <td className={TD_CLASS}>{formatDay(row.amendmentDate)}</td>
              <td className={cn(TD_CLASS, "wrap-break-word whitespace-pre-wrap")}>{row.reason || "-"}</td>
              <td className={cn(TD_CLASS, "wrap-break-word whitespace-pre-wrap text-slate-600 dark:text-slate-300")}>{row.changes || "No change in the terms."}</td>
              <td className={cn(TD_CLASS, "text-right tabular-nums")}>
                {row.previousValue === row.newValue ? formatMoney(row.newValue) : `${formatMoney(row.previousValue)} → ${formatMoney(row.newValue)}`}
              </td>
              <td className={TD_CLASS}>
                <p className="truncate font-medium">{row.createdByName || "-"}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatAuditDateTime(row.createdDate)}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </AppGridTable>
    </div>
  )
}

export type LcStepKind = "open" | "close" | "cancel" | "reopen"
export type LcStepValues = { date: string; reason: string }

export const emptyStepValues = (): LcStepValues => ({ date: todayValue(), reason: "" })

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

const STEP_ICONS: Record<LcStepKind, ReactNode> = {
  open: <CircleCheck className="size-4 sm:size-3.5" />,
  close: <FileLock2 className="size-4 sm:size-3.5" />,
  cancel: <Ban className="size-4 sm:size-3.5" />,
  reopen: <RotateCcw className="size-4 sm:size-3.5" />,
}

/**
 * A status step of an L/C, controlled by the workspace: open / close with the day (today unless changed, never in the
 * future), cancel with the reason, reopen with nothing. `texts` gives the page's own title, description and button.
 */
export function LcStepDialog({
  step,
  texts,
  values,
  working,
  error,
  onValuesChange,
  onOpenChange,
  onConfirm,
}: {
  step: LcStepKind | null
  texts: { title: string; description: string; button: string }
  values: LcStepValues
  working: boolean
  error: string
  onValuesChange: (values: LcStepValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const ready = step === "cancel" ? values.reason.trim() !== "" : true
  const withDate = step === "open" || step === "close"

  return (
    <Dialog open={step != null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto rounded-xl p-0 sm:max-w-lg">
        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{texts.title}</DialogTitle>
              <DialogDescription>{texts.description}</DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          {withDate || step === "cancel" ? (
            <div className="space-y-2 px-6 py-3">
              {withDate ? (
                <div className={FIELD_CLASS}>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {step === "open" ? "Opened On" : "Closed On"}
                  </label>
                  <AppDatePicker
                    value={values.date}
                    max={todayValue()}
                    required
                    onValueChange={(date) => onValuesChange({ ...values, date })}
                    className={INPUT_CLASS}
                  />
                </div>
              ) : null}
              {step === "cancel" ? (
                <div className={FIELD_CLASS}>
                  <label htmlFor="lc-cancel-reason" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Reason <span className="text-red-500">*</span>
                  </label>
                  <Textarea
                    id="lc-cancel-reason"
                    rows={3}
                    maxLength={1000}
                    value={values.reason}
                    onChange={(event) => onValuesChange({ ...values, reason: event.target.value })}
                    className="text-xs"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button type="submit" variant={step === "cancel" ? "destructive" : "default"} disabled={!ready || working} className={MAIN_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : step ? STEP_ICONS[step] : null}
                {texts.button}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
