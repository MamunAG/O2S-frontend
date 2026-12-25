"use client"

import { useEffect, useId, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react"
import { CheckCircle2, Download, FileDown, Loader2, Paperclip, Plus, RotateCcw, Trash2, X } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_BORDERED_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import {
  CELL_INPUT_CLASS,
  FIELD_CLASS,
  FIELD_INPUT_CLASS,
  FieldLabel,
  HEAD_CLASS,
  LINK_CLASS,
  PaymentEditorShell,
  PINNED_CELL_CLASS,
  PINNED_HEAD_CLASS,
  READ_ONLY_FIELD_CLASS,
  ReadOnlyField,
  TD_CLASS,
  TEXT_CELL_CLASS,
} from "@/features/merchandising/payments/component/payment-common"
import { cn } from "@/lib/utils"

import {
  aqlResultOf,
  DEFECT_SEVERITIES,
  defectRateOf,
  emptyDefect,
  formatDay,
  formatQty,
  foundCounts,
  INSPECTION_TYPES,
  inspectionTypeLabel,
  MAX_DEFECTS,
  resultLabel,
  severityLabel,
  todayValue,
  type AttachedFile,
  type DefectLineValues,
  type OrderQuantity,
  type QualityInspectionFormInfo,
  type QualityInspectionFormValues,
} from "../quality-inspection.types"
import { InspectionStatusBadge } from "./active-quality-inspections-section"
import type { QualityInspectionOptionLoader } from "./quality-inspection-filters"

const DEFECTS_GRID_ID = "quality-inspection-defects"
const NO_ITEMS: QualityInspectionOptionLoader = async () => ({ items: [], hasNextPage: false })

/** The dialog's pickers. Style depends on the buyer; Job on buyer + style; PO, colour and shipment on the job + style. */
export type QualityInspectionLookups = {
  buyer: QualityInspectionOptionLoader
  style: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<QualityInspectionOptionLoader>
  job: (params: AppComboboxLoadParams, buyerId: string, styleId: string) => ReturnType<QualityInspectionOptionLoader>
  po: (params: AppComboboxLoadParams, jobId: string, styleId: string) => ReturnType<QualityInspectionOptionLoader>
  color: (params: AppComboboxLoadParams, query: { jobId: string; styleId: string; poId: string }) => ReturnType<QualityInspectionOptionLoader>
  shipment: (
    params: AppComboboxLoadParams,
    query: { buyerId: string; jobId: string; styleId: string; poId: string },
  ) => ReturnType<QualityInspectionOptionLoader>
  defectNames: () => Promise<string[]>
  orderQuantity: (query: { jobId: string; styleId: string; poId: string; colorId: string; shipmentId: string }) => Promise<OrderQuantity>
}

/** The steps the header offers; one left out is not shown. */
export type QualityInspectionActions = {
  onComplete?: () => void
  onReopen?: () => void
  onPdf?: () => void
  downloading?: boolean
  onDelete?: () => void
}

const COUNT_TONE = {
  ok: "text-emerald-700 dark:text-emerald-300",
  over: "text-red-600 dark:text-red-300",
}

export function QualityInspectionFormDialog({
  open,
  mode,
  readOnly: lockedByRecord,
  onAddNew,
  onEdit,
  loading,
  submitting,
  values,
  info,
  errors,
  lookups,
  actions,
  configurationCtx,
  onValuesChange,
  onUploadFile,
  onDownloadFile,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  /** "view": the stored record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** A completed inspection, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: QualityInspectionFormValues
  info: QualityInspectionFormInfo | null
  errors: string[]
  lookups: QualityInspectionLookups
  actions: QualityInspectionActions
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<QualityInspectionFormValues>>
  onUploadFile: (file: File) => Promise<AttachedFile>
  onDownloadFile: (file: AttachedFile) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const datalistId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")

  const buyerId = values.buyer?.value ?? ""
  const styleId = values.style?.value ?? ""
  const jobId = values.job?.value ?? ""
  const poId = values.po?.value ?? ""
  const colorId = values.color?.value ?? ""
  const isFinal = values.inspectionType === "FINAL"
  const shipmentId = isFinal ? (values.shipment?.value ?? "") : ""

  const { style, job, po, color, shipment, defectNames, orderQuantity } = lookups
  // One loader per what it depends on: a picker reloads only when that changes.
  const styleLoader = useMemo<QualityInspectionOptionLoader>(() => (buyerId ? (params) => style(params, buyerId) : NO_ITEMS), [buyerId, style])
  const jobLoader = useMemo<QualityInspectionOptionLoader>(
    () => (buyerId && styleId ? (params) => job(params, buyerId, styleId) : NO_ITEMS),
    [buyerId, job, styleId],
  )
  const poLoader = useMemo<QualityInspectionOptionLoader>(() => (jobId && styleId ? (params) => po(params, jobId, styleId) : NO_ITEMS), [jobId, po, styleId])
  const colorLoader = useMemo<QualityInspectionOptionLoader>(
    () => (jobId && styleId ? (params) => color(params, { jobId, styleId, poId }) : NO_ITEMS),
    [color, jobId, poId, styleId],
  )
  const shipmentLoader = useMemo<QualityInspectionOptionLoader>(
    () => (buyerId && jobId && styleId ? (params) => shipment(params, { buyerId, jobId, styleId, poId }) : NO_ITEMS),
    [buyerId, jobId, poId, shipment, styleId],
  )

  // The defect names offered while typing (the usual ones first): read once per opened dialog.
  const [names, setNames] = useState<string[]>([])
  useEffect(() => {
    if (!open || readOnly) return
    let cancelled = false
    defectNames()
      .then((list) => {
        if (!cancelled) setNames(list ?? [])
      })
      .catch(() => {
        // only suggestions: the field still takes any name
      })
    return () => {
      cancelled = true
    }
  }, [defectNames, open, readOnly])

  // The order (and the shipment's) pieces of what is picked, for the lot quantity.
  const quantityKey = jobId && styleId ? JSON.stringify([jobId, styleId, poId, colorId, shipmentId]) : ""
  const [quantity, setQuantity] = useState<{ key: string; value: OrderQuantity | null }>({ key: "", value: null })
  useEffect(() => {
    if (!open || !quantityKey) return
    let cancelled = false
    orderQuantity({ jobId, styleId, poId, colorId, shipmentId })
      .then((value) => {
        if (!cancelled) setQuantity({ key: quantityKey, value })
      })
      .catch(() => {
        if (!cancelled) setQuantity({ key: quantityKey, value: null })
      })
    return () => {
      cancelled = true
    }
  }, [colorId, jobId, open, orderQuantity, poId, quantityKey, shipmentId, styleId])
  const shownQuantity = quantity.key === quantityKey ? quantity.value : null

  const update = <K extends keyof QualityInspectionFormValues>(key: K, value: QualityInspectionFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  // Another buyer clears what was picked for the old one; another style the job onwards; another job its PO, colour
  // and shipment; another PO the colour and shipment.
  function setBuyer(buyer: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.buyer?.value === buyer?.value
        ? { ...current, buyer }
        : { ...current, buyer, style: null, job: null, po: null, color: null, shipment: null },
    )
  }
  function setStyle(next: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.style?.value === next?.value ? { ...current, style: next } : { ...current, style: next, job: null, po: null, color: null, shipment: null },
    )
  }
  function setJob(next: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.job?.value === next?.value ? { ...current, job: next } : { ...current, job: next, po: null, color: null, shipment: null },
    )
  }
  function setPo(next: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.po?.value === next?.value ? { ...current, po: next } : { ...current, po: next, color: null, shipment: null },
    )
  }

  const updateDefect = (key: string, patch: Partial<DefectLineValues>) =>
    onValuesChange((current) => ({ ...current, defects: current.defects.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))

  async function pickFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (!file) return
    setUploading(true)
    setUploadError("")
    try {
      const uploaded = await onUploadFile(file)
      update("file", uploaded)
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "The file could not be uploaded.")
    } finally {
      setUploading(false)
    }
  }

  function lookupField(props: {
    label: string
    href?: string
    noun: string
    value: AppComboboxOption | null
    onChange: (option: AppComboboxOption | null) => void
    loadItems: QualityInspectionOptionLoader
    placeholder: string
    required?: boolean
  }) {
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required={props.required}>{props.label}</FieldLabel>
          {props.href ? <AppListPageLink href={props.href} label={props.noun} className={LINK_CLASS} /> : null}
        </div>
        {readOnly ? (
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

  function textField(key: "inspectorName" | "inspectionAgency", label: string, placeholder: string, required = false) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={required}>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={values[key]}>{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} maxLength={100} placeholder={placeholder} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  type NumberKey = "lotQuantity" | "sampleSize" | "majorAql" | "minorAql" | "acceptCritical" | "acceptMajor" | "acceptMinor"
  function numberField(key: NumberKey, label: string, opts: { decimal?: boolean; hint?: string } = {}) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className={cn(READ_ONLY_FIELD_CLASS, "justify-end tabular-nums")}>{values[key] || "0"}</p>
        ) : (
          <Input
            value={values[key]}
            inputMode={opts.decimal ? "decimal" : "numeric"}
            placeholder="0"
            title={opts.hint}
            onChange={(event) => update(key, event.target.value)}
            className={cn(FIELD_INPUT_CLASS, "text-right")}
          />
        )}
      </div>
    )
  }

  const found = foundCounts(values.defects)
  const aqlResult = aqlResultOf(values)
  const defectRate = defectRateOf(values)
  const accept = {
    critical: Number(values.acceptCritical) || 0,
    major: Number(values.acceptMajor) || 0,
    minor: Number(values.acceptMinor) || 0,
  }

  const typeLabel = inspectionTypeLabel(values.inspectionType)
  const title = !isEdit
    ? "New quality inspection"
    : readOnly
      ? `${typeLabel} inspection ${info?.inspectionNo ?? ""}`
      : `Edit ${typeLabel.toLowerCase()} inspection ${info?.inspectionNo ?? ""}`
  const description = !isEdit
    ? "ইন্সপেকশনের তথ্য লিখুন: টাইপ (Inline / Mid-line / Final), তারিখ, বায়ার, স্টাইল ও জব (টপ বারে বাছা কোম্পানির), ইন্সপেক্টর, লট ও স্যাম্পল সাইজ, AQL-এর accept সংখ্যা এবং পাওয়া ডিফেক্টগুলো। Final ইন্সপেকশনে শিপমেন্ট বাছলে শিপমেন্টে ফলাফল দেখা যাবে। সেভ করার পর Complete করুন।"
    : readOnly
      ? info?.status === "COMPLETED"
        ? "ইন্সপেকশনটি সম্পন্ন (Completed), তাই বদলানো যাবে না; বদলাতে হলে আগে Reopen করে Draft করুন।"
        : "এই ইন্সপেকশন শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "Draft ইন্সপেকশন বদলানো যাবে; ডিফেক্টগুলো পুরো তালিকা হিসেবে আবার সেভ হয়। কোনো severity-তে accept সংখ্যার বেশি ডিফেক্ট পেলে ফলাফল Fail।"

  const defectColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "name", width: 260 },
    { id: "severity", width: 120 },
    { id: "quantity", width: 90 },
    { id: "remarks", width: 240 },
    ...(readOnly ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]

  const countCell = (label: string, foundCount: number, acceptCount: number) => {
    const over = foundCount > acceptCount
    return (
      <div className="rounded-md border border-slate-200/70 bg-white px-2 py-1 dark:border-white/10 dark:bg-white/3">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
        <p className={cn("text-xs font-semibold tabular-nums", over ? COUNT_TONE.over : COUNT_TONE.ok)}>
          {foundCount} found / {acceptCount} accepted
        </p>
      </div>
    )
  }

  return (
    <PaymentEditorShell
      open={open}
      title={title}
      description={description}
      errors={uploadError ? [...errors, uploadError] : errors}
      loading={loading}
      readOnly={readOnly}
      submitting={submitting}
      isEdit={isEdit}
      configuration={
        configurationCtx
          ? { ctx: configurationCtx, pageName: "Quality Inspection", title: "Quality Inspection", defaultFormat: "QI-{{GrossSerial}}" }
          : undefined
      }
      footerNote={
        <Badge
          variant="outline"
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px]",
            aqlResult === "FAIL" ? "border-red-200 text-red-700 dark:border-red-400/30 dark:text-red-200" : "border-emerald-200 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-200",
          )}
        >
          By the counts: {resultLabel(aqlResult)}
        </Badge>
      }
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Inspection</CardTitle>
            {isEdit && info ? <InspectionStatusBadge status={info.status} result={info.result} /> : null}
          </div>
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {actions.onComplete ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-emerald-200 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-200")}
                  onClick={actions.onComplete}
                >
                  <CheckCircle2 className="size-3" />
                  Complete
                </Button>
              ) : null}
              {actions.onReopen ? (
                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={actions.onReopen}>
                  <RotateCcw className="size-3" />
                  Reopen
                </Button>
              ) : null}
              {actions.onPdf ? (
                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={actions.downloading} onClick={actions.onPdf}>
                  {actions.downloading ? <Loader2 className="size-3 animate-spin" /> : <FileDown className="size-3" />}
                  Report PDF
                </Button>
              ) : null}
              {actions.onDelete ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-red-200 text-red-700 dark:border-red-400/30 dark:text-red-200")}
                  onClick={actions.onDelete}
                >
                  <Trash2 className="size-3" />
                  Delete
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          {isEdit ? <ReadOnlyField label="Inspection No" value={info?.inspectionNo ?? ""} /> : null}
          {isEdit ? <ReadOnlyField label="Company" value={info?.companyName || "-"} /> : null}
          <div className={FIELD_CLASS}>
            <FieldLabel required>Type</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{typeLabel}</p>
            ) : (
              <AppSelect
                value={values.inspectionType}
                options={INSPECTION_TYPES}
                // Only a final inspection names a shipment.
                onValueChange={(inspectionType) =>
                  onValuesChange((current) => ({ ...current, inspectionType, shipment: inspectionType === "FINAL" ? current.shipment : null }))
                }
                triggerClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel required>Inspection Date</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.inspectionDate)}</p>
            ) : (
              <AppDatePicker value={values.inspectionDate} required onValueChange={(value) => update("inspectionDate", value)} className={FIELD_INPUT_CLASS} />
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
            required: true,
          })}
          {lookupField({
            label: "Job",
            href: "/merchandising/production/orders/purchase-order",
            noun: "job",
            value: values.job,
            onChange: setJob,
            loadItems: jobLoader,
            placeholder: values.style ? "This company's jobs of the style" : "Pick the style first",
            required: true,
          })}
          {lookupField({
            label: "PO",
            noun: "PO",
            value: values.po,
            onChange: setPo,
            loadItems: poLoader,
            placeholder: values.job ? "All POs (optional)" : "Pick the job first",
          })}
          {lookupField({
            label: "Colour",
            noun: "colour",
            value: values.color,
            onChange: (next) => update("color", next),
            loadItems: colorLoader,
            placeholder: values.job ? "All colours (optional)" : "Pick the job first",
          })}
          {isFinal
            ? lookupField({
                label: "Shipment",
                href: "/merchandising/production/orders/shipments",
                noun: "shipment",
                value: values.shipment,
                onChange: (next) => update("shipment", next),
                loadItems: shipmentLoader,
                placeholder: values.job ? "The shipment inspected (optional)" : "Pick the job first",
              })
            : null}
          {textField("inspectorName", "Inspector", "Name of the inspector", true)}
          {textField("inspectionAgency", "Agency", "Buyer QA, third party ...")}
          {shownQuantity ? (
            <ReadOnlyField
              label={isFinal && shownQuantity.shipmentQty != null ? "Order / Shipment Qty" : "Order Qty"}
              value={
                isFinal && shownQuantity.shipmentQty != null
                  ? `${formatQty(shownQuantity.orderQty)} / ${formatQty(shownQuantity.shipmentQty)}`
                  : formatQty(shownQuantity.orderQty)
              }
            />
          ) : null}
          {isEdit && info?.status === "COMPLETED" ? (
            <ReadOnlyField label="Completed" value={[formatDay(info.completedDate), info.completedByName].filter(Boolean).join(" · ") || "-"} />
          ) : null}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">AQL Plan</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {defectRate}% defect rate
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 px-3 pb-2 sm:px-4">
          <div className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-7">
            {numberField("lotQuantity", "Lot Qty", { hint: "Pieces offered for inspection" })}
            {numberField("sampleSize", "Sample Size", { hint: "Pieces checked, not more than the lot" })}
            {numberField("majorAql", "Major AQL", { decimal: true, hint: "For the report, e.g. 2.5" })}
            {numberField("minorAql", "Minor AQL", { decimal: true, hint: "For the report, e.g. 4.0" })}
            {numberField("acceptCritical", "Accept Critical")}
            {numberField("acceptMajor", "Accept Major")}
            {numberField("acceptMinor", "Accept Minor")}
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {countCell("Critical", found.critical, accept.critical)}
            {countCell("Major", found.major, accept.major)}
            {countCell("Minor", found.minor, accept.minor)}
          </div>
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              স্যাম্পল সাইজ ও accept সংখ্যা বায়ারের AQL টেবিল (যেমন ANSI Z1.4, General Level II) দেখে লিখুন; ফলাফল এই সংখ্যাগুলোর সাথে পাওয়া ডিফেক্ট মিলিয়ে ঠিক হয়।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Defects</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.defects.length} {values.defects.length === 1 ? "defect" : "defects"}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {found.critical + found.major + found.minor} pieces
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              disabled={values.defects.length >= MAX_DEFECTS}
              onClick={() => onValuesChange((current) => ({ ...current, defects: [...current.defects, emptyDefect()] }))}
            >
              <Plus className="size-3" />
              Add defect
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2 px-3 py-3 sm:px-4">
          {names.length ? (
            <datalist id={datalistId}>
              {names.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          ) : null}
          {values.defects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No defects were found." : "No defects yet. Use Add defect for each defect found (a name and severity once, with its pieces)."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={DEFECTS_GRID_ID} columns={defectColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="name" className="px-2 py-2">Defect</AppGridTh>
                    <AppGridTh column="severity" className="px-2 py-2">Severity</AppGridTh>
                    <AppGridTh column="quantity" className="px-2 py-2 text-right">Pieces</AppGridTh>
                    <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.defects.map((line, index) =>
                    readOnly ? (
                      <tr key={line.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        <td className={TEXT_CELL_CLASS} title={line.defectName}>{line.defectName || "-"}</td>
                        <td className={TEXT_CELL_CLASS}>{severityLabel(line.severity)}</td>
                        <td className={cn(TD_CLASS, "text-right tabular-nums")}>{line.quantity || "0"}</td>
                        <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                      </tr>
                    ) : (
                      <tr key={line.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        <td className="px-1 py-1">
                          <Input
                            value={line.defectName}
                            maxLength={100}
                            list={names.length ? datalistId : undefined}
                            placeholder="Broken stitch, stain ..."
                            aria-label="Defect"
                            {...appGridCell(DEFECTS_GRID_ID, index, 0)}
                            onChange={(event) => updateDefect(line.key, { defectName: event.target.value })}
                            className={CELL_INPUT_CLASS}
                          />
                        </td>
                        <td className="px-1 py-1">
                          <AppSelect
                            value={line.severity}
                            options={DEFECT_SEVERITIES}
                            onValueChange={(severity) => updateDefect(line.key, { severity })}
                            triggerClassName={CELL_INPUT_CLASS}
                          />
                        </td>
                        <td className="px-1 py-1">
                          <Input
                            value={line.quantity}
                            inputMode="numeric"
                            aria-label="Pieces"
                            {...appGridCell(DEFECTS_GRID_ID, index, 1)}
                            onChange={(event) => updateDefect(line.key, { quantity: event.target.value })}
                            className={cn(CELL_INPUT_CLASS, "text-right")}
                          />
                        </td>
                        <td className="px-1 py-1">
                          <Input
                            value={line.remarks}
                            maxLength={500}
                            aria-label="Remarks"
                            {...appGridCell(DEFECTS_GRID_ID, index, 2)}
                            onChange={(event) => updateDefect(line.key, { remarks: event.target.value })}
                            className={CELL_INPUT_CLASS}
                          />
                        </td>
                        <td className={PINNED_CELL_CLASS}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="size-6 rounded-full text-slate-500 hover:text-red-600"
                            aria-label="Remove defect"
                            onClick={() => onValuesChange((current) => ({ ...current, defects: current.defects.filter((item) => item.key !== line.key) }))}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </AppGridTable>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Report & Remarks</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 px-3 pb-2 sm:px-4 lg:grid-cols-2">
          <div className={FIELD_CLASS}>
            <FieldLabel>Report / Photos</FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              {values.file ? (
                <span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border border-slate-200/70 bg-white px-2 py-0.5 text-xs dark:border-white/10 dark:bg-white/3">
                  <Paperclip className="size-3 shrink-0 text-slate-500" />
                  <span className="truncate" title={values.file.name}>{values.file.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-6 rounded-full"
                    title="Download the file"
                    onClick={() => values.file && onDownloadFile(values.file)}
                  >
                    <Download className="size-3" />
                    <span className="sr-only">Download</span>
                  </Button>
                  {readOnly ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-6 rounded-full hover:text-red-600"
                      title="Remove the file"
                      onClick={() => update("file", null)}
                    >
                      <X className="size-3" />
                      <span className="sr-only">Remove</span>
                    </Button>
                  )}
                </span>
              ) : readOnly ? (
                <span className="text-xs text-slate-500 dark:text-slate-400">No file.</span>
              ) : null}
              {readOnly ? null : (
                <>
                  <input ref={fileInputRef} type="file" className="hidden" onChange={(event) => void pickFile(event.target.files?.[0])} />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-md px-2 text-xs"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? <Loader2 className="size-3 animate-spin" /> : <Paperclip className="size-3" />}
                    {values.file ? "Replace file" : "Attach file"}
                  </Button>
                </>
              )}
            </div>
            {readOnly ? null : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">ইন্সপেকশন রিপোর্ট, ছবি বা PDF যুক্ত করুন (সর্বোচ্চ ২০ MB)।</p>
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel>Remarks</FieldLabel>
            {readOnly ? (
              <p className="min-h-7 text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
            ) : (
              <Textarea value={values.remarks} rows={3} maxLength={1000} onChange={(event) => update("remarks", event.target.value)} className="min-h-16 text-xs" />
            )}
          </div>
        </CardContent>
      </Card>
      {!readOnly && values.inspectionDate > todayValue() ? (
        <p className="px-1 text-[11px] text-amber-700 dark:text-amber-300">
          ভবিষ্যতের তারিখের ইন্সপেকশন সেভ করা যাবে, কিন্তু সেই দিন না আসা পর্যন্ত Complete করা যাবে না।
        </p>
      ) : null}
    </PaymentEditorShell>
  )
}
