"use client"

import { forwardRef, type ReactNode } from "react"
import { BadgeCheck, CircleCheck, Download, FilePen, FileText, Loader2, Pencil, ScrollText, Undo2 } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDatePicker } from "@/components/app-date-picker"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_BORDERED_CLASS,
} from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LcFileField } from "@/features/merchandising/export-lcs/component/lc-common"
import { formatDay, formatMoney, formatQty, todayValue } from "@/features/merchandising/work-orders/work-order.types"
import { cn } from "@/lib/utils"

import type { JobAmendmentEditValues } from "../job.api"
import type { JobAmendmentFormFields, JobAmendmentLineRecord, JobAmendmentRecord, JobFile, JobRecord, JobTrackedChanges } from "../job.types"

// M-13 in Job Entry: the order confirmation, how a change of a confirmed job is saved (amendment or correction), and the
// history of those changes. The workspace holds the state; these pieces only show it.

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const LABEL_CLASS = "block text-xs font-semibold text-slate-700 dark:text-slate-300"
const TD_CLASS = "px-2 py-1.5 align-top text-xs text-slate-700 dark:text-slate-200"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const FILE_HINT = "বায়ারের অ্যামেন্ডমেন্ট (ইমেইল, PDF বা স্ক্যান) যুক্ত করুন, সর্বোচ্চ ২০ MB। ঐচ্ছিক।"

export type JobFileHandlers = {
  onUploadFile: (file: File) => Promise<JobFile>
  onDownloadFile: (file: JobFile) => void
}

export function JobConfirmedBadge({ job, className }: { job: Pick<JobRecord, "isConfirmed" | "amendmentNo">; className?: string }) {
  if (!job.isConfirmed) {
    return (
      <Badge variant="outline" className={cn("rounded-full border-slate-200 bg-slate-50 px-2 py-0 text-[11px] text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300", className)}>
        Not confirmed
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className={cn("rounded-full border-emerald-200 bg-emerald-50 px-2 py-0 text-[11px] text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200", className)}>
      Confirmed{job.amendmentNo ? ` · Amd ${job.amendmentNo}` : ""}
    </Badge>
  )
}

function EntryBadge({ row }: { row: JobAmendmentRecord }) {
  return row.entryType === "CORRECTION" ? (
    <Badge variant="outline" className="rounded-full border-sky-200 bg-sky-50 px-2 py-0 text-[11px] text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-200">
      Correction
    </Badge>
  ) : (
    <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 px-2 py-0 text-[11px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
      Amendment {row.amendmentNo}
    </Badge>
  )
}

const CHANGE_LABELS: Record<string, string> = { ADDED: "Added", REMOVED: "Removed", CHANGED: "Changed" }

function beforeAfter(before: string, after: string) {
  return before === after ? after : `${before} → ${after}`
}

/** One line of a history row: what it is, then its values before → after (only those that changed for CHANGED). */
function AmendmentLine({ line }: { line: JobAmendmentLineRecord }) {
  const name = [line.poNo, line.styleNo, line.colorName, line.sizeName].filter(Boolean).join(" / ")
  const parts: string[] = []
  const qty = (v?: number | null) => (v == null ? "-" : formatQty(v))
  const money = (v?: number | null) => (v == null ? "-" : formatMoney(v))
  const day = (v?: string | null) => (v ? formatDay(v) : "-")
  if (line.changeType === "CHANGED") {
    if (line.previousQuantity !== line.newQuantity) parts.push(`Qty ${beforeAfter(qty(line.previousQuantity), qty(line.newQuantity))}`)
    if (line.previousFob !== line.newFob) parts.push(`FOB ${beforeAfter(money(line.previousFob), money(line.newFob))}`)
    if (line.previousCmPerDzn !== line.newCmPerDzn) parts.push(`CM ${beforeAfter(money(line.previousCmPerDzn), money(line.newCmPerDzn))}`)
    if ((line.previousDeliveryDate ?? "").slice(0, 10) !== (line.newDeliveryDate ?? "").slice(0, 10)) {
      parts.push(`Delivery ${beforeAfter(day(line.previousDeliveryDate), day(line.newDeliveryDate))}`)
    }
  } else {
    const added = line.changeType === "ADDED"
    parts.push(`Qty ${qty(added ? line.newQuantity : line.previousQuantity)}`)
    parts.push(`FOB ${money(added ? line.newFob : line.previousFob)}`)
    parts.push(`Delivery ${day(added ? line.newDeliveryDate : line.previousDeliveryDate)}`)
  }
  return (
    <li className="wrap-break-word">
      <span
        className={cn(
          "mr-1 font-semibold",
          line.changeType === "ADDED" && "text-emerald-700 dark:text-emerald-300",
          line.changeType === "REMOVED" && "text-red-700 dark:text-red-300",
        )}
      >
        {CHANGE_LABELS[line.changeType] ?? line.changeType}:
      </span>
      {name} — {parts.join(", ")}
    </li>
  )
}

const HISTORY_COLUMNS: AppGridColumn[] = [
  { id: "entry", width: 120 },
  { id: "date", width: 100 },
  { id: "reason", width: 200 },
  { id: "changes", width: 380 },
  { id: "qty", width: 130 },
  { id: "value", width: 170 },
  { id: "buyer", width: 210 },
  { id: "by", width: 180 },
]

/** The job's amendments and corrections, newest first (as the API answers them). */
export function JobAmendmentsTable({
  amendments,
  onEdit,
  onDownloadFile,
}: {
  amendments: JobAmendmentRecord[]
  onEdit?: (row: JobAmendmentRecord) => void
  onDownloadFile: (file: JobFile) => void
}) {
  if (amendments.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
        No amendments yet.
      </p>
    )
  }
  const columns = onEdit ? [...HISTORY_COLUMNS, { id: "actions", width: 36, resizable: false }] : HISTORY_COLUMNS
  const pinned = "sticky right-0 z-10 border-l border-slate-200/70 dark:border-white/10"
  return (
    <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
      <AppGridTable gridId="job-amendments" columns={columns} className="text-left text-xs">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
          <tr>
            <AppGridTh column="entry" className="px-2 py-2">Entry</AppGridTh>
            <AppGridTh column="date" className="px-2 py-2">Date</AppGridTh>
            <AppGridTh column="reason" className="px-2 py-2">Reason</AppGridTh>
            <AppGridTh column="changes" className="px-2 py-2">Changes</AppGridTh>
            <AppGridTh column="qty" className="px-2 py-2 text-right">Qty (before → after)</AppGridTh>
            <AppGridTh column="value" className="px-2 py-2 text-right">Value (before → after)</AppGridTh>
            <AppGridTh column="buyer" className="px-2 py-2">Buyer Reference / Confirmation</AppGridTh>
            <AppGridTh column="by" className="px-2 py-2">Entered</AppGridTh>
            {onEdit ? (
              <AppGridTh column="actions" className={cn("w-8 bg-slate-50 px-0.5 py-2 dark:bg-slate-900", pinned)}>
                <span className="sr-only">Actions</span>
              </AppGridTh>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
          {amendments.map((row) => {
            const file = row.fileAttachmentId ? { id: row.fileAttachmentId, name: row.fileName || "Buyer's file" } : null
            const correction = row.entryType === "CORRECTION"
            return (
              <tr key={row.id} className="bg-white dark:bg-slate-950">
                <td className={TD_CLASS}>
                  <EntryBadge row={row} />
                </td>
                <td className={TD_CLASS}>{formatDay(row.amendmentDate)}</td>
                <td className={cn(TD_CLASS, "wrap-break-word whitespace-pre-wrap")}>{row.reason || "-"}</td>
                <td className={cn(TD_CLASS, "text-slate-600 dark:text-slate-300")}>
                  <p className="wrap-break-word font-medium text-slate-700 dark:text-slate-200">{row.changes || "-"}</p>
                  {row.lines?.length ? (
                    <ul className="mt-0.5 space-y-0.5 text-[11px]">
                      {row.lines.map((line) => (
                        <AmendmentLine key={line.id} line={line} />
                      ))}
                    </ul>
                  ) : null}
                </td>
                <td className={cn(TD_CLASS, "text-right tabular-nums")}>
                  {beforeAfter(formatQty(row.previousQuantity), formatQty(row.newQuantity))}
                </td>
                <td className={cn(TD_CLASS, "text-right tabular-nums")}>
                  {beforeAfter(formatMoney(row.previousValue), formatMoney(row.newValue))}
                </td>
                <td className={TD_CLASS}>
                  {correction ? (
                    "-"
                  ) : (
                    <>
                      <p className="truncate" title={row.buyerReference ?? undefined}>{row.buyerReference || "-"}</p>
                      {row.isBuyerConfirmed ? (
                        <p className="truncate text-[11px] text-emerald-700 dark:text-emerald-300">
                          Confirmed {formatDay(row.buyerConfirmedDate)}
                          {row.buyerConfirmedByName ? ` · ${row.buyerConfirmedByName}` : ""}
                        </p>
                      ) : (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">Buyer confirmation pending</p>
                      )}
                      {file ? (
                        <button
                          type="button"
                          className="inline-flex max-w-full min-w-0 items-center gap-1 text-left text-[11px] text-blue-700 hover:underline dark:text-blue-300"
                          title={`Download ${file.name}`}
                          onClick={() => onDownloadFile(file)}
                        >
                          <Download className="size-3 shrink-0" />
                          <span className="truncate">{file.name}</span>
                        </button>
                      ) : null}
                    </>
                  )}
                </td>
                <td className={TD_CLASS}>
                  <p className="truncate font-medium">{row.createdByName || "-"}</p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatAuditDateTime(row.createdDate)}</p>
                  {row.updatedDate ? (
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title="Edited afterwards">
                      Edited: {row.updatedByName || "-"} · {formatAuditDateTime(row.updatedDate)}
                    </p>
                  ) : null}
                </td>
                {onEdit ? (
                  <td className={cn("w-8 bg-white px-0.5 py-1 align-top dark:bg-slate-950", pinned)}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-7 rounded-md"
                      title={correction ? "Edit this correction's reason" : "Edit this amendment's reason, date, reference, file or buyer confirmation"}
                      onClick={() => onEdit(row)}
                    >
                      <Pencil className="size-3.5" />
                      <span className="sr-only">Edit</span>
                    </Button>
                  </td>
                ) : null}
              </tr>
            )
          })}
        </tbody>
      </AppGridTable>
    </div>
  )
}

/** An amendment's buyer fields: date, reference, file and the buyer's written confirmation (date / by). */
function BuyerFields({
  values,
  onChange,
  onUploadFile,
  onDownloadFile,
  dateRequired = false,
}: {
  values: Pick<JobAmendmentFormFields, "date" | "buyerReference" | "file" | "buyerConfirmedDate" | "buyerConfirmedByName">
  onChange: (patch: Partial<JobAmendmentFormFields>) => void
  dateRequired?: boolean
} & JobFileHandlers) {
  return (
    <>
      <div className={FIELD_CLASS}>
        <label className={LABEL_CLASS}>Amendment Date</label>
        <AppDatePicker
          value={values.date}
          max={todayValue()}
          required={dateRequired}
          placeholder="Today"
          onValueChange={(date) => onChange({ date })}
          className={INPUT_CLASS}
        />
      </div>
      <div className={FIELD_CLASS}>
        <label className={LABEL_CLASS}>Buyer Reference</label>
        <Input
          value={values.buyerReference}
          maxLength={100}
          placeholder="e.g. the buyer's mail subject or revision no."
          onChange={(event) => onChange({ buyerReference: event.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div className={FIELD_CLASS}>
        <label className={LABEL_CLASS}>Buyer Confirmed On</label>
        <AppDatePicker
          value={values.buyerConfirmedDate}
          min={values.date || undefined}
          max={todayValue()}
          placeholder="Not yet"
          onValueChange={(buyerConfirmedDate) => onChange({ buyerConfirmedDate })}
          className={INPUT_CLASS}
        />
      </div>
      <div className={FIELD_CLASS}>
        <label className={LABEL_CLASS}>Buyer Confirmed By</label>
        <Input
          value={values.buyerConfirmedByName}
          maxLength={200}
          placeholder="Name at the buyer"
          onChange={(event) => onChange({ buyerConfirmedByName: event.target.value })}
          className={INPUT_CLASS}
        />
      </div>
      <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
        <label className={LABEL_CLASS}>Buyer&apos;s File</label>
        <LcFileField
          file={values.file}
          hint={FILE_HINT}
          onChange={(file) => onChange({ file })}
          onUploadFile={onUploadFile}
          onDownloadFile={onDownloadFile}
        />
      </div>
    </>
  )
}

/**
 * The editor's "Confirmation" section (edit mode): whether the buyer confirmed the order, Confirm / Unconfirm, while the
 * job is confirmed and the form changes a tracked value how that save is recorded, and the history.
 */
export const JobConfirmationCard = forwardRef<
  HTMLDivElement,
  {
    className?: string
    job: JobRecord
    changes: JobTrackedChanges | null
    amendment: JobAmendmentFormFields
    canUpdate: boolean
    working: boolean
    onAmendmentChange: (patch: Partial<JobAmendmentFormFields>) => void
    onConfirm: () => void
    onUnconfirm: () => void
    onEditAmendment: (row: JobAmendmentRecord) => void
  } & JobFileHandlers
>(function JobConfirmationCard(
  { className, job, changes, amendment, canUpdate, working, onAmendmentChange, onConfirm, onUnconfirm, onEditAmendment, onUploadFile, onDownloadFile },
  ref,
) {
  const history = job.amendments ?? []
  const correcting = amendment.entryType === "CORRECTION"
  const choice = (entryType: JobAmendmentFormFields["entryType"], label: string, icon: ReactNode) => (
    <Button
      type="button"
      size="sm"
      variant={amendment.entryType === entryType ? "default" : "outline"}
      aria-pressed={amendment.entryType === entryType}
      className={APP_FORM_SECTION_BUTTON_CLASS}
      onClick={() => onAmendmentChange({ entryType })}
    >
      {icon}
      {label}
    </Button>
  )

  return (
    <Card ref={ref} id="confirmation" className={cn(APP_FORM_SECTION_CARD_CLASS, className)}>
      <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
        <CardTitle className="flex flex-wrap items-center gap-2 text-sm">
          Confirmation &amp; Amendments
          <JobConfirmedBadge job={job} />
        </CardTitle>
        {canUpdate ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {job.isConfirmed ? (
              history.length === 0 ? (
                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={working} onClick={onUnconfirm}>
                  {working ? <Loader2 className="size-3 animate-spin" /> : <Undo2 className="size-3" />}
                  Unconfirm
                </Button>
              ) : null
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-emerald-500/60 text-emerald-700 dark:text-emerald-300")}
                disabled={working}
                onClick={onConfirm}
              >
                {working ? <Loader2 className="size-3 animate-spin" /> : <BadgeCheck className="size-3" />}
                Confirm order
              </Button>
            )}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-2 px-3 py-2 sm:px-4">
        {job.isConfirmed ? (
          <p className="text-xs text-slate-700 dark:text-slate-200">
            <CircleCheck className="mr-1 inline size-3.5 text-emerald-600" />
            Confirmed on {formatDay(job.confirmedDate)}
            {job.confirmedByName ? ` by ${job.confirmedByName}` : ""}
            {job.amendmentNo ? ` · amendment ${job.amendmentNo} of ${formatDay(job.lastAmendmentDate)}` : ""}
          </p>
        ) : (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            বায়ার অর্ডার কনফার্ম করার আগে জব যেকোনো সময় বদলানো যায়। Confirm order দিলে এরপর লাইনের Qty, FOB, CM, ডেলিভারি তারিখ, লাইন যোগ / বাদ বা
            ফ্যাক্টরি বদলালে সেটি অ্যামেন্ডমেন্ট বা সংশোধন হিসেবে ইতিহাসে থাকবে, আর বায়ার বদলানো যাবে না।
          </p>
        )}

        {job.isConfirmed && changes ? (
          <div
            className={cn(
              "space-y-1.5 rounded-lg border p-2",
              correcting ? "border-sky-200 bg-sky-50/50 dark:border-sky-400/30 dark:bg-sky-500/5" : "border-amber-200 bg-amber-50/50 dark:border-amber-400/30 dark:bg-amber-500/5",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {correcting ? `Save as a correction (stays at amendment ${job.amendmentNo ?? 0})` : `Save as amendment ${(job.amendmentNo ?? 0) + 1}`}
              </p>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Save as">
                {choice("AMENDMENT", "Amendment", <ScrollText className="size-3" />)}
                {choice("CORRECTION", "Correction", <FilePen className="size-3" />)}
              </div>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              {correcting
                ? `ভুল এন্ট্রি ঠিক করা: বায়ার কিছু বদলায়নি, আপনি ভুল লিখেছিলেন। অ্যামেন্ডমেন্ট নম্বর বাড়বে না; কী ভুল ছিল লিখুন। পরিবর্তন: ${changes.summary}।`
                : `বায়ার অর্ডার বদলেছে: সেভ করলে নতুন অ্যামেন্ডমেন্ট নম্বর হবে, আগের ও নতুন মান লাইন ধরে ইতিহাসে থাকবে। কারণ ও বায়ারের রেফারেন্স দিন; বায়ারের লিখিত কনফার্মেশন পরে ইতিহাস থেকেও যোগ করা যায়। পরিবর্তন: ${changes.summary}।`}
            </p>
            <div className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 sm:grid-cols-2">
              <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                <label className={LABEL_CLASS}>
                  {correcting ? "What was wrong" : "Reason"} <span className="text-red-500">*</span>
                </label>
                <Input
                  value={amendment.reason}
                  maxLength={1000}
                  placeholder={correcting ? "e.g. Quantity of PO 4500123 typed as 1200 instead of 1020" : "e.g. Buyer increased PO 4500123 and moved the delivery"}
                  onChange={(event) => onAmendmentChange({ reason: event.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              {correcting ? null : (
                <BuyerFields values={amendment} onChange={onAmendmentChange} onUploadFile={onUploadFile} onDownloadFile={onDownloadFile} />
              )}
            </div>
          </div>
        ) : null}

        {job.isConfirmed || history.length ? (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">History</p>
            <JobAmendmentsTable amendments={history} onEdit={canUpdate ? onEditAmendment : undefined} onDownloadFile={onDownloadFile} />
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
})

/** Confirm order: the day the buyer confirmed it (today unless changed, never in the future). */
export function JobConfirmDialog({
  open,
  date,
  working,
  error,
  onDateChange,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  date: string
  working: boolean
  error: string
  onDateChange: (date: string) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto rounded-xl p-0 sm:max-w-md">
        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (!working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>Confirm order</DialogTitle>
              <DialogDescription>
                বায়ার যেদিন অর্ডার কনফার্ম করেছে সেই তারিখ দিন। এরপর লাইনের পরিবর্তন অ্যামেন্ডমেন্ট বা সংশোধন হিসেবে সেভ হবে। সেভ না করা পরিবর্তন থাকলে আগে
                জব সেভ করুন।
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>
          <div className="px-6 py-3">
            <div className={FIELD_CLASS}>
              <label className={LABEL_CLASS}>Confirmed On</label>
              <AppDatePicker value={date} max={todayValue()} required onValueChange={onDateChange} className={INPUT_CLASS} />
            </div>
          </div>
          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button type="submit" disabled={working || !date} className={MAIN_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <BadgeCheck className="size-4 sm:size-3.5" />}
                Confirm
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Corrects a history row afterwards (reason; an amendment's date, reference, file and the buyer's confirmation). */
export function JobAmendmentEditDialog({
  row,
  values,
  working,
  error,
  onValuesChange,
  onOpenChange,
  onConfirm,
  onUploadFile,
  onDownloadFile,
}: {
  row: JobAmendmentRecord | null
  values: JobAmendmentEditValues
  working: boolean
  error: string
  onValuesChange: (values: JobAmendmentEditValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
} & JobFileHandlers) {
  const correction = row?.entryType === "CORRECTION"
  const ready = values.reason.trim() !== ""

  return (
    <Dialog open={row != null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto rounded-xl p-0 sm:max-w-xl">
        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !working) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{correction ? "Edit correction" : `Edit amendment ${row?.amendmentNo ?? ""}`}</DialogTitle>
              <DialogDescription>
                {correction
                  ? "এই সংশোধনের কারণ ঠিক করুন। জবের লাইন এখানে বদলায় না; লাইন বদলাতে জব সেভ করুন।"
                  : "এই অ্যামেন্ডমেন্টের কারণ, তারিখ, বায়ারের রেফারেন্স, ফাইল বা বায়ারের কনফার্মেশন ঠিক করুন। খালি রাখা ঘর মুছে যাবে। জবের লাইন এখানে বদলায় না।"}
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs whitespace-pre-line text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="grid max-w-full min-w-0 gap-x-3 gap-y-2 px-6 py-3 sm:grid-cols-2">
            <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
              <label htmlFor="job-amendment-reason" className={LABEL_CLASS}>
                {correction ? "What was wrong" : "Reason"} <span className="text-red-500">*</span>
              </label>
              <Textarea
                id="job-amendment-reason"
                rows={3}
                maxLength={1000}
                value={values.reason}
                onChange={(event) => onValuesChange({ ...values, reason: event.target.value })}
                className="text-xs"
              />
            </div>
            {correction ? null : (
              <BuyerFields
                values={values}
                dateRequired
                onChange={(patch) => onValuesChange({ ...values, ...patch })}
                onUploadFile={onUploadFile}
                onDownloadFile={onDownloadFile}
              />
            )}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!ready || working} className={MAIN_BUTTON_CLASS}>
                {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                Save changes
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
