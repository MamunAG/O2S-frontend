"use client"

import { useMemo, type ReactNode } from "react"
import { Download, FileText, Loader2, MoreHorizontal, Plus, Send, Trash2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { DocumentNumberFormatPopover } from "@/components/app-document-number-format"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_BORDERED_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { cn } from "@/lib/utils"

import {
  canSendSample,
  emptyLine,
  formatDay,
  formatPieces,
  type SampleLineFormValues,
  type SampleRequestFormInfo,
  type SampleRequestFormValues,
  type SampleRequestSubmission,
} from "../sample-request.types"
import { OverdueBadge, SampleStatusBadge } from "./active-sample-requests-section"

export type SampleLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/** The dialog's pickers. Style depends on the buyer, Job on the buyer + style, PO on the job + style. */
export type SampleRequestLookups = {
  sampleType: SampleLoader
  buyer: SampleLoader
  style: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<SampleLoader>
  job: (params: AppComboboxLoadParams, buyerId: string, styleId: string) => ReturnType<SampleLoader>
  po: (params: AppComboboxLoadParams, jobId: string, styleId: string) => ReturnType<SampleLoader>
  supplier: SampleLoader
  color: SampleLoader
  size: SampleLoader
}

/** What the Rounds section may do; a step left out is not offered. */
export type SampleRoundActions = {
  onSend?: () => void
  onEditDispatch?: (round: SampleRequestSubmission) => void
  /** The latest round only. */
  onFeedback?: (round: SampleRequestSubmission) => void
  /** The latest round, while the buyer has not answered it. */
  onTakeBack?: (round: SampleRequestSubmission) => void
  onDownloadFile: (round: SampleRequestSubmission) => void
}

type ValuesUpdate = SampleRequestFormValues | ((current: SampleRequestFormValues) => SampleRequestFormValues)

export type SampleRequestFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** A cancelled request, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: SampleRequestFormValues
  /** The saved record's number, status and rounds (edit mode). */
  info: SampleRequestFormInfo | null
  errors: string[]
  lookups: SampleRequestLookups
  onValuesChange: (update: ValuesUpdate) => void
  rounds: SampleRoundActions
  /** Shows the Configuration (R29): the organization's "Sample Management" number format. Left out to hide it. */
  configurationCtx?: ApiContext
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

const FIELD_CLASS = "min-w-0 space-y-0.5"
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const CELL_INPUT_CLASS = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const EDIT_CELL_CLASS = "px-1 py-1 align-middle"
const READ_ONLY_FIELD_CLASS =
  "flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const LINK_CLASS = "size-3.5 [&>svg]:size-3"

const LINES_GRID_ID = "sample-request-lines"
const ROUNDS_GRID_ID = "sample-request-rounds"
const DEFAULT_FORMAT = "SMP-{{GrossSerial}}"

const NO_ITEMS: SampleLoader = () => Promise.resolve({ items: [], hasNextPage: false })

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

/** A lookup column's heading with the link to its list page (R22). */
function LookupHeader({ label, href, noun }: { label: string; href: string; noun: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="truncate">{label}</span>
      <AppListPageLink href={href} label={noun} className={LINK_CLASS} />
    </span>
  )
}

export function SampleRequestFormDialog({
  open,
  mode,
  readOnly: lockedByRecord,
  view,
  loading,
  submitting,
  values,
  info,
  errors,
  lookups,
  onValuesChange,
  rounds,
  configurationCtx,
  onOpenChange,
  onSubmit,
}: SampleRequestFormDialogProps) {
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const submissions = useMemo(() => info?.submissions ?? [], [info])
  // Once a round was sent the buyer, the style and the type stay (the API refuses a change).
  const sent = submissions.length > 0
  const latest = submissions.reduce<SampleRequestSubmission | null>(
    (best, round) => (!best || round.roundNo > best.roundNo ? round : best),
    null,
  )
  const totalPieces = values.lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)

  const buyerId = values.buyer?.value ?? ""
  const styleId = values.style?.value ?? ""
  const jobId = values.job?.value ?? ""
  const { style, job, po } = lookups
  // One loader per buyer / style / job: a picker reloads only when what it depends on changes.
  const styleLoader = useMemo<SampleLoader>(() => (buyerId ? (params) => style(params, buyerId) : NO_ITEMS), [buyerId, style])
  const jobLoader = useMemo<SampleLoader>(
    () => (buyerId && styleId ? (params) => job(params, buyerId, styleId) : NO_ITEMS),
    [buyerId, job, styleId],
  )
  const poLoader = useMemo<SampleLoader>(() => (jobId && styleId ? (params) => po(params, jobId, styleId) : NO_ITEMS), [jobId, po, styleId])

  function update<K extends keyof SampleRequestFormValues>(key: K, value: SampleRequestFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: value }))
  }

  // Another buyer clears the style, job and PO picked for the old one; another style the job and PO; another job the PO.
  function setBuyer(buyer: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.buyer?.value === buyer?.value ? { ...current, buyer } : { ...current, buyer, style: null, job: null, po: null },
    )
  }

  function setStyle(nextStyle: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.style?.value === nextStyle?.value ? { ...current, style: nextStyle } : { ...current, style: nextStyle, job: null, po: null },
    )
  }

  function setJob(nextJob: AppComboboxOption | null) {
    onValuesChange((current) => (current.job?.value === nextJob?.value ? { ...current, job: nextJob } : { ...current, job: nextJob, po: null }))
  }

  function updateLine(key: string, patch: Partial<SampleLineFormValues>) {
    onValuesChange((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }))
  }

  function addLine() {
    onValuesChange((current) => ({ ...current, lines: [...current.lines, emptyLine()] }))
  }

  function removeLine(key: string) {
    onValuesChange((current) => ({ ...current, lines: current.lines.filter((line) => line.key !== key) }))
  }

  const title = !isEdit
    ? "New sample request"
    : readOnly
      ? `Sample request ${info?.sampleNo ?? ""}`
      : `Edit sample request ${info?.sampleNo ?? ""}`
  const description = !isEdit
    ? "বায়ার যে স্যাম্পল চেয়েছে তা লিখুন: টাইপ, স্টাইল, প্রয়োজনের তারিখ এবং কালার / সাইজ অনুযায়ী পিস। সেভ করার পর এখান থেকেই স্যাম্পল পাঠানো ও বায়ারের ফিডব্যাক লেখা যাবে।"
    : readOnly
      ? "এই অনুরোধটি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : sent
        ? "স্যাম্পল পাঠানো হয়েছে, তাই Buyer, Style ও Sample Type আর বদলানো যাবে না; লাইন, তারিখ ও অন্যান্য তথ্য বদলানো যাবে।"
        : "অনুরোধের তথ্য ও লাইন পরিবর্তন করুন। Rounds অংশ থেকে স্যাম্পল পাঠান।"

  function lookupField(props: {
    label: string
    href: string
    noun: string
    value: AppComboboxOption | null
    onChange: (option: AppComboboxOption | null) => void
    loadItems: SampleLoader
    placeholder: string
    locked?: boolean
    required?: boolean
  }) {
    const fixed = readOnly || props.locked
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required={props.required}>{props.label}</FieldLabel>
          <AppListPageLink href={props.href} label={props.noun} className={LINK_CLASS} />
        </div>
        {fixed ? (
          <p className={READ_ONLY_FIELD_CLASS} title={props.value?.label}>{props.value?.label || "-"}</p>
        ) : (
          <AppCombobox
            value={props.value}
            onValueChange={props.onChange}
            loadItems={props.loadItems}
            initialLimit={20}
            searchLimit={20}
            placeholder={props.placeholder}
            showClear={Boolean(props.value)}
            inputClassName={FIELD_INPUT_CLASS}
          />
        )}
      </div>
    )
  }

  function lineLookup(line: SampleLineFormValues, index: number, column: number, key: "color" | "size") {
    return (
      <AppCombobox
        value={line[key]}
        onValueChange={(option) => updateLine(line.key, { [key]: option })}
        loadItems={key === "color" ? lookups.color : lookups.size}
        initialLimit={20}
        searchLimit={20}
        placeholder={key === "color" ? "Any colour" : "Any size"}
        showClear={Boolean(line[key])}
        inputProps={appGridCell(LINES_GRID_ID, index, column)}
        inputClassName={CELL_INPUT_CLASS}
        contentClassName="min-w-56"
        itemClassName="py-1.5"
      />
    )
  }

  // R28: every column resizes; the row actions are pinned and fixed.
  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 40, resizable: false },
    { id: "color", width: 200 },
    { id: "size", width: 150 },
    { id: "qty", width: 90 },
    { id: "remarks", width: 260 },
    ...(readOnly ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]

  const roundsEditable = isEdit && !readOnly && info?.status !== "CANCELLED"
  const roundColumns: AppGridColumn[] = [
    { id: "round", width: 60 },
    { id: "dispatch", width: 110 },
    { id: "pcs", width: 60 },
    { id: "courier", width: 150 },
    { id: "remarks", width: 160 },
    { id: "decision", width: 150 },
    { id: "feedback", width: 150 },
    { id: "comments", width: 240 },
    { id: "file", width: 150 },
    ...(roundsEditable ? [{ id: "actions", width: 40, resizable: false }] : []),
  ]

  function roundMenu(round: SampleRequestSubmission) {
    const isLatest = latest?.id === round.id
    const canEdit = Boolean(rounds.onEditDispatch)
    const canFeedback = Boolean(rounds.onFeedback) && isLatest
    const canTakeBack = Boolean(rounds.onTakeBack) && isLatest && !round.feedbackStatus
    if (!canEdit && !canFeedback && !canTakeBack) return null
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" className="size-6 rounded-full">
            <MoreHorizontal className="size-3" />
            <span className="sr-only">Round actions</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {canEdit ? <DropdownMenuItem className="text-xs" onSelect={() => rounds.onEditDispatch?.(round)}>Correct dispatch</DropdownMenuItem> : null}
          {canFeedback ? (
            <DropdownMenuItem className="text-xs" onSelect={() => rounds.onFeedback?.(round)}>
              {round.feedbackStatus ? "Change feedback" : "Record feedback"}
            </DropdownMenuItem>
          ) : null}
          {canTakeBack ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" className="text-xs" onSelect={() => rounds.onTakeBack?.(round)}>
                Take back round
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] sm:rounded-lg 2xl:w-[min(1280px,calc(100vw-4rem))] 2xl:max-w-[min(1280px,calc(100vw-4rem))] dark:border-white/10 dark:bg-[#080a14]">
        <form
          className="grid h-full max-h-[95dvh] min-h-0 w-full max-w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!readOnly) onSubmit()
          }}
        >
          {/* Header bar: stays put while the body scrolls (R16). */}
          <div className="border-b border-slate-200/70 bg-white/80 py-1 pr-10 pl-6 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogHeader className="gap-0.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <DialogTitle className="min-w-0 flex flex-wrap items-center gap-2">
                  {title}
                  {info ? <SampleStatusBadge status={info.status} /> : null}
                  {info?.isOverdue ? <OverdueBadge /> : null}
                </DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configurationCtx}
                    pageName="Sample Management"
                    title="Sample number format (for the whole organization)"
                    defaultFormat={DEFAULT_FORMAT}
                  />
                ) : null}
              </div>
              <DialogDescription>{view && !lockedByRecord ? APP_RECORD_VIEW_DESCRIPTION : description}</DialogDescription>
            </DialogHeader>
            {errors.length > 0 ? (
              <div className="mt-2 mb-1 max-h-28 overflow-y-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                <p className="font-medium">Please fix the following:</p>
                <ul className="mt-1 space-y-1">
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <ScrollArea
            className="h-full min-h-0 w-full min-w-0 max-w-full overflow-hidden"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            <div className="w-full max-w-full min-w-0 space-y-2.5 overflow-x-hidden p-2 sm:p-3">
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-36 rounded-lg" />
                  <Skeleton className="h-64 rounded-lg" />
                </div>
              ) : (
                <>
                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Request</CardTitle>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {isEdit ? (
                        <div className={FIELD_CLASS}>
                          <FieldLabel>Sample No</FieldLabel>
                          <p className={READ_ONLY_FIELD_CLASS}>{info?.sampleNo || "-"}</p>
                        </div>
                      ) : null}
                      {lookupField({
                        label: "Sample Type",
                        href: "/merchandising/masters/sample-types",
                        noun: "sample type",
                        value: values.sampleType,
                        onChange: (sampleType) => update("sampleType", sampleType),
                        loadItems: lookups.sampleType,
                        placeholder: "Search sample type",
                        locked: sent,
                        required: true,
                      })}
                      <div className={FIELD_CLASS}>
                        <FieldLabel required>Request Date</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.requestDate)}</p>
                        ) : (
                          <AppDatePicker value={values.requestDate} required onValueChange={(requestDate) => update("requestDate", requestDate)} className={FIELD_INPUT_CLASS} />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <FieldLabel>Required Date</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.requiredDate)}</p>
                        ) : (
                          <AppDatePicker
                            value={values.requiredDate}
                            min={values.requestDate || undefined}
                            onValueChange={(requiredDate) => update("requiredDate", requiredDate)}
                            className={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      {lookupField({
                        label: "Buyer",
                        href: "/merchandising/masters/buyers",
                        noun: "buyer",
                        value: values.buyer,
                        onChange: setBuyer,
                        loadItems: lookups.buyer,
                        placeholder: "Search buyer",
                        locked: sent,
                        required: true,
                      })}
                      {lookupField({
                        label: "Style",
                        href: "/merchandising/masters/styles",
                        noun: "style",
                        value: values.style,
                        onChange: setStyle,
                        loadItems: styleLoader,
                        placeholder: values.buyer ? "Search the buyer's style" : "Pick the buyer first",
                        locked: sent,
                        required: true,
                      })}
                      {lookupField({
                        label: "Job",
                        href: "/merchandising/production/orders/purchase-order",
                        noun: "job",
                        value: values.job,
                        onChange: setJob,
                        loadItems: jobLoader,
                        placeholder: values.style ? "Jobs with this style" : "Pick the style first",
                      })}
                      <div className={FIELD_CLASS}>
                        <FieldLabel>PO</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{values.po?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.po}
                            onValueChange={(nextPo) => update("po", nextPo)}
                            loadItems={poLoader}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder={values.job ? "The job's POs of this style" : "Pick the job first"}
                            showClear={Boolean(values.po)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      {lookupField({
                        label: "Supplier",
                        href: "/app-config/data/suppliers",
                        noun: "supplier",
                        value: values.supplier,
                        onChange: (supplier) => update("supplier", supplier),
                        loadItems: lookups.supplier,
                        placeholder: "Who makes the sample",
                      })}
                      <div className={FIELD_CLASS}>
                        <FieldLabel>Buyer Reference</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{values.buyerReference || "-"}</p>
                        ) : (
                          <Input
                            value={values.buyerReference}
                            maxLength={100}
                            placeholder="The buyer's request no."
                            onChange={(event) => update("buyerReference", event.target.value)}
                            className={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                        <FieldLabel>Remarks</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
                        ) : (
                          <Textarea rows={2} maxLength={1000} value={values.remarks} onChange={(event) => update("remarks", event.target.value)} className="min-h-14 text-xs" />
                        )}
                      </div>
                      {info?.cancelled ? (
                        <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                          <FieldLabel>Cancelled</FieldLabel>
                          <p className={READ_ONLY_FIELD_CLASS} title={info.cancelled}>{info.cancelled}</p>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex items-center gap-3">
                        <CardTitle className="text-sm">Lines</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{values.lines.length} rows</Badge>
                      </div>
                      {readOnly ? null : (
                        <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={addLine}>
                          <Plus className="size-3" />
                          Add row
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                      {values.lines.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                          No lines yet. Use Add row to add one.
                        </div>
                      ) : (
                        <>
                          <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                            <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                              <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                                <tr>
                                  <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                  <AppGridTh column="color" className="px-2 py-2">
                                    <LookupHeader label="Colour" href="/merchandising/masters/colors" noun="colour" />
                                  </AppGridTh>
                                  <AppGridTh column="size" className="px-2 py-2">
                                    <LookupHeader label="Size" href="/merchandising/masters/sizes" noun="size" />
                                  </AppGridTh>
                                  <AppGridTh column="qty" className="px-2 py-2 text-right">Pcs *</AppGridTh>
                                  <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                  {readOnly ? null : (
                                    <AppGridTh column="actions" className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]">
                                      <span className="sr-only">Actions</span>
                                    </AppGridTh>
                                  )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                                {values.lines.map((line, index) => (
                                  <tr key={line.key} className="bg-white dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                    {readOnly ? (
                                      <>
                                        <td className={TEXT_CELL_CLASS} title={line.color?.label}>{line.color?.label || "Any"}</td>
                                        <td className={TEXT_CELL_CLASS} title={line.size?.label}>{line.size?.label || "Any"}</td>
                                        <td className={NUM_CELL_CLASS}>{formatPieces(Number(line.quantity))}</td>
                                        <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                                      </>
                                    ) : (
                                      <>
                                        <td className={EDIT_CELL_CLASS}>{lineLookup(line, index, 0, "color")}</td>
                                        <td className={EDIT_CELL_CLASS}>{lineLookup(line, index, 1, "size")}</td>
                                        <td className={EDIT_CELL_CLASS}>
                                          <Input
                                            value={line.quantity}
                                            inputMode="numeric"
                                            {...appGridCell(LINES_GRID_ID, index, 2)}
                                            onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                                            className={cn(CELL_INPUT_CLASS, "text-right")}
                                          />
                                        </td>
                                        <td className={EDIT_CELL_CLASS}>
                                          <Input
                                            value={line.remarks}
                                            maxLength={500}
                                            {...appGridCell(LINES_GRID_ID, index, 3)}
                                            onChange={(event) => updateLine(line.key, { remarks: event.target.value })}
                                            className={CELL_INPUT_CLASS}
                                          />
                                        </td>
                                        <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                          <Button type="button" variant="ghost" size="icon-sm" className="size-6 rounded-full text-slate-500 hover:text-red-600" title="Remove this line" onClick={() => removeLine(line.key)}>
                                            <Trash2 className="size-3" />
                                            <span className="sr-only">Remove line</span>
                                          </Button>
                                        </td>
                                      </>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </AppGridTable>
                          </div>
                          {readOnly ? null : (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              কালার বা সাইজ খালি রাখলে যেকোনো কালার / সাইজ বোঝাবে; একই কালার ও সাইজ একবারই লেখা যাবে। Enter / Tab দিয়ে ঘর বদলান।
                            </p>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {isEdit && info ? (
                    <Card className={APP_FORM_SECTION_CARD_CLASS}>
                      <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                        <div className="flex items-center gap-3">
                          <CardTitle className="text-sm">Rounds</CardTitle>
                          <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{submissions.length} sent</Badge>
                        </div>
                        {roundsEditable && rounds.onSend && canSendSample(info.status) ? (
                          <Button type="button" variant="outline" size="sm" className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-blue-200 text-blue-700 dark:border-blue-400/30 dark:text-blue-200")} onClick={rounds.onSend}>
                            <Send className="size-3" />
                            Send sample
                          </Button>
                        ) : null}
                      </CardHeader>
                      <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                        {submissions.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                            No sample sent yet.
                          </p>
                        ) : (
                          <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                            <AppGridTable gridId={ROUNDS_GRID_ID} columns={roundColumns} className="text-left text-xs">
                              <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                                <tr>
                                  <AppGridTh column="round" className="px-2 py-2">Round</AppGridTh>
                                  <AppGridTh column="dispatch" className="px-2 py-2">Dispatched</AppGridTh>
                                  <AppGridTh column="pcs" className="px-2 py-2 text-right">Pcs</AppGridTh>
                                  <AppGridTh column="courier" className="px-2 py-2">Courier / AWB</AppGridTh>
                                  <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                  <AppGridTh column="decision" className="px-2 py-2">Decision</AppGridTh>
                                  <AppGridTh column="feedback" className="px-2 py-2">Feedback</AppGridTh>
                                  <AppGridTh column="comments" className="px-2 py-2">Buyer Comments</AppGridTh>
                                  <AppGridTh column="file" className="px-2 py-2">File</AppGridTh>
                                  {roundsEditable ? (
                                    <AppGridTh column="actions" className="sticky right-0 z-10 w-10 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]">
                                      <span className="sr-only">Actions</span>
                                    </AppGridTh>
                                  ) : null}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                                {submissions.map((round) => (
                                  <tr key={round.id} className="bg-white dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "font-semibold")}>#{round.roundNo}</td>
                                    <td className={TEXT_CELL_CLASS}>{formatDay(round.dispatchDate)}</td>
                                    <td className={NUM_CELL_CLASS}>{formatPieces(round.quantity)}</td>
                                    <td className={TEXT_CELL_CLASS} title={[round.courierName, round.awbNo].filter(Boolean).join(" · ")}>
                                      {[round.courierName, round.awbNo].filter(Boolean).join(" · ") || "-"}
                                    </td>
                                    <td className={TEXT_CELL_CLASS} title={round.dispatchRemarks ?? undefined}>{round.dispatchRemarks || "-"}</td>
                                    <td className={TD_CLASS}>
                                      {round.feedbackStatus ? <SampleStatusBadge status={round.feedbackStatus} /> : <span className="text-slate-500">Waiting</span>}
                                    </td>
                                    <td className={TEXT_CELL_CLASS} title={round.commentedByName ?? undefined}>
                                      {round.feedbackStatus ? `${formatDay(round.feedbackDate)}${round.commentedByName ? ` · ${round.commentedByName}` : ""}` : "-"}
                                    </td>
                                    <td className={TEXT_CELL_CLASS} title={round.buyerComments ?? undefined}>{round.buyerComments || "-"}</td>
                                    <td className={TD_CLASS}>
                                      {round.fileAttachmentId ? (
                                        <Button type="button" variant="link" size="sm" className="h-6 max-w-full justify-start gap-1 px-0 text-xs" title={round.fileName ?? undefined} onClick={() => rounds.onDownloadFile(round)}>
                                          <Download className="size-3 shrink-0" />
                                          <span className="truncate">{round.fileName || "Attachment"}</span>
                                        </Button>
                                      ) : (
                                        "-"
                                      )}
                                    </td>
                                    {roundsEditable ? (
                                      <td className="sticky right-0 z-10 w-10 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                        {roundMenu(round)}
                                      </td>
                                    ) : null}
                                  </tr>
                                ))}
                              </tbody>
                            </AppGridTable>
                          </div>
                        )}
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          শুধু সর্বশেষ রাউন্ডে ফিডব্যাক লেখা যায়; ফিডব্যাক না আসা পর্যন্ত সর্বশেষ রাউন্ড ফিরিয়ে নেওয়া যায়। Rejected হলে আবার স্যাম্পল পাঠান।
                        </p>
                      </CardContent>
                    </Card>
                  ) : null}
                </>
              )}
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200/70 bg-white/80 px-6 py-2 dark:border-white/10 dark:bg-[#0a0d19]/95">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    ctx={configurationCtx}
                    pageName="Sample Management"
                    title="Sample number format (for the whole organization)"
                    defaultFormat={DEFAULT_FORMAT}
                  />
                ) : null}
                <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">Pcs {formatPieces(totalPieces)}</Badge>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className={CANCEL_BUTTON_CLASS}>
                  {readOnly ? "Close" : "Cancel"}
                </Button>
                {view ? (
                  <AppRecordViewActions
                    onAddNew={view.onAddNew}
                    onEdit={view.onEdit}
                    editBlockedReason={lockedByRecord ? description : ""}
                    disabled={loading}
                    addNewClassName={CANCEL_BUTTON_CLASS}
                    editClassName={SAVE_BUTTON_CLASS}
                  />
                ) : readOnly ? null : (
                  <Button type="submit" disabled={loading || submitting} className={SAVE_BUTTON_CLASS}>
                    {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                    {isEdit ? "Update" : "Save"}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
