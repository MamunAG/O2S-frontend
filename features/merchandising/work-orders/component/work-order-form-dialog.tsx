"use client"

import { useMemo, type ReactNode } from "react"
import { ChevronDown, Download, FileDown, FileSpreadsheet, FileText, Loader2, Plus, Send, Trash2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import type { AppConfigurationPlacement } from "@/components/app-configuration-trigger"
import { DocumentNumberFormatPopover } from "@/components/app-document-number-format"
import {
  APP_FORM_SECTION_BODY_CLASS,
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { SettingText } from "@/features/merchandising/gmt-costing/component/gmt-ui"
import { cn } from "@/lib/utils"

import {
  emptyLine,
  formatDay,
  formatMoney,
  formatQty,
  lineAmount,
  type WorkOrderFormInfo,
  type WorkOrderFormValues,
  type WorkOrderLineFormValues,
} from "../work-order.types"
import { ordersMaterial, workOrderTypeInfo, workOrderTypeLabel, type WorkOrderType } from "../work-order.const"
import { WorkOrderStatusBadge } from "./active-work-orders-section"

export type WorkOrderLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

/** The pickers of the dialogs. A line's job, PO and style pickers depend on the line's buyer / job / PO. */
export type WorkOrderLookups = {
  buyer: WorkOrderLoader
  /** The selected company's jobs, of the buyer when one is given. */
  job: (params: AppComboboxLoadParams, buyerId?: string) => ReturnType<WorkOrderLoader>
  /** The POs of the job's lines. */
  po: (params: AppComboboxLoadParams, jobId: string) => ReturnType<WorkOrderLoader>
  /** The styles of the job's lines (of the PO's when given). */
  style: (params: AppComboboxLoadParams, jobId: string, poId?: string) => ReturnType<WorkOrderLoader>
  /** The job's buyer, to fill the line's Buyer when a job is picked; null when it cannot be read. */
  jobBuyer: (jobId: string) => Promise<AppComboboxOption | null>
  supplier: WorkOrderLoader
  currency: WorkOrderLoader
  material: WorkOrderLoader
  color: WorkOrderLoader
  unit: WorkOrderLoader
  embellishment: WorkOrderLoader
  part: WorkOrderLoader
  /** The organization's term lists (Delivery Term, Payment Term, Ship Mode and Port of Loading screens). */
  deliveryTerm: WorkOrderLoader
  paymentTerm: WorkOrderLoader
  shipMode: WorkOrderLoader
  portOfLoading: WorkOrderLoader
  /** The material's unit, to fill an empty Unit cell when an item is picked; null when it has none. */
  materialUnit: (materialId: string) => Promise<AppComboboxOption | null>
}

type ValuesUpdate = WorkOrderFormValues | ((current: WorkOrderFormValues) => WorkOrderFormValues)

/** What a type's own line column gets to draw an editable cell. */
export type WorkOrderLineCell = {
  line: WorkOrderLineFormValues
  /** Keyboard-grid props for this cell's control (R24). */
  gridCell: ReturnType<typeof appGridCell>
  update: (patch: Partial<WorkOrderLineFormValues>) => void
  /** Sets the line's material and, when its Unit is empty, the material's unit. */
  setMaterial: (option: AppComboboxOption | null) => void
  lookups: WorkOrderLookups
}

/**
 * A line column of one work order type (between the common Buyer / Job / PO / Style columns and the common Unit / Qty /
 * Rate ... columns).
 */
export type WorkOrderLineColumn = {
  id: string
  header: ReactNode
  /** Default width in px (R28: every column resizes). */
  width: number
  /** The editable cell (an input or a picker: it joins the keyboard grid). */
  edit: (cell: WorkOrderLineCell) => ReactNode
  /** The read-only text (R31). */
  text: (line: WorkOrderLineFormValues) => string
}

/** What makes one type's dialog its own: title, Bangla description, line columns and the lines' help line. */
export type WorkOrderTypeConfig = {
  type: WorkOrderType
  createDescription: string
  columns: WorkOrderLineColumn[]
  linesHelp: string
}

export type WorkOrderFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** A cancelled work order, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: WorkOrderFormValues
  /** The saved record's number, status and revisions (edit mode). */
  info: WorkOrderFormInfo | null
  errors: string[]
  lookups: WorkOrderLookups
  onValuesChange: (update: ValuesUpdate) => void
  onIssue?: () => void
  issuing: boolean
  /** Edit mode: the work order as PDF / Excel (the API's files). */
  onExport?: (kind: "pdf" | "excel") => void
  exporting: "pdf" | "excel" | null
  /**
   * Shows the type's own Configuration (R29) on the footer's left: its document number format, the organization's page
   * setting "<workOrderType>-document-number-format". Left out (read-only dialog, no organization) to hide it.
   */
  configurationCtx?: ApiContext
  /**
   * The type's Item picker groups in the same Configuration: the organization's page setting
   * "<workOrderType>-item-group-names" (workOrderConfigKey). Left out for a type that orders no material.
   */
  itemGroupNames?: { value: string; canEdit: boolean; onChange: (value: string) => void }
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

const FIELD_CLASS = "min-w-0 space-y-0.5"
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
export const CELL_INPUT_CLASS = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const EDIT_CELL_CLASS = "px-1 py-1 align-middle"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"

const LINK_CLASS = "size-3.5 [&>svg]:size-3"

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className={FIELD_CLASS}>
      <FieldLabel>{label}</FieldLabel>
      <p className="flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200" title={value}>
        {value || "-"}
      </p>
    </div>
  )
}

/** A lookup column's heading with the link to its list page (R22). */
export function LookupHeader({ label, href, noun }: { label: string; href: string; noun: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="truncate">{label}</span>
      <AppListPageLink href={href} label={noun} className={LINK_CLASS} />
    </span>
  )
}

/** A picker in a grid cell (no label of its own, so no link: the column heading has it). */
export function LookupCell({
  value,
  onChange,
  loadItems,
  gridCell,
  placeholder,
}: {
  value: AppComboboxOption | null
  onChange: (option: AppComboboxOption | null) => void
  loadItems: WorkOrderLoader
  gridCell: ReturnType<typeof appGridCell>
  placeholder: string
}) {
  return (
    <AppCombobox
      value={value}
      onValueChange={onChange}
      loadItems={loadItems}
      initialLimit={20}
      searchLimit={20}
      placeholder={placeholder}
      showClear={Boolean(value)}
      inputProps={gridCell}
      inputClassName={CELL_INPUT_CLASS}
      contentClassName="min-w-64"
      itemClassName="py-1.5"
    />
  )
}

/** A text cell of a line. */
export function TextCell({
  value,
  onChange,
  gridCell,
  maxLength,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  gridCell: ReturnType<typeof appGridCell>
  maxLength: number
  placeholder?: string
}) {
  return (
    <Input
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      {...gridCell}
      onChange={(event) => onChange(event.target.value)}
      className={CELL_INPUT_CLASS}
    />
  )
}

/** The shell every type's dialog shares: order fields, the type's line grid, terms, status and revisions, footer. */
export function WorkOrderFormDialog({
  config,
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
  onIssue,
  issuing,
  onExport,
  exporting,
  configurationCtx,
  itemGroupNames,
  onOpenChange,
  onSubmit,
}: WorkOrderFormDialogProps & { config: WorkOrderTypeConfig }) {
  const { type } = config
  const typeInfo = workOrderTypeInfo(type)
  const typeLabel = workOrderTypeLabel(type)
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const isRevision = isEdit && (info?.status === "ISSUED" || info?.status === "ACKNOWLEDGED")
  const material = ordersMaterial(type)
  const totalQuantity = values.lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)
  const totalAmount = values.lines.reduce((sum, line) => sum + lineAmount(line), 0)
  const gridId = `work-order-lines-${type.toLowerCase()}`

  function update<K extends keyof WorkOrderFormValues>(key: K, value: WorkOrderFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: value }))
  }

  function updateLine(key: string, patch: Partial<WorkOrderLineFormValues>) {
    onValuesChange((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }))
  }

  function setMaterial(key: string, option: AppComboboxOption | null) {
    updateLine(key, { material: option })
    if (!option) return
    void lookups.materialUnit(option.value).then((unit) => {
      if (!unit) return
      // Only while the line still has this material and no unit of its own.
      onValuesChange((current) => ({
        ...current,
        lines: current.lines.map((line) =>
          line.key === key && line.material?.value === option.value && !line.uom ? { ...line, uom: unit } : line,
        ),
      }))
    })
  }

  function addLine() {
    onValuesChange((current) => ({ ...current, lines: [...current.lines, emptyLine(current.lines.at(-1))] }))
  }

  // A line's buyer narrows its jobs; another buyer clears the job, PO and style picked for the old one.
  function setBuyer(key: string, buyer: AppComboboxOption | null) {
    onValuesChange((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.key !== key ? line : line.buyer?.value === buyer?.value ? { ...line, buyer } : { ...line, buyer, job: null, po: null, style: null },
      ),
    }))
  }

  // Another job clears the PO and style; the job's buyer fills the Buyer cell once it is read.
  function setJob(key: string, job: AppComboboxOption | null) {
    onValuesChange((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.key !== key || line.job?.value === job?.value ? line : { ...line, job, po: null, style: null },
      ),
    }))
    if (!job) return
    void lookups.jobBuyer(job.value).then((buyer) => {
      if (!buyer) return
      onValuesChange((current) => ({
        ...current,
        lines: current.lines.map((line) => (line.key === key && line.job?.value === job.value ? { ...line, buyer } : line)),
      }))
    })
  }

  // Another PO clears the style (it may not be a style of that PO).
  function setPo(key: string, po: AppComboboxOption | null) {
    onValuesChange((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.key !== key || line.po?.value === po?.value ? line : { ...line, po, style: null },
      ),
    }))
  }

  // One loader per buyer / job / PO, kept while the lookups stay the same: a picker reloads only when what it depends
  // on changes, not on every render.
  const lineLoaders = useMemo(() => {
    const cache = new Map<string, WorkOrderLoader>()
    const cached = (key: string, make: () => WorkOrderLoader) => {
      let loader = cache.get(key)
      if (!loader) {
        loader = make()
        cache.set(key, loader)
      }
      return loader
    }
    const none: WorkOrderLoader = () => Promise.resolve({ items: [], hasNextPage: false })
    return {
      job: (buyerId = "") => cached(`job:${buyerId}`, () => (params) => lookups.job(params, buyerId || undefined)),
      po: (jobId = "") => (jobId ? cached(`po:${jobId}`, () => (params) => lookups.po(params, jobId)) : none),
      style: (jobId = "", poId = "") =>
        jobId ? cached(`style:${jobId}:${poId}`, () => (params) => lookups.style(params, jobId, poId || undefined)) : none,
    }
  }, [lookups])

  function removeLine(key: string) {
    onValuesChange((current) => ({ ...current, lines: current.lines.filter((line) => line.key !== key) }))
  }

  // R28: the line's buyer / job / PO / style, the type's columns, then the common ones; row actions pinned and not
  // resizable.
  const gridColumns: AppGridColumn[] = [
    { id: "sl", width: 40, resizable: false },
    { id: "buyer", width: 140 },
    { id: "job", width: 120 },
    { id: "po", width: 120 },
    { id: "style", width: 140 },
    ...config.columns.map((column) => ({ id: column.id, width: column.width })),
    ...(material ? [{ id: "uom", width: 90 }] : []),
    { id: "qty", width: 90 },
    { id: "rate", width: 85 },
    { id: "delivery", width: 130 },
    { id: "remarks", width: 150 },
    { id: "amount", width: 100 },
    ...(readOnly ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]
  // The keyboard grid's columns, left to right over the editable cells (R24): buyer, job, PO, style, the type's own,
  // then the common ones.
  const LEAD_COLUMNS = 4
  const typeColumnCount = config.columns.length
  const after = LEAD_COLUMNS + typeColumnCount
  const commonIndex = {
    uom: after,
    qty: after + (material ? 1 : 0),
    rate: after + (material ? 2 : 1),
    delivery: after + (material ? 3 : 2),
    remarks: after + (material ? 4 : 3),
  }

  const title = !isEdit
    ? `New ${typeLabel.toLowerCase()} work order`
    : readOnly
      ? `${typeLabel} work order ${info?.woNo ?? ""}`
      : `Edit ${typeLabel.toLowerCase()} work order ${info?.woNo ?? ""}`
  const description = !isEdit
    ? config.createDescription
    : readOnly
      ? "এই ওয়ার্ক অর্ডারটি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : isRevision
        ? "ইস্যু করা ওয়ার্ক অর্ডার সেভ করলে নতুন রিভিশন হয় এবং এটি আবার ইস্যু হয়; Revision Reason লিখতে হবে।"
        : "লাইন, দাম ও শর্তাবলি পরিবর্তন করুন। ইস্যু করার আগে ড্রাফট যতবার খুশি সেভ করা যায়।"

  function textField(key: "finalDestination", label: string, maxLength: number) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className="flex h-7 items-center truncate text-xs text-slate-700 dark:text-slate-200">{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} maxLength={maxLength} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function lookupField(props: {
    label: string
    href: string
    noun: string
    value: AppComboboxOption | null
    onChange: (option: AppComboboxOption | null) => void
    loadItems: WorkOrderLoader
    placeholder: string
    locked?: boolean
    /** Default true; an optional lookup can be cleared. */
    required?: boolean
  }) {
    const fixed = readOnly || props.locked
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required={props.required ?? true}>{props.label}</FieldLabel>
          <AppListPageLink href={props.href} label={props.noun} className={LINK_CLASS} />
        </div>
        {fixed ? (
          <p className="flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200" title={props.value?.label}>
            {props.value?.label || "-"}
          </p>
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

  // R29: the same popover in the footer (from sm up) and as an icon beside the title (mobile).
  const renderConfiguration = (placement: AppConfigurationPlacement) =>
    configurationCtx ? (
      <DocumentNumberFormatPopover
        placement={placement}
        ctx={configurationCtx}
        pageName={typeInfo.documentNumberFormat}
        title={`${typeLabel} work order number format (for the whole organization)`}
        defaultFormat={typeInfo.defaultDocumentNumberFormat}
      >
        {itemGroupNames ? (
          <SettingText
            label="Item groups"
            hint="Item কলামে শুধু এই গ্রুপগুলোর ম্যাটেরিয়াল দেখাবে (কমা দিয়ে আলাদা করুন, নামের যেকোনো অংশ)। খালি রাখলে সব ম্যাটেরিয়াল দেখাবে।"
            value={itemGroupNames.value}
            disabled={!itemGroupNames.canEdit}
            onChange={itemGroupNames.onChange}
          />
        ) : null}
      </DocumentNumberFormatPopover>
    ) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] sm:rounded-lg 2xl:w-[min(1400px,calc(100vw-4rem))] 2xl:max-w-[min(1400px,calc(100vw-4rem))] dark:border-white/10 dark:bg-[#080a14]">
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
                  {info ? <WorkOrderStatusBadge record={{ status: info.status, revisionNo: info.revisionNo }} /> : null}
                </DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {renderConfiguration("header")}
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
                  <Skeleton className="h-80 rounded-lg" />
                </div>
              ) : (
                <>
                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Order</CardTitle>
                      {isEdit ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {onIssue ? (
                            <Button type="button" variant="outline" size="sm" className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-blue-200 text-blue-700 dark:border-blue-400/30 dark:text-blue-200")} disabled={issuing || submitting} onClick={onIssue}>
                              {issuing ? <Loader2 className="size-3 animate-spin" /> : <Send className="size-3" />}
                              Issue
                            </Button>
                          ) : null}
                          {onExport ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={exporting != null}>
                                  {exporting ? <Loader2 className="size-3 animate-spin" /> : <Download className="size-3" />}
                                  Export
                                  <ChevronDown className="size-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuItem className="text-xs" onSelect={() => onExport("pdf")}>
                                  <FileDown className="size-3.5" />
                                  Export PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem className="text-xs" onSelect={() => onExport("excel")}>
                                  <FileSpreadsheet className="size-3.5" />
                                  Export Excel
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : null}
                        </div>
                      ) : null}
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {isEdit ? <ReadOnlyField label="WO No" value={info?.woNo ?? ""} /> : null}
                      <div className={FIELD_CLASS}>
                        <FieldLabel required>WO Date</FieldLabel>
                        {readOnly ? (
                          <p className="flex h-7 items-center text-xs">{formatDay(values.woDate)}</p>
                        ) : (
                          <AppDatePicker value={values.woDate} onValueChange={(woDate) => update("woDate", woDate)} required className={FIELD_INPUT_CLASS} />
                        )}
                      </div>
                      {isEdit ? <ReadOnlyField label="Company" value={info?.companyName ?? ""} /> : null}
                      {lookupField({
                        label: "Supplier",
                        href: "/app-config/data/suppliers",
                        noun: "supplier",
                        value: values.supplier,
                        onChange: (supplier) => update("supplier", supplier),
                        loadItems: lookups.supplier,
                        placeholder: "Search supplier",
                        locked: isRevision,
                      })}
                      {lookupField({
                        label: "Currency",
                        href: "/app-config/data/currencies",
                        noun: "currency",
                        value: values.currency,
                        onChange: (currency) => update("currency", currency),
                        loadItems: lookups.currency,
                        placeholder: "Search currency",
                      })}
                      {isRevision && !readOnly ? (
                        <div className={cn(FIELD_CLASS, "sm:col-span-2 xl:col-span-4")}>
                          <FieldLabel required>Revision Reason</FieldLabel>
                          <Input
                            value={values.revisionReason}
                            maxLength={1000}
                            placeholder="What changed and why"
                            onChange={(event) => update("revisionReason", event.target.value)}
                            className={FIELD_INPUT_CLASS}
                          />
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            সেভ করলে Rev. নম্বর এক বাড়বে, সাপ্লায়ারের acknowledgement মুছে যাবে এবং ওয়ার্ক অর্ডারটি আবার ইস্যু হবে। ইস্যু করা ওয়ার্ক অর্ডারের Supplier বদলানো যায় না।
                          </p>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex items-center gap-3">
                        <CardTitle className="text-sm">{typeLabel} Lines</CardTitle>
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
                            <AppGridTable gridId={gridId} columns={gridColumns} className="text-left text-xs">
                              <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                                <tr>
                                  <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                  <AppGridTh column="buyer" className="px-2 py-2">
                                    <LookupHeader label="Buyer" href="/merchandising/masters/buyers" noun="buyer" />
                                  </AppGridTh>
                                  <AppGridTh column="job" className="px-2 py-2">
                                    <LookupHeader label="Job *" href="/merchandising/production/orders/purchase-order" noun="job" />
                                  </AppGridTh>
                                  <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                                  <AppGridTh column="style" className="px-2 py-2">
                                    <LookupHeader label="Style" href="/merchandising/masters/styles" noun="style" />
                                  </AppGridTh>
                                  {config.columns.map((column) => (
                                    <AppGridTh key={column.id} column={column.id} className="px-2 py-2">{column.header}</AppGridTh>
                                  ))}
                                  {material ? (
                                    <AppGridTh column="uom" className="px-2 py-2">
                                      <LookupHeader label="Unit" href="/app-config/data/units" noun="unit" />
                                    </AppGridTh>
                                  ) : null}
                                  <AppGridTh column="qty" className="px-2 py-2 text-right">{material ? "Qty" : "Qty (Pcs)"}</AppGridTh>
                                  <AppGridTh column="rate" className="px-2 py-2 text-right">{material ? "Rate" : "Rate / Pc"}</AppGridTh>
                                  <AppGridTh column="delivery" className="px-2 py-2">Delivery Date</AppGridTh>
                                  <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                  <AppGridTh column="amount" className="px-2 py-2 text-right" title="Amount = Qty x Rate">Amount</AppGridTh>
                                  {readOnly ? null : (
                                    <AppGridTh column="actions" className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]">
                                      <span className="sr-only">Actions</span>
                                    </AppGridTh>
                                  )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                                {values.lines.map((line, index) => {
                                  const cell = (column: number): WorkOrderLineCell => ({
                                    line,
                                    gridCell: appGridCell(gridId, index, column),
                                    update: (patch) => updateLine(line.key, patch),
                                    setMaterial: (option) => setMaterial(line.key, option),
                                    lookups,
                                  })
                                  return (
                                    <tr key={line.key} className="bg-white dark:bg-transparent">
                                      <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                      {readOnly ? (
                                        <>
                                          <td className={TEXT_CELL_CLASS} title={line.buyer?.label}>{line.buyer?.label || "-"}</td>
                                          <td className={TEXT_CELL_CLASS} title={line.job?.label}>{line.job?.label || "-"}</td>
                                          <td className={TEXT_CELL_CLASS} title={line.po?.label}>{line.po?.label || "-"}</td>
                                          <td className={TEXT_CELL_CLASS} title={line.style?.label}>{line.style?.label || "-"}</td>
                                        </>
                                      ) : (
                                        <>
                                          <td className={EDIT_CELL_CLASS}>
                                            <LookupCell value={line.buyer} onChange={(buyer) => setBuyer(line.key, buyer)} loadItems={lookups.buyer} gridCell={appGridCell(gridId, index, 0)} placeholder="Buyer" />
                                          </td>
                                          <td className={EDIT_CELL_CLASS}>
                                            <LookupCell value={line.job} onChange={(job) => setJob(line.key, job)} loadItems={lineLoaders.job(line.buyer?.value)} gridCell={appGridCell(gridId, index, 1)} placeholder="Job" />
                                          </td>
                                          <td className={EDIT_CELL_CLASS}>
                                            <LookupCell value={line.po} onChange={(po) => setPo(line.key, po)} loadItems={lineLoaders.po(line.job?.value)} gridCell={appGridCell(gridId, index, 2)} placeholder={line.job ? "PO" : "Pick a job"} />
                                          </td>
                                          <td className={EDIT_CELL_CLASS}>
                                            <LookupCell value={line.style} onChange={(style) => updateLine(line.key, { style })} loadItems={lineLoaders.style(line.job?.value, line.po?.value)} gridCell={appGridCell(gridId, index, 3)} placeholder={line.job ? "Style" : "Pick a job"} />
                                          </td>
                                        </>
                                      )}
                                      {config.columns.map((column, columnIndex) =>
                                        readOnly ? (
                                          <td key={column.id} className={TEXT_CELL_CLASS} title={column.text(line)}>{column.text(line) || "-"}</td>
                                        ) : (
                                          <td key={column.id} className={EDIT_CELL_CLASS}>{column.edit(cell(LEAD_COLUMNS + columnIndex))}</td>
                                        ),
                                      )}
                                      {readOnly ? (
                                        <>
                                          {material ? <td className={TEXT_CELL_CLASS} title={line.uom?.label}>{line.uom?.label || "-"}</td> : null}
                                          <td className={NUM_CELL_CLASS}>{formatQty(Number(line.quantity))}</td>
                                          <td className={NUM_CELL_CLASS}>{line.unitPrice || "0"}</td>
                                          <td className={TEXT_CELL_CLASS}>{formatDay(line.deliveryDate)}</td>
                                          <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                                        </>
                                      ) : (
                                        <>
                                          {material ? (
                                            <td className={EDIT_CELL_CLASS}>
                                              <LookupCell value={line.uom} onChange={(uom) => updateLine(line.key, { uom })} loadItems={lookups.unit} gridCell={appGridCell(gridId, index, commonIndex.uom)} placeholder="Unit" />
                                            </td>
                                          ) : null}
                                          <td className={EDIT_CELL_CLASS}>
                                            <Input value={line.quantity} inputMode="decimal" {...appGridCell(gridId, index, commonIndex.qty)} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} className={cn(CELL_INPUT_CLASS, "text-right")} />
                                          </td>
                                          <td className={EDIT_CELL_CLASS}>
                                            <Input value={line.unitPrice} inputMode="decimal" {...appGridCell(gridId, index, commonIndex.rate)} onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })} className={cn(CELL_INPUT_CLASS, "text-right")} />
                                          </td>
                                          <td className={EDIT_CELL_CLASS}>
                                            <AppDatePicker value={line.deliveryDate} {...appGridCell(gridId, index, commonIndex.delivery)} onValueChange={(deliveryDate) => updateLine(line.key, { deliveryDate })} className={CELL_INPUT_CLASS} />
                                          </td>
                                          <td className={EDIT_CELL_CLASS}>
                                            <TextCell value={line.remarks} maxLength={1000} gridCell={appGridCell(gridId, index, commonIndex.remarks)} onChange={(remarks) => updateLine(line.key, { remarks })} />
                                          </td>
                                        </>
                                      )}
                                      <td className={NUM_CELL_CLASS}>{formatMoney(lineAmount(line))}</td>
                                      {readOnly ? null : (
                                        <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                          <Button type="button" variant="ghost" size="icon-sm" className="size-6 rounded-full text-slate-500 hover:text-red-600" title="Remove this line" onClick={() => removeLine(line.key)}>
                                            <Trash2 className="size-3" />
                                            <span className="sr-only">Remove line</span>
                                          </Button>
                                        </td>
                                      )}
                                    </tr>
                                  )
                                })}
                              </tbody>
                            </AppGridTable>
                          </div>
                          {readOnly ? null : <p className="text-[11px] text-slate-500 dark:text-slate-400">{config.linesHelp}</p>}
                        </>
                      )}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Terms</CardTitle>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-3 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {lookupField({
                        label: "Delivery Term",
                        href: "/merchandising/masters/delivery-terms",
                        noun: "delivery term",
                        value: values.deliveryTerm,
                        onChange: (deliveryTerm) => update("deliveryTerm", deliveryTerm),
                        loadItems: lookups.deliveryTerm,
                        placeholder: "Search delivery term",
                        required: false,
                      })}
                      {lookupField({
                        label: "Ship Mode",
                        href: "/merchandising/masters/ship-modes",
                        noun: "ship mode",
                        value: values.shipMode,
                        onChange: (shipMode) => update("shipMode", shipMode),
                        loadItems: lookups.shipMode,
                        placeholder: "Search ship mode",
                        required: false,
                      })}
                      {lookupField({
                        label: "Port of Loading",
                        href: "/merchandising/masters/ports-of-loading",
                        noun: "port of loading",
                        value: values.portOfLoading,
                        onChange: (portOfLoading) => update("portOfLoading", portOfLoading),
                        loadItems: lookups.portOfLoading,
                        placeholder: "Search port of loading",
                        required: false,
                      })}
                      {textField("finalDestination", "Final Destination", 100)}
                      <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                        {lookupField({
                          label: "Payment Term",
                          href: "/merchandising/masters/payment-terms",
                          noun: "payment term",
                          value: values.paymentTerm,
                          onChange: (paymentTerm) => update("paymentTerm", paymentTerm),
                          loadItems: lookups.paymentTerm,
                          placeholder: "Search payment term",
                          required: false,
                        })}
                      </div>
                      <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                        <FieldLabel>Terms and Conditions</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.termsAndConditions || "-"}</p>
                        ) : (
                          <Textarea rows={4} maxLength={4000} value={values.termsAndConditions} onChange={(event) => update("termsAndConditions", event.target.value)} className="min-h-20 text-xs" />
                        )}
                      </div>
                      <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                        <FieldLabel>Remarks</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
                        ) : (
                          <Textarea rows={4} maxLength={1000} value={values.remarks} onChange={(event) => update("remarks", event.target.value)} className="min-h-20 text-xs" />
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {isEdit && info ? (
                    <Card className={APP_FORM_SECTION_CARD_CLASS}>
                      <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                        <CardTitle className="text-sm">Status and Revisions</CardTitle>
                      </CardHeader>
                      <CardContent className={cn(APP_FORM_SECTION_BODY_CLASS, "space-y-2")}>
                        <div className="grid gap-x-3 gap-y-1.5 sm:grid-cols-3">
                          <ReadOnlyField label="Issued" value={info.issuedDate} />
                          <ReadOnlyField label="Acknowledged" value={info.acknowledged} />
                          {info.cancelled ? <ReadOnlyField label="Cancelled" value={info.cancelled} /> : null}
                        </div>
                        {info.revisions.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">No revisions yet.</p>
                        ) : (
                          <ul className="divide-y divide-slate-200/70 rounded-lg border border-slate-200/70 text-xs dark:divide-white/10 dark:border-white/10">
                            {info.revisions.map((revision) => (
                              <li key={revision.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-1.5">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">Rev. {revision.revisionNo}</span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {formatDay(revision.createdDate)}
                                  {revision.createdByName ? ` · ${revision.createdByName}` : ""}
                                </span>
                                <span className="min-w-0 flex-1 text-slate-700 dark:text-slate-200">{revision.reason}</span>
                              </li>
                            ))}
                          </ul>
                        )}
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
                {renderConfiguration("footer")}
                <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">Qty {formatQty(totalQuantity)}</Badge>
                <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                  Amount {formatMoney(totalAmount)} {values.currency?.label ?? ""}
                </Badge>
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
