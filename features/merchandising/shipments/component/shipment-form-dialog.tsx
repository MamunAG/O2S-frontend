"use client"

import { useMemo, useState, type ReactNode } from "react"
import { Ban, FileText, Loader2, PackageCheck, Plus, RotateCcw, Ship, Trash2, Undo2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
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
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { InvoiceStatusBadge } from "@/features/merchandising/commercial-invoices/component/active-commercial-invoices-section"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { cn } from "@/lib/utils"

import {
  formatDay,
  formatQty,
  isGoneShipment,
  lineBalance,
  lineKey,
  poLineToValues,
  todayValue,
  totalQuantity,
  type ShipmentFormInfo,
  type ShipmentFormValues,
  type ShipmentLineValues,
  type ShipmentPoLine,
} from "../shipment.types"
import { FinalInspectionBadge, OverdueBadge, REVERT_LABELS, ShipmentStatusBadge } from "./active-shipments-section"
import type { ShipmentOptionLoader } from "./shipment-filters"
import { ShipmentLinesDialog } from "./shipment-lines-dialog"

export type ShipmentLookups = {
  buyer: ShipmentOptionLoader
  shipMode: ShipmentOptionLoader
  deliveryTerm: ShipmentOptionLoader
  portOfLoading: ShipmentOptionLoader
  portOfDischarge: ShipmentOptionLoader
  forwarder: ShipmentOptionLoader
  /** The buyer's jobs in the selected company. */
  job: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<ShipmentOptionLoader>
  po: (params: AppComboboxLoadParams, jobId: string) => ReturnType<ShipmentOptionLoader>
  /** The job's lines; the shipment being edited is left out of the other shipments. */
  poLines: (jobId: string, poId: string | undefined, shipmentId: string | null) => Promise<ShipmentPoLine[]>
}

/** The status steps the editor offers for the stored shipment; a step left out is not offered. */
export type ShipmentStepActions = {
  onBook?: () => void
  onShip?: () => void
  onArrive?: () => void
  onCancel?: () => void
  onReopen?: () => void
  onRevert?: () => void
  onDelete?: () => void
}

type ValuesUpdate = ShipmentFormValues | ((current: ShipmentFormValues) => ShipmentFormValues)

export type ShipmentFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** A cancelled shipment, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: ShipmentFormValues
  /** The saved record's number, company and status (edit mode). */
  info: ShipmentFormInfo | null
  errors: string[]
  lookups: ShipmentLookups
  onValuesChange: (update: ValuesUpdate) => void
  steps: ShipmentStepActions
  /** Shows the Configuration (R29): the organization's "Shipment" number format. Left out to hide it. */
  configurationCtx?: ApiContext
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

const FIELD_CLASS = "min-w-0 space-y-0.5"
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
const CELL_INPUT_CLASS = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
const TD_CLASS = "px-2 py-1.5 align-middle text-xs text-slate-700 dark:text-slate-200"
const TEXT_CELL_CLASS = cn(TD_CLASS, "truncate")
const NUM_CELL_CLASS = cn(TD_CLASS, "text-right tabular-nums")
const READ_ONLY_FIELD_CLASS =
  "flex h-7 min-w-0 items-center truncate rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
const LINK_CLASS = "size-3.5 [&>svg]:size-3"

const LINES_GRID_ID = "shipment-lines"
const DEFAULT_FORMAT = "SHP-{{GrossSerial}}"

const NO_ITEMS: ShipmentOptionLoader = () => Promise.resolve({ items: [], hasNextPage: false })

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

type TextKey = "finalDestination" | "bookingNo" | "vesselName" | "voyageNo" | "containerNo" | "blAwbNo"
type NumberKey = "cartonQty" | "grossWeight" | "netWeight" | "cbm"
type DayKey = "plannedExFactoryDate" | "etd" | "eta" | "actualExFactoryDate" | "actualArrivalDate"
type LookupKey = "shipMode" | "deliveryTerm" | "portOfLoading" | "portOfDischarge" | "forwarder"

export function ShipmentFormDialog({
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
  steps,
  configurationCtx,
  onOpenChange,
  onSubmit,
}: ShipmentFormDialogProps) {
  const [linesPickerOpen, setLinesPickerOpen] = useState(false)
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const status = info?.status
  // Gone (shipped / arrived): the buyer and the lines stay until the shipment is reverted to Booked.
  const gone = isGoneShipment(status)
  const booked = status === "BOOKED"
  const linesLocked = readOnly || gone
  const cargoFromPacking = Boolean(info?.packingListNo)

  const buyerId = values.buyer?.value ?? ""
  const { job, po, poLines } = lookups
  // One loader per buyer: the job picker reloads only when the buyer changes.
  const jobLoader = useMemo<ShipmentOptionLoader>(() => (buyerId ? (params) => job(params, buyerId) : NO_ITEMS), [buyerId, job])
  const poLoaderFor = useMemo(() => (jobId: string): ShipmentOptionLoader => (params) => po(params, jobId), [po])
  const existingKeys = useMemo(() => new Set(values.lines.map(lineKey)), [values.lines])
  const total = totalQuantity(values.lines)

  function update<K extends keyof ShipmentFormValues>(key: K, value: ShipmentFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: value }))
  }

  // Another buyer clears the lines: they are the old buyer's jobs.
  function setBuyer(buyer: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.buyer?.value === buyer?.value ? { ...current, buyer } : { ...current, buyer, lines: [] },
    )
  }

  function updateLine(key: string, patch: Partial<ShipmentLineValues>) {
    onValuesChange((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }))
  }

  function removeLine(key: string) {
    onValuesChange((current) => ({ ...current, lines: current.lines.filter((line) => line.key !== key) }))
  }

  function addLines(picked: ShipmentPoLine[]) {
    onValuesChange((current) => {
      const have = new Set(current.lines.map(lineKey))
      return { ...current, lines: [...current.lines, ...picked.filter((line) => !have.has(lineKey(line))).map(poLineToValues)] }
    })
  }

  const title = !isEdit
    ? "New shipment"
    : readOnly
      ? `Shipment ${info?.shipmentNo ?? ""}`
      : `Edit shipment ${info?.shipmentNo ?? ""}`
  const description = !isEdit
    ? "বায়ার, পরিকল্পিত ex-factory তারিখ ও রুট দিন, তারপর Add PO lines দিয়ে জবের লাইন (PO + Style + Colour + Size) যোগ করুন। শিপমেন্টটি টপ বারের কোম্পানির হবে; সেভ করার পর এখান থেকেই Book, Ship ও Arrive করা যাবে।"
    : readOnly
      ? "এই শিপমেন্টটি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : gone
        ? "শিপমেন্টটি কোম্পানি ছেড়ে গেছে, তাই Buyer ও লাইন আর বদলানো যাবে না (আগে Back to Booked করুন); বুকিং, কার্গো ও actual তারিখ সংশোধন করা যাবে।"
        : booked
          ? "বুক করা শিপমেন্টে Ship Mode, Forwarder ও ETD খালি করা যাবে না; বাকি সব বদলানো যাবে।"
          : "শিপমেন্টের তথ্য ও লাইন পরিবর্তন করুন। বুক করতে Ship Mode, Forwarder ও ETD সেভ থাকতে হবে।"

  function lookupField(key: LookupKey, props: { label: string; href: string; noun: string; loadItems: ShipmentOptionLoader; required?: boolean }) {
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required={props.required}>{props.label}</FieldLabel>
          <AppListPageLink href={props.href} label={props.noun} className={LINK_CLASS} />
        </div>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={values[key]?.label}>{values[key]?.label || "-"}</p>
        ) : (
          <AppCombobox
            value={values[key]}
            onValueChange={(option) => update(key, option)}
            loadItems={props.loadItems}
            initialLimit={20}
            searchLimit={20}
            placeholder={`Search ${props.noun}`}
            showClear={Boolean(values[key]) && !props.required}
            inputClassName={FIELD_INPUT_CLASS}
          />
        )}
      </div>
    )
  }

  function textField(key: TextKey, label: string, maxLength: number, placeholder?: string, wide = false) {
    return (
      <div className={cn(FIELD_CLASS, wide && "sm:col-span-2")}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={values[key]}>{values[key] || "-"}</p>
        ) : (
          <Input
            value={values[key]}
            maxLength={maxLength}
            placeholder={placeholder}
            onChange={(event) => update(key, event.target.value)}
            className={FIELD_INPUT_CLASS}
          />
        )}
      </div>
    )
  }

  function numberField(key: NumberKey, label: string, placeholder?: string) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {/* While a packing list exists the cargo is its totals: the API keeps them whatever is sent. */}
        {readOnly || cargoFromPacking ? (
          <p className={cn(READ_ONLY_FIELD_CLASS, "justify-end tabular-nums")}>{values[key] ? formatQty(Number(values[key])) : "-"}</p>
        ) : (
          <Input
            value={values[key]}
            inputMode={key === "cartonQty" ? "numeric" : "decimal"}
            placeholder={placeholder}
            onChange={(event) => update(key, event.target.value)}
            className={cn(FIELD_INPUT_CLASS, "text-right")}
          />
        )}
      </div>
    )
  }

  function dayField(key: DayKey, label: string, options: { required?: boolean; min?: string; max?: string; editable?: boolean } = {}) {
    const editable = !readOnly && (options.editable ?? true)
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={options.required}>{label}</FieldLabel>
        {editable ? (
          <AppDatePicker
            value={values[key]}
            min={options.min || undefined}
            max={options.max || undefined}
            required={options.required}
            onValueChange={(value) => update(key, value)}
            className={FIELD_INPUT_CLASS}
          />
        ) : (
          <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values[key])}</p>
        )}
      </div>
    )
  }

  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 44 },
    { id: "job", width: 120 },
    { id: "po", width: 120 },
    { id: "style", width: 120 },
    { id: "color", width: 120 },
    { id: "size", width: 70 },
    { id: "delivery", width: 100 },
    { id: "order", width: 80 },
    { id: "other", width: 90 },
    { id: "qty", width: 100 },
    { id: "balance", width: 90 },
    { id: "remarks", width: 200 },
    ...(linesLocked ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]

  const stepButton = (label: string, icon: ReactNode, onClick: (() => void) | undefined, tone?: "danger") =>
    onClick ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(
          APP_FORM_SECTION_BUTTON_CLASS,
          tone === "danger"
            ? "border-red-200 text-red-700 dark:border-red-400/30 dark:text-red-200"
            : "border-blue-200 text-blue-700 dark:border-blue-400/30 dark:text-blue-200",
        )}
        onClick={onClick}
      >
        {icon}
        {label}
      </Button>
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
                  {info ? <ShipmentStatusBadge status={info.status} /> : null}
                  {info?.isOverdue ? <OverdueBadge /> : null}
                </DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configurationCtx}
                    pageName="Shipment"
                    title="Shipment number format (for the whole organization)"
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
                  <Skeleton className="h-36 rounded-lg" />
                  <Skeleton className="h-64 rounded-lg" />
                </div>
              ) : (
                <>
                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Shipment</CardTitle>
                      {isEdit ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {stepButton("Book", <Ship className="size-3" />, steps.onBook)}
                          {stepButton("Mark shipped", <Ship className="size-3" />, steps.onShip)}
                          {stepButton("Mark arrived", <PackageCheck className="size-3" />, steps.onArrive)}
                          {stepButton("Reopen", <RotateCcw className="size-3" />, steps.onReopen)}
                          {stepButton(REVERT_LABELS[status ?? "PLANNED"] ?? "One step back", <Undo2 className="size-3" />, steps.onRevert)}
                          {stepButton("Cancel shipment", <Ban className="size-3" />, steps.onCancel, "danger")}
                          {stepButton("Delete", <Trash2 className="size-3" />, steps.onDelete, "danger")}
                        </div>
                      ) : null}
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {isEdit ? (
                        <>
                          <div className={FIELD_CLASS}>
                            <FieldLabel>Shipment No</FieldLabel>
                            <p className={READ_ONLY_FIELD_CLASS}>{info?.shipmentNo || "-"}</p>
                          </div>
                          <div className={FIELD_CLASS}>
                            <FieldLabel>Company</FieldLabel>
                            <p className={READ_ONLY_FIELD_CLASS} title={info?.companyName}>{info?.companyName || "-"}</p>
                          </div>
                        </>
                      ) : null}
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel required>Buyer</FieldLabel>
                          <AppListPageLink href="/merchandising/masters/buyers" label="buyer" className={LINK_CLASS} />
                        </div>
                        {readOnly || gone ? (
                          <p className={READ_ONLY_FIELD_CLASS} title={values.buyer?.label}>{values.buyer?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.buyer}
                            onValueChange={setBuyer}
                            loadItems={lookups.buyer}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder="Search buyer"
                            showClear={Boolean(values.buyer)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      {dayField("plannedExFactoryDate", "Planned Ex-Factory", { required: true })}
                      {info?.bookedDate ? (
                        <div className={FIELD_CLASS}>
                          <FieldLabel>Booked On</FieldLabel>
                          <p className={READ_ONLY_FIELD_CLASS}>{formatDay(info.bookedDate)}</p>
                        </div>
                      ) : null}
                      {gone ? dayField("actualExFactoryDate", "Actual Ex-Factory", { required: true, max: todayValue() }) : null}
                      {status === "ARRIVED"
                        ? dayField("actualArrivalDate", "Arrival Date", { required: true, min: values.actualExFactoryDate, max: todayValue() })
                        : null}
                      {info?.cancelled ? (
                        <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
                          <FieldLabel>Cancelled</FieldLabel>
                          <p className={READ_ONLY_FIELD_CLASS} title={info.cancelled}>{info.cancelled}</p>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Route &amp; Booking</CardTitle>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {lookupField("shipMode", {
                        label: "Ship Mode",
                        href: "/merchandising/masters/ship-modes",
                        noun: "ship mode",
                        loadItems: lookups.shipMode,
                        required: booked,
                      })}
                      {lookupField("deliveryTerm", {
                        label: "Delivery Term (Incoterm)",
                        href: "/merchandising/masters/delivery-terms",
                        noun: "delivery term",
                        loadItems: lookups.deliveryTerm,
                      })}
                      {lookupField("portOfLoading", {
                        label: "Port of Loading",
                        href: "/merchandising/masters/ports-of-loading",
                        noun: "port of loading",
                        loadItems: lookups.portOfLoading,
                      })}
                      {lookupField("portOfDischarge", {
                        label: "Port of Discharge",
                        href: "/merchandising/masters/ports-of-discharge",
                        noun: "port of discharge",
                        loadItems: lookups.portOfDischarge,
                      })}
                      {textField("finalDestination", "Final Destination", 100, "Buyer's warehouse / city")}
                      {lookupField("forwarder", {
                        label: "Forwarder",
                        href: "/merchandising/masters/forwarders",
                        noun: "forwarder",
                        loadItems: lookups.forwarder,
                        required: booked,
                      })}
                      {textField("bookingNo", "Booking No", 50)}
                      {textField("vesselName", "Vessel / Flight", 100)}
                      {textField("voyageNo", "Voyage No", 50)}
                      {textField("containerNo", "Container No", 200, "One or more, comma separated")}
                      {textField("blAwbNo", "B/L / AWB No", 50)}
                      {dayField("etd", "ETD", { required: booked })}
                      {dayField("eta", "ETA", { min: values.etd })}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">Cargo</CardTitle>
                        {cargoFromPacking ? (
                          <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]" title="The cargo figures are the packing list's totals">
                            From packing list {info?.packingListNo}
                          </Badge>
                        ) : null}
                      </div>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {numberField("cartonQty", "Cartons")}
                      {numberField("grossWeight", "Gross Weight (kg)")}
                      {numberField("netWeight", "Net Weight (kg)")}
                      {numberField("cbm", "CBM")}
                      {isEdit ? (
                        <>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel>Packing List</FieldLabel>
                              <AppListPageLink href="/merchandising/production/orders/packing-lists" label="packing list" className={LINK_CLASS} />
                            </div>
                            <p className={READ_ONLY_FIELD_CLASS}>{info?.packingListNo || "Not made yet"}</p>
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel>Commercial Invoice</FieldLabel>
                              <AppListPageLink href="/commercial/lc/commercial-invoices" label="commercial invoice" className={LINK_CLASS} />
                            </div>
                            <p className={cn(READ_ONLY_FIELD_CLASS, "gap-1.5")}>
                              <span className="truncate">{info?.commercialInvoiceNo || "Not made yet"}</span>
                              {info?.commercialInvoiceNo ? <InvoiceStatusBadge status={info.commercialInvoiceStatus} /> : null}
                            </p>
                          </div>
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel>Final Inspection</FieldLabel>
                              <AppListPageLink href="/quality/inspections" label="quality inspection" className={LINK_CLASS} />
                            </div>
                            <p className={cn(READ_ONLY_FIELD_CLASS, "gap-1.5")} title={info?.finalInspectionNos || undefined}>
                              <FinalInspectionBadge status={info?.finalInspectionStatus} />
                              <span className="truncate">{info?.finalInspectionNos || "-"}</span>
                            </p>
                          </div>
                          {info?.commercialInvoiceStatus === "ISSUED" ? (
                            <p className="self-end text-[11px] text-amber-700 sm:col-span-2 dark:text-amber-300">
                              ইনভয়েস Issued: শিপমেন্টের লাইন বদলানো বা শিপমেন্ট বাতিল করা যাবে না; আগে ইনভয়েসটি Reopen করুন।
                            </p>
                          ) : null}
                        </>
                      ) : null}
                      <div className={cn(FIELD_CLASS, "sm:col-span-2 xl:col-span-4")}>
                        <FieldLabel>Remarks</FieldLabel>
                        {readOnly ? (
                          <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
                        ) : (
                          <Textarea rows={2} maxLength={1000} value={values.remarks} onChange={(event) => update("remarks", event.target.value)} className="min-h-14 text-xs" />
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">PO Lines</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{values.lines.length} {values.lines.length === 1 ? "row" : "rows"}</Badge>
                        <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">{formatQty(total)} pcs</Badge>
                      </div>
                      {linesLocked ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={APP_FORM_SECTION_BUTTON_CLASS}
                          disabled={!values.buyer}
                          title={values.buyer ? undefined : "Pick the buyer first"}
                          onClick={() => setLinesPickerOpen(true)}
                        >
                          <Plus className="size-3" />
                          Add PO lines
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                      {values.lines.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                          {values.buyer ? "No lines yet. Use Add PO lines to pick the job lines to ship." : "Pick the buyer, then use Add PO lines."}
                        </div>
                      ) : (
                        <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                          <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                            <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">
                              <tr>
                                <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                <AppGridTh column="job" className="px-2 py-2">Job</AppGridTh>
                                <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                                <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                                <AppGridTh column="color" className="px-2 py-2">Colour</AppGridTh>
                                <AppGridTh column="size" className="px-2 py-2">Size</AppGridTh>
                                <AppGridTh column="delivery" className="px-2 py-2">Delivery</AppGridTh>
                                <AppGridTh column="order" className="px-2 py-2 text-right">Order</AppGridTh>
                                <AppGridTh column="other" className="px-2 py-2 text-right" title="Quantity in the other live shipments">Other Ship.</AppGridTh>
                                <AppGridTh column="qty" className="px-2 py-2 text-right">Qty *</AppGridTh>
                                <AppGridTh column="balance" className="px-2 py-2 text-right" title="Balance = Order - Other Ship. - Qty">Balance</AppGridTh>
                                <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                {linesLocked ? null : (
                                  <AppGridTh column="actions" className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]">
                                    <span className="sr-only">Actions</span>
                                  </AppGridTh>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                              {values.lines.map((line, index) => {
                                const left = lineBalance(line) - (Number(line.quantity) || 0)
                                return (
                                  <tr key={line.key} className="bg-white dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                    <td className={TEXT_CELL_CLASS} title={line.jobNo}>{line.jobNo || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={line.poNo}>{line.poNo || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={line.styleNo}>{line.styleNo || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={line.colorName}>{line.colorName || "-"}</td>
                                    <td className={TEXT_CELL_CLASS}>{line.sizeName || "-"}</td>
                                    <td className={TEXT_CELL_CLASS}>{formatDay(line.deliveryDate)}</td>
                                    <td className={NUM_CELL_CLASS}>{formatQty(line.orderQty)}</td>
                                    <td className={NUM_CELL_CLASS}>{formatQty(line.otherShipmentsQty)}</td>
                                    {linesLocked ? (
                                      <td className={cn(NUM_CELL_CLASS, "font-semibold")}>{formatQty(Number(line.quantity))}</td>
                                    ) : (
                                      <td className="px-1 py-1">
                                        <Input
                                          value={line.quantity}
                                          inputMode="decimal"
                                          {...appGridCell(LINES_GRID_ID, index, 0)}
                                          onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                                          className={cn(CELL_INPUT_CLASS, "text-right")}
                                        />
                                      </td>
                                    )}
                                    <td
                                      className={cn(NUM_CELL_CLASS, left < 0 && "font-semibold text-amber-700 dark:text-amber-300")}
                                      title={left < 0 ? "Shipping more than the order" : undefined}
                                    >
                                      {formatQty(left)}
                                    </td>
                                    {linesLocked ? (
                                      <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                                    ) : (
                                      <td className="px-1 py-1">
                                        <Input
                                          value={line.remarks}
                                          maxLength={500}
                                          {...appGridCell(LINES_GRID_ID, index, 1)}
                                          onChange={(event) => updateLine(line.key, { remarks: event.target.value })}
                                          className={CELL_INPUT_CLASS}
                                        />
                                      </td>
                                    )}
                                    {linesLocked ? null : (
                                      <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-sm"
                                          className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                          title="Remove this line"
                                          onClick={() => removeLine(line.key)}
                                        >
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
                      )}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        একটি PO একাধিক শিপমেন্টে ভাগ করে পাঠানো যায় (partial shipment)। Balance = অর্ডার − অন্য শিপমেন্টের পরিমাণ − এই শিপমেন্টের পরিমাণ; অর্ডারের বেশি পাঠালে Balance হলুদ (ঋণাত্মক) দেখাবে, সেভ আটকাবে না। Shipped / Arrived হলে এই লাইনগুলো Order Status-এ Shipped হিসেবে গোনা হয়।
                      </p>
                    </CardContent>
                  </Card>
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
                    pageName="Shipment"
                    title="Shipment number format (for the whole organization)"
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

        <ShipmentLinesDialog
          open={linesPickerOpen}
          buyerName={values.buyer?.label ?? ""}
          loadJobs={jobLoader}
          loadPos={poLoaderFor}
          fetchLines={(jobId, poId) => poLines(jobId, poId, info?.id ?? null)}
          existingKeys={existingKeys}
          onOpenChange={setLinesPickerOpen}
          onAdd={addLines}
        />
      </DialogContent>
    </Dialog>
  )
}
