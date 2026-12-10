"use client"

import { useRef, useState, type ReactNode } from "react"
import { Ban, CircleCheck, Download, FileLock2, FilePen, FileText, Loader2, Paperclip, Pencil, RotateCcw, ScrollText, X } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDatePicker } from "@/components/app-date-picker"
import { APP_FORM_SECTION_BUTTON_CLASS, APP_FORM_SECTION_CARD_CLASS, APP_FORM_SECTION_HEADER_BORDERED_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import {
  formatDay,
  formatMoney,
  isCorrectionEntry,
  todayValue,
  type LcAmendment,
  type LcAmendmentEditValues,
  type LcAmendmentFormFields,
  type LcFile,
} from "../export-lc.types"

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
const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const LABEL_CLASS = "block text-xs font-semibold text-slate-700 dark:text-slate-300"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-28"

/** An uploaded file and what can be done with it: open (download), and while editable replace or remove. */
export type LcFileHandlers = {
  /** Uploads to the organization's /support/file and gives back the file. */
  onUploadFile: (file: File) => Promise<LcFile>
  onDownloadFile: (file: LcFile) => void
}

/** One file field (the bank's amendment notice): the file's name with Download / Remove, and Attach / Replace. */
export function LcFileField({
  file,
  readOnly = false,
  hint,
  onChange,
  onUploadFile,
  onDownloadFile,
}: {
  file: LcFile | null
  readOnly?: boolean
  hint?: string
  onChange: (file: LcFile | null) => void
} & LcFileHandlers) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")

  async function pick(picked: File | undefined) {
    if (!picked) return
    setUploading(true)
    setUploadError("")
    try {
      onChange(await onUploadFile(picked))
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "The file could not be uploaded.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="min-w-0 space-y-0.5">
      <div className="flex min-h-7 min-w-0 flex-wrap items-center gap-2">
        {file ? (
          <span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border border-slate-200/70 bg-slate-50 py-0.5 pr-0.5 pl-2 text-xs dark:border-white/10 dark:bg-white/[0.03]">
            <span className="truncate" title={file.name}>{file.name}</span>
            <Button type="button" variant="ghost" size="icon-sm" className="size-6 rounded-full" title="Download the file" onClick={() => onDownloadFile(file)}>
              <Download className="size-3" />
              <span className="sr-only">Download</span>
            </Button>
            {readOnly ? null : (
              <Button type="button" variant="ghost" size="icon-sm" className="size-6 rounded-full hover:text-red-600" title="Remove the file" onClick={() => onChange(null)}>
                <X className="size-3" />
                <span className="sr-only">Remove</span>
              </Button>
            )}
          </span>
        ) : readOnly ? (
          <span className="text-xs text-slate-500 dark:text-slate-400">-</span>
        ) : null}
        {readOnly ? null : (
          <>
            <input ref={inputRef} type="file" className="hidden" onChange={(event) => void pick(event.target.files?.[0])} />
            <Button type="button" variant="outline" size="sm" className="h-7 rounded-md px-2 text-xs" disabled={uploading} onClick={() => inputRef.current?.click()}>
              {uploading ? <Loader2 className="size-3 animate-spin" /> : <Paperclip className="size-3" />}
              {file ? "Replace file" : "Attach file"}
            </Button>
          </>
        )}
      </div>
      {uploadError ? <p className="text-[11px] text-red-600 dark:text-red-300">{uploadError}</p> : null}
      {hint && !readOnly ? <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  )
}

const NOTICE_HINT = "ব্যাংকের অ্যামেন্ডমেন্ট নোটিশ (PDF, ছবি বা স্ক্যান) যুক্ত করুন, সর্বোচ্চ ২০ MB। ঐচ্ছিক।"

/**
 * The form's card while the L/C is open: a save is an Amendment (the bank changed the terms: numbered, dated, with the
 * bank's notice) or a Correction (an entry mistake put right: not numbered, no date or notice).
 */
export function LcAmendmentEntryCard({
  values,
  amendmentNo,
  onChange,
  onUploadFile,
  onDownloadFile,
}: {
  values: LcAmendmentFormFields
  /** The amendment in force (the L/C's `amendmentNo`). */
  amendmentNo: number
  onChange: (patch: Partial<LcAmendmentFormFields>) => void
} & LcFileHandlers) {
  const correcting = values.entryType === "CORRECTION"
  const choice = (entryType: LcAmendmentFormFields["entryType"], label: string, icon: ReactNode) => (
    <Button
      type="button"
      size="sm"
      variant={values.entryType === entryType ? "default" : "outline"}
      aria-pressed={values.entryType === entryType}
      className={APP_FORM_SECTION_BUTTON_CLASS}
      onClick={() => onChange({ entryType })}
    >
      {icon}
      {label}
    </Button>
  )

  return (
    <Card
      className={cn(
        APP_FORM_SECTION_CARD_CLASS,
        correcting ? "border-sky-200 dark:border-sky-400/30" : "border-amber-200 dark:border-amber-400/30",
      )}
    >
      <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
        <CardTitle className="text-sm">
          {correcting ? `Correction (stays at amendment ${amendmentNo})` : `Amendment ${amendmentNo + 1}`}
        </CardTitle>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Save as">
          {choice("AMENDMENT", "Amendment", <ScrollText className="size-3" />)}
          {choice("CORRECTION", "Correction", <FilePen className="size-3" />)}
        </div>
      </CardHeader>
      <CardContent className="space-y-1.5 px-3 py-2 sm:px-4">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {correcting
            ? "ভুল এন্ট্রি ঠিক করা: ব্যাংক কিছু বদলায়নি, আপনি ভুল লিখেছিলেন। অ্যামেন্ডমেন্ট নম্বর বাড়বে না; ইতিহাসে Correction হিসেবে আজকের তারিখে থাকবে। কী ভুল ছিল লিখুন।"
            : "ব্যাংক L/C-এর শর্ত বদলেছে: সেভ করলে নতুন অ্যামেন্ডমেন্ট নম্বর হবে। কারণ, তারিখ (খালি = আজ) ও ব্যাংকের নোটিশ দিন।"}
        </p>
        <div className={cn("grid max-w-full min-w-0 gap-x-3 gap-y-1.5", correcting ? "" : "sm:grid-cols-[minmax(0,1fr)_12rem]")}>
          <div className={FIELD_CLASS}>
            <label className={LABEL_CLASS}>
              {correcting ? "What was wrong" : "Reason"} <span className="text-red-500">*</span>
            </label>
            <Input
              value={values.amendmentReason}
              maxLength={1000}
              placeholder={correcting ? "e.g. Expiry date typed as 2026 instead of 2027" : "e.g. Value increased, expiry extended"}
              onChange={(event) => onChange({ amendmentReason: event.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          {correcting ? null : (
            <div className={FIELD_CLASS}>
              <label className={LABEL_CLASS}>Amendment Date</label>
              <AppDatePicker
                value={values.amendmentDate}
                max={todayValue()}
                placeholder="Today"
                onValueChange={(amendmentDate) => onChange({ amendmentDate })}
                className={INPUT_CLASS}
              />
            </div>
          )}
          {correcting ? null : (
            <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
              <label className={LABEL_CLASS}>Bank Notice</label>
              <LcFileField
                file={values.amendmentFile}
                hint={NOTICE_HINT}
                onChange={(amendmentFile) => onChange({ amendmentFile })}
                onUploadFile={onUploadFile}
                onDownloadFile={onDownloadFile}
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

const AMENDMENT_COLUMNS: AppGridColumn[] = [
  { id: "entry", width: 120 },
  { id: "date", width: 100 },
  { id: "reason", width: 220 },
  { id: "changes", width: 340 },
  { id: "value", width: 170 },
  { id: "notice", width: 150 },
  { id: "by", width: 180 },
]

function EntryBadge({ row }: { row: LcAmendment }) {
  return isCorrectionEntry(row) ? (
    <Badge variant="outline" className="rounded-full border-sky-200 bg-sky-50 px-2 py-0 text-[11px] text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-200">
      Correction
    </Badge>
  ) : (
    <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 px-2 py-0 text-[11px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
      Amendment {row.amendmentNo}
    </Badge>
  )
}

/**
 * The L/C's amendments and corrections, newest first. `onEdit` (Update permission) adds a pencil per row that opens
 * the row's edit dialog; `onDownloadFile` opens a bank notice.
 */
export function LcAmendmentsTable({
  gridId,
  amendments,
  onEdit,
  onDownloadFile,
}: {
  gridId: string
  amendments: LcAmendment[]
  onEdit?: (row: LcAmendment) => void
  onDownloadFile?: (file: LcFile) => void
}) {
  if (amendments.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
        No amendments yet.
      </p>
    )
  }
  // The API answers them newest first (number, then entry); a stable sort keeps that order within a number.
  const rows = [...amendments].sort((a, b) => b.amendmentNo - a.amendmentNo)
  const columns = onEdit ? [...AMENDMENT_COLUMNS, { id: "actions", width: 36, resizable: false }] : AMENDMENT_COLUMNS
  const pinned = "sticky right-0 z-10 border-l border-slate-200/70 dark:border-white/10"
  return (
    <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
      <AppGridTable gridId={gridId} columns={columns} className="text-left text-xs">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
          <tr>
            <AppGridTh column="entry" className="px-2 py-2">Entry</AppGridTh>
            <AppGridTh column="date" className="px-2 py-2">Date</AppGridTh>
            <AppGridTh column="reason" className="px-2 py-2">Reason</AppGridTh>
            <AppGridTh column="changes" className="px-2 py-2">Changes</AppGridTh>
            <AppGridTh column="value" className="px-2 py-2 text-right">Value (before → after)</AppGridTh>
            <AppGridTh column="notice" className="px-2 py-2">Bank Notice</AppGridTh>
            <AppGridTh column="by" className="px-2 py-2">Entered</AppGridTh>
            {onEdit ? (
              <AppGridTh column="actions" className={cn("w-8 bg-slate-50 px-0.5 py-2 dark:bg-slate-900", pinned)}>
                <span className="sr-only">Actions</span>
              </AppGridTh>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
          {rows.map((row) => {
            const notice = row.fileAttachmentId ? { id: row.fileAttachmentId, name: row.fileName || "Bank notice" } : null
            return (
              <tr key={row.id} className="bg-white dark:bg-slate-950">
                <td className={TD_CLASS}>
                  <EntryBadge row={row} />
                </td>
                <td className={TD_CLASS}>{formatDay(row.amendmentDate)}</td>
                <td className={cn(TD_CLASS, "wrap-break-word whitespace-pre-wrap")}>{row.reason || "-"}</td>
                <td className={cn(TD_CLASS, "wrap-break-word whitespace-pre-wrap text-slate-600 dark:text-slate-300")}>{row.changes || "No change in the terms."}</td>
                <td className={cn(TD_CLASS, "text-right tabular-nums")}>
                  {row.previousValue === row.newValue ? formatMoney(row.newValue) : `${formatMoney(row.previousValue)} → ${formatMoney(row.newValue)}`}
                </td>
                <td className={TD_CLASS}>
                  {notice && onDownloadFile ? (
                    <button
                      type="button"
                      className="inline-flex max-w-full min-w-0 items-center gap-1 text-left text-blue-700 hover:underline dark:text-blue-300"
                      title={`Download ${notice.name}`}
                      onClick={() => onDownloadFile(notice)}
                    >
                      <Download className="size-3 shrink-0" />
                      <span className="truncate">{notice.name}</span>
                    </button>
                  ) : notice ? (
                    <span className="block truncate" title={notice.name}>{notice.name}</span>
                  ) : (
                    "-"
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
                      title={isCorrectionEntry(row) ? "Edit this correction's reason" : "Edit this amendment's reason, date or bank notice"}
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

/**
 * Corrects a row of the history afterwards (PUT /{id}/amendments/{amendmentId}): its reason, and an amendment's date and
 * bank notice. Controlled by the workspace; the terms themselves are changed by saving the L/C, not here.
 */
export function LcAmendmentEditDialog({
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
  row: LcAmendment | null
  values: LcAmendmentEditValues
  working: boolean
  error: string
  onValuesChange: (values: LcAmendmentEditValues) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
} & LcFileHandlers) {
  const correction = row ? isCorrectionEntry(row) : false
  const ready = values.reason.trim() !== ""

  return (
    <Dialog open={row != null} onOpenChange={onOpenChange}>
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
              <DialogTitle>{correction ? "Edit correction" : `Edit amendment ${row?.amendmentNo ?? ""}`}</DialogTitle>
              <DialogDescription>
                {correction
                  ? "এই সংশোধনের কারণ ঠিক করুন। L/C-এর শর্ত এখানে বদলায় না; শর্ত বদলাতে L/C সেভ করুন।"
                  : "এই অ্যামেন্ডমেন্টের কারণ, তারিখ বা ব্যাংকের নোটিশ ঠিক করুন। L/C-এর শর্ত এখানে বদলায় না; শর্ত বদলাতে L/C সেভ করুন।"}
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs whitespace-pre-line text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 px-6 py-3">
            <div className={FIELD_CLASS}>
              <label htmlFor="lc-amendment-reason" className={LABEL_CLASS}>
                {correction ? "What was wrong" : "Reason"} <span className="text-red-500">*</span>
              </label>
              <Textarea
                id="lc-amendment-reason"
                rows={3}
                maxLength={1000}
                value={values.reason}
                onChange={(event) => onValuesChange({ ...values, reason: event.target.value })}
                className="text-xs"
              />
            </div>
            {correction ? null : (
              <>
                <div className={FIELD_CLASS}>
                  <label className={LABEL_CLASS}>Amendment Date</label>
                  <AppDatePicker
                    value={values.date}
                    max={todayValue()}
                    required
                    onValueChange={(date) => onValuesChange({ ...values, date })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className={FIELD_CLASS}>
                  <label className={LABEL_CLASS}>Bank Notice</label>
                  <LcFileField
                    file={values.file}
                    hint={NOTICE_HINT}
                    onChange={(file) => onValuesChange({ ...values, file })}
                    onUploadFile={onUploadFile}
                    onDownloadFile={onDownloadFile}
                  />
                </div>
              </>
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

export type LcStepKind = "open" | "close" | "cancel" | "reopen"
export type LcStepValues = { date: string; reason: string }

export const emptyStepValues = (): LcStepValues => ({ date: todayValue(), reason: "" })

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
