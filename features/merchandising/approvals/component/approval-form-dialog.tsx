"use client"

import { useMemo, type ReactNode } from "react"
import { Download, FileText, Loader2, MoreHorizontal, Send } from "lucide-react"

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
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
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
  APPROVAL_TYPES,
  approvalTypeLabel,
  canSendApproval,
  formatDay,
  type ApprovalFormInfo,
  type ApprovalFormValues,
  type ApprovalSubmission,
} from "../approval.types"
import { OverdueBadge, ApprovalStatusBadge } from "./active-approvals-section"

export type ApprovalLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/** The dialog's pickers. Style depends on the buyer, Job on the buyer + style, PO on the job + style. */
export type ApprovalLookups = {
  buyer: ApprovalLoader
  style: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<ApprovalLoader>
  job: (params: AppComboboxLoadParams, buyerId: string, styleId: string) => ReturnType<ApprovalLoader>
  po: (params: AppComboboxLoadParams, jobId: string, styleId: string) => ReturnType<ApprovalLoader>
  supplier: ApprovalLoader
  color: ApprovalLoader
  material: ApprovalLoader
}

/** What the Rounds section may do; a step left out is not offered. */
export type ApprovalRoundActions = {
  onSend?: () => void
  onEditDispatch?: (round: ApprovalSubmission) => void
  /** The latest round only. */
  onFeedback?: (round: ApprovalSubmission) => void
  /** The latest round, while the buyer has not answered it. */
  onTakeBack?: (round: ApprovalSubmission) => void
  onDownloadFile: (round: ApprovalSubmission) => void
}

type ValuesUpdate = ApprovalFormValues | ((current: ApprovalFormValues) => ApprovalFormValues)

export type ApprovalFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** A cancelled request, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: ApprovalFormValues
  /** The saved record's number, status and rounds (edit mode). */
  info: ApprovalFormInfo | null
  errors: string[]
  lookups: ApprovalLookups
  onValuesChange: (update: ValuesUpdate) => void
  rounds: ApprovalRoundActions
  /** Shows the Configuration (R29): the organization's "Approvals" number format. Left out to hide it. */
  configurationCtx?: ApiContext
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

const FIELD_CLASS = "min-w-0 space-y-0.5"
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const READ_ONLY_FIELD_CLASS =
  "flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const LINK_CLASS = "size-3.5 [&>svg]:size-3"

const ROUNDS_GRID_ID = "approval-rounds"
const DEFAULT_FORMAT = "APR-{{GrossSerial}}"

const NO_ITEMS: ApprovalLoader = () => Promise.resolve({ items: [], hasNextPage: false })

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

export function ApprovalFormDialog({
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
}: ApprovalFormDialogProps) {
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const submissions = useMemo(() => info?.submissions ?? [], [info])
  // Once a round was sent the buyer, the style and the type stay (the API refuses a change).
  const sent = submissions.length > 0
  const latest = submissions.reduce<ApprovalSubmission | null>(
    (best, round) => (!best || round.roundNo > best.roundNo ? round : best),
    null,
  )

  const buyerId = values.buyer?.value ?? ""
  const styleId = values.style?.value ?? ""
  const jobId = values.job?.value ?? ""
  const { style, job, po } = lookups
  // One loader per buyer / style / job: a picker reloads only when what it depends on changes.
  const styleLoader = useMemo<ApprovalLoader>(() => (buyerId ? (params) => style(params, buyerId) : NO_ITEMS), [buyerId, style])
  const jobLoader = useMemo<ApprovalLoader>(
    () => (buyerId && styleId ? (params) => job(params, buyerId, styleId) : NO_ITEMS),
    [buyerId, job, styleId],
  )
  const poLoader = useMemo<ApprovalLoader>(() => (jobId && styleId ? (params) => po(params, jobId, styleId) : NO_ITEMS), [jobId, po, styleId])

  function update<K extends keyof ApprovalFormValues>(key: K, value: ApprovalFormValues[K]) {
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

  const typeLabel = approvalTypeLabel(values.approvalType)
  const title = !isEdit
    ? `New ${typeLabel.toLowerCase()} approval`
    : readOnly
      ? `${typeLabel} approval ${info?.approvalNo ?? ""}`
      : `Edit ${typeLabel.toLowerCase()} approval ${info?.approvalNo ?? ""}`
  const description = !isEdit
    ? "বায়ারের কাছ থেকে যে অনুমোদন নিতে হবে তা লিখুন: টাইপ, বায়ার, স্টাইল, কালার, সাপ্লায়ার / ম্যাটেরিয়াল ও প্রয়োজনের তারিখ। সেভ করার পর এখান থেকেই বায়ারকে পাঠানো ও সিদ্ধান্ত লেখা যাবে।"
    : readOnly
      ? "এই অনুমোদনটি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : sent
        ? "বায়ারকে পাঠানো হয়েছে, তাই Type, Buyer ও Style আর বদলানো যাবে না; অন্যান্য তথ্য বদলানো যাবে।"
        : "অনুমোদনের তথ্য পরিবর্তন করুন। Rounds অংশ থেকে বায়ারকে পাঠান।"

  function lookupField(props: {
    label: string
    href: string
    noun: string
    value: AppComboboxOption | null
    onChange: (option: AppComboboxOption | null) => void
    loadItems: ApprovalLoader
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

  const roundsEditable = isEdit && !readOnly && info?.status !== "CANCELLED"
  const roundColumns: AppGridColumn[] = [
    { id: "round", width: 60 },
    { id: "dispatch", width: 110 },
    { id: "options", width: 110 },
    { id: "courier", width: 150 },
    { id: "remarks", width: 160 },
    { id: "decision", width: 150 },
    { id: "approved", width: 100 },
    { id: "feedback", width: 150 },
    { id: "comments", width: 240 },
    { id: "file", width: 150 },
    ...(roundsEditable ? [{ id: "actions", width: 40, resizable: false }] : []),
  ]

  function roundMenu(round: ApprovalSubmission) {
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
                  {info ? <ApprovalStatusBadge status={info.status} /> : null}
                  {info?.isOverdue ? <OverdueBadge /> : null}
                </DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configurationCtx}
                    pageName="Approvals"
                    title="Approval number format (for the whole organization)"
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
                      <CardTitle className="text-sm">Approval</CardTitle>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {isEdit ? (
                        <div className={FIELD_CLASS}>
                          <FieldLabel>Approval No</FieldLabel>
                          <p className={READ_ONLY_FIELD_CLASS}>{info?.approvalNo || "-"}</p>
                        </div>
                      ) : null}
                      <div className={FIELD_CLASS}>
                        <FieldLabel required>Type</FieldLabel>
                        {readOnly || sent ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{typeLabel || "-"}</p>
                        ) : (
                          <AppSelect
                            value={values.approvalType}
                            options={APPROVAL_TYPES.map((type) => ({ value: type.value, label: type.label }))}
                            onValueChange={(approvalType) => update("approvalType", approvalType)}
                          />
                        )}
                      </div>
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
                        label: "Colour",
                        href: "/merchandising/masters/colors",
                        noun: "colour",
                        value: values.color,
                        onChange: (color) => update("color", color),
                        loadItems: lookups.color,
                        placeholder: "GMT colour (optional)",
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
                        placeholder: "Mill, dye house, trims supplier",
                      })}
                      {lookupField({
                        label: "Material",
                        href: "/app-config/data/materials",
                        noun: "material",
                        value: values.material,
                        onChange: (material) => update("material", material),
                        loadItems: lookups.material,
                        placeholder: "Fabric, yarn, trim",
                      })}
                      <div className={FIELD_CLASS}>
                        <FieldLabel>Buyer Reference</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{values.buyerReference || "-"}</p>
                        ) : (
                          <Input
                            value={values.buyerReference}
                            maxLength={100}
                            placeholder="Colour standard / request no."
                            onChange={(event) => update("buyerReference", event.target.value)}
                            className={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                        <FieldLabel>Item Description</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.itemDescription || "-"}</p>
                        ) : (
                          <Textarea
                            rows={2}
                            maxLength={500}
                            value={values.itemDescription}
                            placeholder="Pantone / TCX reference, artwork, trim details, fabric quality"
                            onChange={(event) => update("itemDescription", event.target.value)}
                            className="min-h-14 text-xs"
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
                      {info?.approvedOption ? (
                        <div className={FIELD_CLASS}>
                          <FieldLabel>Approved Option</FieldLabel>
                          <p className={READ_ONLY_FIELD_CLASS}>{info.approvedOption}</p>
                        </div>
                      ) : null}
                      {info?.cancelled ? (
                        <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                          <FieldLabel>Cancelled</FieldLabel>
                          <p className={READ_ONLY_FIELD_CLASS} title={info.cancelled}>{info.cancelled}</p>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>

                  {isEdit && info ? (
                    <Card className={APP_FORM_SECTION_CARD_CLASS}>
                      <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                        <div className="flex items-center gap-3">
                          <CardTitle className="text-sm">Rounds</CardTitle>
                          <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{submissions.length} sent</Badge>
                        </div>
                        {roundsEditable && rounds.onSend && canSendApproval(info.status) ? (
                          <Button type="button" variant="outline" size="sm" className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-blue-200 text-blue-700 dark:border-blue-400/30 dark:text-blue-200")} onClick={rounds.onSend}>
                            <Send className="size-3" />
                            Send to buyer
                          </Button>
                        ) : null}
                      </CardHeader>
                      <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                        {submissions.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                            Nothing sent to the buyer yet.
                          </p>
                        ) : (
                          <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                            <AppGridTable gridId={ROUNDS_GRID_ID} columns={roundColumns} className="text-left text-xs">
                              <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                                <tr>
                                  <AppGridTh column="round" className="px-2 py-2">Round</AppGridTh>
                                  <AppGridTh column="dispatch" className="px-2 py-2">Dispatched</AppGridTh>
                                  <AppGridTh column="options" className="px-2 py-2">Options Sent</AppGridTh>
                                  <AppGridTh column="courier" className="px-2 py-2">Courier / AWB</AppGridTh>
                                  <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                  <AppGridTh column="decision" className="px-2 py-2">Decision</AppGridTh>
                                  <AppGridTh column="approved" className="px-2 py-2">Approved</AppGridTh>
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
                                    <td className={TEXT_CELL_CLASS} title={round.optionsSent ?? undefined}>{round.optionsSent || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={[round.courierName, round.awbNo].filter(Boolean).join(" · ")}>
                                      {[round.courierName, round.awbNo].filter(Boolean).join(" · ") || "-"}
                                    </td>
                                    <td className={TEXT_CELL_CLASS} title={round.dispatchRemarks ?? undefined}>{round.dispatchRemarks || "-"}</td>
                                    <td className={TD_CLASS}>
                                      {round.feedbackStatus ? <ApprovalStatusBadge status={round.feedbackStatus} /> : <span className="text-slate-500">Waiting</span>}
                                    </td>
                                    <td className={cn(TEXT_CELL_CLASS, "font-medium")}>{round.approvedOption || "-"}</td>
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
                          শুধু সর্বশেষ রাউন্ডে বায়ারের সিদ্ধান্ত লেখা যায়; সিদ্ধান্ত না আসা পর্যন্ত সর্বশেষ রাউন্ড ফিরিয়ে নেওয়া যায়। Rejected হলে নতুন অপশন (যেমন ল্যাব ডিপ শেড) আবার পাঠান।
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
                    pageName="Approvals"
                    title="Approval number format (for the whole organization)"
                    defaultFormat={DEFAULT_FORMAT}
                  />
                ) : null}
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
