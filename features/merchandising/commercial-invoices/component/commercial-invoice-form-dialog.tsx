"use client"

import { useCallback, type ReactNode } from "react"
import { ChevronDown, Download, FileDown, FileSpreadsheet, FileText, Loader2, Plus, RotateCcw, Send, Trash2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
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
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { ShipmentStatusBadge } from "@/features/merchandising/shipments/component/active-shipments-section"
import { cn } from "@/lib/utils"

import {
  emptyAdjustment,
  formatDay,
  formatMoney,
  formatPrice,
  formatQty,
  invoiceTotals,
  lineAmount,
  unpricedLines,
  weightText,
  type AdjustmentType,
  type AdjustmentValues,
  type CommercialInvoiceFormInfo,
  type CommercialInvoiceFormValues,
  type InvoiceLineValues,
} from "../commercial-invoice.types"
import { InvoiceStatusBadge } from "./active-commercial-invoices-section"
import type { CommercialInvoiceOptionLoader } from "./commercial-invoice-filters"

type ValuesUpdate = CommercialInvoiceFormValues | ((current: CommercialInvoiceFormValues) => CommercialInvoiceFormValues)

export type CommercialInvoiceLookups = {
  shipment: CommercialInvoiceOptionLoader
  currency: CommercialInvoiceOptionLoader
  paymentTerm: CommercialInvoiceOptionLoader
  /** The buyer's export L/Cs that are not cancelled (all buyers' when none). */
  exportLc: (params: AppComboboxLoadParams, buyerId?: string) => ReturnType<CommercialInvoiceOptionLoader>
}

/** The stored invoice's actions (edit mode); each left out hides its button. */
export type CommercialInvoiceActions = {
  onIssue?: () => void
  onReopen?: () => void
  onExport?: (kind: "pdf" | "excel") => void
  exporting?: boolean
  onDelete?: () => void
}

export type CommercialInvoiceFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** An issued invoice, a cancelled shipment's, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: CommercialInvoiceFormValues
  info: CommercialInvoiceFormInfo | null
  errors: string[]
  lookups: CommercialInvoiceLookups
  onValuesChange: (update: ValuesUpdate) => void
  /** A new invoice's shipment picked: the workspace loads its lines at the default prices. */
  onShipmentChange: (shipment: CommercialInvoiceFormValues["shipment"]) => void
  actions: CommercialInvoiceActions
  /** Shows the Configuration (R29): the organization's "Commercial Invoice" number format. Left out to hide it. */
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
const HEAD_CLASS = "bg-slate-50 text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:bg-white/[0.04] dark:text-slate-400"

const LINES_GRID_ID = "commercial-invoice-lines"
const ADJUSTMENTS_GRID_ID = "commercial-invoice-adjustments"
const DEFAULT_FORMAT = "INV-{{GrossSerial}}"

const ADJUSTMENT_OPTIONS = [
  { value: "LESS", label: "Less (−)" },
  { value: "ADD", label: "Add (+)" },
]

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function ReadOnlyField({ label, value, wide = false }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={cn(FIELD_CLASS, wide && "sm:col-span-2")}>
      <FieldLabel>{label}</FieldLabel>
      <p className={READ_ONLY_FIELD_CLASS} title={typeof value === "string" ? value : undefined}>{value || "-"}</p>
    </div>
  )
}

type TextKey = "lcNo" | "expNo" | "hsCode"
type DayKey = "lcDate" | "expDate"
type LongKey = "consignee" | "notifyParty" | "goodsDescription" | "marksAndNumbers"

export function CommercialInvoiceFormDialog({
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
  onShipmentChange,
  actions,
  configurationCtx,
  onOpenChange,
  onSubmit,
}: CommercialInvoiceFormDialogProps) {
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const totals = invoiceTotals(values)
  const unpriced = unpricedLines(values).length
  const currency = values.currency?.label ?? ""

  function update<K extends keyof CommercialInvoiceFormValues>(key: K, value: CommercialInvoiceFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: value }))
  }

  function updateLine(key: string, patch: Partial<InvoiceLineValues>) {
    onValuesChange((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))
  }

  function updateAdjustment(key: string, patch: Partial<AdjustmentValues>) {
    onValuesChange((current) => ({
      ...current,
      adjustments: current.adjustments.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    }))
  }

  // The export L/C picker lists the shipment's buyer's L/Cs: a new buyer gives it a new loader, so it reloads.
  const buyerId = info?.buyerId ?? ""
  const loadExportLcs = lookups.exportLc
  const exportLcLoader = useCallback((params: AppComboboxLoadParams) => loadExportLcs(params, buyerId || undefined), [buyerId, loadExportLcs])
  // With an export L/C picked, its L/C no. and date are the invoice's (the API copies them on save).
  const lcFromExportLc = Boolean(values.exportLc)

  function textField(key: TextKey, label: string, maxLength: number, locked = false) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly || locked ? (
          <p className={READ_ONLY_FIELD_CLASS}>{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} maxLength={maxLength} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function dayField(key: DayKey, label: string, locked = false) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly || locked ? (
          <p className={READ_ONLY_FIELD_CLASS}>{values[key] ? formatDay(values[key]) : locked ? "From the export L/C on save" : "-"}</p>
        ) : (
          <AppDatePicker value={values[key]} onValueChange={(value) => update(key, value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function longField(key: LongKey, label: string) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className="min-h-7 text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values[key] || "-"}</p>
        ) : (
          <Textarea rows={3} maxLength={1000} value={values[key]} onChange={(event) => update(key, event.target.value)} className="min-h-16 text-xs" />
        )}
      </div>
    )
  }

  const title = !isEdit
    ? "New commercial invoice"
    : readOnly
      ? `Commercial invoice ${info?.invoiceNo ?? ""}`
      : `Edit commercial invoice ${info?.invoiceNo ?? ""}`
  const description = !isEdit
    ? "শিপমেন্ট বেছে নিন: তার লাইনগুলো PO / স্টাইল / কালার ধরে ইনভয়েসে আসবে, দাম জব লাইনের FOB থেকে (বদলানো যাবে)। পিস সবসময় শিপমেন্টের; Less / Add দিয়ে ডিসকাউন্ট বা চার্জ যোগ করুন।"
    : info?.status === "ISSUED"
      ? "ইনভয়েসটি Issued: বদলাতে আগে Reopen করে Draft করুন। Issued থাকা অবস্থায় শিপমেন্টের লাইন বদলানো বা শিপমেন্ট বাতিল করা যাবে না।"
      : readOnly
        ? "এই ইনভয়েসটি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
        : "Draft ইনভয়েস শিপমেন্টের লাইন অনুসরণ করে: শিপমেন্টে লাইন বদলালে এখানেও বদলায় (দাম থেকে যায়)। সব লাইনের দাম দেওয়া হলে Issue করুন।"

  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "job", width: 100 },
    { id: "po", width: 110 },
    { id: "style", width: 130 },
    { id: "color", width: 110 },
    { id: "sizes", width: 170 },
    { id: "qty", width: 80 },
    { id: "default", width: 84 },
    { id: "price", width: 96 },
    { id: "amount", width: 110 },
    { id: "description", width: 200 },
  ]

  const adjustmentColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "type", width: 110 },
    { id: "description", width: 320 },
    { id: "amount", width: 120 },
    ...(readOnly ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]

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
                  {isEdit && info ? <InvoiceStatusBadge status={info.status} /> : null}
                  {info?.status === "ISSUED" && info.issuedDate ? (
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">Issued {formatDay(info.issuedDate)}</span>
                  ) : null}
                </DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configurationCtx}
                    pageName="Commercial Invoice"
                    title="Commercial invoice number format (for the whole organization)"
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
                  <Skeleton className="h-40 rounded-lg" />
                  <Skeleton className="h-32 rounded-lg" />
                  <Skeleton className="h-56 rounded-lg" />
                </div>
              ) : (
                <>
                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Commercial Invoice</CardTitle>
                      {isEdit ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {actions.onIssue ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-emerald-200 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-200")}
                              onClick={actions.onIssue}
                            >
                              <Send className="size-3" />
                              Issue
                            </Button>
                          ) : null}
                          {actions.onReopen ? (
                            <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={actions.onReopen}>
                              <RotateCcw className="size-3" />
                              Reopen
                            </Button>
                          ) : null}
                          {actions.onExport ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={actions.exporting}>
                                  {actions.exporting ? <Loader2 className="size-3 animate-spin" /> : <Download className="size-3" />}
                                  Export
                                  <ChevronDown className="size-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuItem className="text-xs" onSelect={() => actions.onExport?.("pdf")}>
                                  <FileDown className="size-3.5" />
                                  Export PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem className="text-xs" onSelect={() => actions.onExport?.("excel")}>
                                  <FileSpreadsheet className="size-3.5" />
                                  Export Excel
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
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
                      {isEdit ? <ReadOnlyField label="Invoice No" value={info?.invoiceNo ?? ""} /> : null}
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel required>Shipment</FieldLabel>
                          <AppListPageLink href="/merchandising/production/orders/shipments" label="shipment" className={LINK_CLASS} />
                        </div>
                        {isEdit || readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{info?.shipmentNo || values.shipment?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.shipment}
                            onValueChange={onShipmentChange}
                            loadItems={lookups.shipment}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder="Search shipment"
                            showClear={Boolean(values.shipment)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <FieldLabel required>Invoice Date</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.invoiceDate)}</p>
                        ) : (
                          <AppDatePicker value={values.invoiceDate} required onValueChange={(value) => update("invoiceDate", value)} className={FIELD_INPUT_CLASS} />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel required>Currency</FieldLabel>
                          <AppListPageLink href="/app-config/data/currencies" label="currency" className={LINK_CLASS} />
                        </div>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{values.currency?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.currency}
                            onValueChange={(option) => update("currency", option)}
                            loadItems={lookups.currency}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder="Pick currency"
                            showClear={Boolean(values.currency)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel>Payment Term</FieldLabel>
                          <AppListPageLink href="/merchandising/masters/payment-terms" label="payment term" className={LINK_CLASS} />
                        </div>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{values.paymentTerm?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.paymentTerm}
                            onValueChange={(option) => update("paymentTerm", option)}
                            loadItems={lookups.paymentTerm}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder="Pick payment term"
                            showClear={Boolean(values.paymentTerm)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel>Export L/C</FieldLabel>
                          <AppListPageLink href="/commercial/lc/export-lcs" label="export L/C" className={LINK_CLASS} />
                        </div>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{values.exportLc?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.exportLc}
                            onValueChange={(option) =>
                              onValuesChange((current) => ({
                                ...current,
                                exportLc: option,
                                // The L/C's own number now; its date comes with the save. Taking it off leaves both to type.
                                lcNo: option ? option.label : current.lcNo,
                                lcDate: option && option.value !== current.exportLc?.value ? "" : current.lcDate,
                              }))
                            }
                            loadItems={exportLcLoader}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder={values.shipment || isEdit ? "Pick the buyer's L/C" : "Pick the shipment first"}
                            showClear={Boolean(values.exportLc)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      {textField("lcNo", "L/C / Contract No", 100, lcFromExportLc)}
                      {dayField("lcDate", "L/C Date", lcFromExportLc)}
                      {textField("expNo", "EXP No", 100)}
                      {dayField("expDate", "EXP Date")}
                      {textField("hsCode", "HS Code", 50)}
                      {info ? (
                        <>
                          <ReadOnlyField label="Company" value={info.companyName} />
                          <ReadOnlyField label="Buyer" value={info.buyerName} />
                          <div className={FIELD_CLASS}>
                            <FieldLabel>Shipment Status</FieldLabel>
                            <div className="flex h-7 items-center">{info.shipmentStatus ? <ShipmentStatusBadge status={info.shipmentStatus} /> : "-"}</div>
                          </div>
                          <ReadOnlyField label="Ex-Factory" value={formatDay(info.exFactory)} />
                          <ReadOnlyField label="Delivery Term" value={info.deliveryTerm} />
                          <ReadOnlyField label="Route" value={info.route} wide />
                          <ReadOnlyField label="Vessel / Voyage · Container · B/L" value={info.vessel} wide />
                        </>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <CardTitle className="text-sm">Parties &amp; Goods</CardTitle>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 py-2 sm:grid-cols-2 sm:px-4">
                      {longField("consignee", "Consignee")}
                      {longField("notifyParty", "Notify Party")}
                      {longField("goodsDescription", "Description of Goods")}
                      {longField("marksAndNumbers", "Shipping Marks & Numbers")}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">Invoice Lines</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{values.lines.length} {values.lines.length === 1 ? "row" : "rows"}</Badge>
                        <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">{formatQty(totals.quantity)} pcs</Badge>
                        {unpriced > 0 && values.lines.length > 0 ? (
                          <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 px-2 py-0 text-[11px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
                            {unpriced} without price
                          </Badge>
                        ) : null}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                      {values.lines.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                          Pick the shipment to see its lines.
                        </div>
                      ) : (
                        <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                          <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                            <thead className={HEAD_CLASS}>
                              <tr>
                                <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                <AppGridTh column="job" className="px-2 py-2">Job</AppGridTh>
                                <AppGridTh column="po" className="px-2 py-2">PO</AppGridTh>
                                <AppGridTh column="style" className="px-2 py-2">Style</AppGridTh>
                                <AppGridTh column="color" className="px-2 py-2">Colour</AppGridTh>
                                <AppGridTh column="sizes" className="px-2 py-2">Sizes</AppGridTh>
                                <AppGridTh column="qty" className="px-2 py-2 text-right">Qty (Pcs)</AppGridTh>
                                <AppGridTh column="default" className="px-2 py-2 text-right" title="The job lines' FOB, weighted by the shipment's pieces per size">FOB</AppGridTh>
                                <AppGridTh column="price" className="px-2 py-2 text-right">Unit Price *</AppGridTh>
                                <AppGridTh column="amount" className="px-2 py-2 text-right">Amount</AppGridTh>
                                <AppGridTh column="description" className="px-2 py-2">Description</AppGridTh>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                              {values.lines.map((line, index) => (
                                <tr key={line.key} className="bg-white dark:bg-transparent">
                                  <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                  <td className={TEXT_CELL_CLASS}>{line.jobNo || "-"}</td>
                                  <td className={TEXT_CELL_CLASS}>{line.poNo || "-"}</td>
                                  <td className={TEXT_CELL_CLASS} title={line.styleNo}>{line.styleNo || "-"}</td>
                                  <td className={TEXT_CELL_CLASS}>{line.colorName || "-"}</td>
                                  <td className={TEXT_CELL_CLASS} title={line.sizes}>{line.sizes || "-"}</td>
                                  <td className={NUM_CELL_CLASS}>{formatQty(line.quantity)}</td>
                                  <td className={cn(NUM_CELL_CLASS, "text-slate-500")}>{formatPrice(line.defaultUnitPrice)}</td>
                                  {readOnly ? (
                                    <td className={NUM_CELL_CLASS}>{line.unitPrice ? formatPrice(Number(line.unitPrice)) : "-"}</td>
                                  ) : (
                                    <td className="px-1 py-1">
                                      <Input
                                        value={line.unitPrice}
                                        inputMode="decimal"
                                        aria-label="Unit price"
                                        {...appGridCell(LINES_GRID_ID, index, 0)}
                                        onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })}
                                        className={cn(CELL_INPUT_CLASS, "text-right", !(Number(line.unitPrice) > 0) && "border-amber-300 dark:border-amber-400/40")}
                                      />
                                    </td>
                                  )}
                                  <td className={cn(NUM_CELL_CLASS, "font-semibold")}>{formatMoney(lineAmount(line))}</td>
                                  {readOnly ? (
                                    <td className={TEXT_CELL_CLASS} title={line.description}>{line.description || "-"}</td>
                                  ) : (
                                    <td className="px-1 py-1">
                                      <Input
                                        value={line.description}
                                        maxLength={500}
                                        aria-label="Description"
                                        {...appGridCell(LINES_GRID_ID, index, 1)}
                                        onChange={(event) => updateLine(line.key, { description: event.target.value })}
                                        className={CELL_INPUT_CLASS}
                                      />
                                    </td>
                                  )}
                                </tr>
                              ))}
                              <tr className="bg-slate-50 font-semibold dark:bg-white/[0.04]">
                                <td className={TD_CLASS} colSpan={6}>Total</td>
                                <td className={NUM_CELL_CLASS}>{formatQty(totals.quantity)}</td>
                                <td className={TD_CLASS} colSpan={2} />
                                <td className={NUM_CELL_CLASS}>{formatMoney(totals.gross)}</td>
                                <td className={TD_CLASS} />
                              </tr>
                            </tbody>
                          </AppGridTable>
                        </div>
                      )}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        পিস শিপমেন্টের লাইন থেকে আসে, এখানে বদলানো যায় না। FOB = জব লাইনের দাম (সাইজ অনুযায়ী পিসের ভারযুক্ত গড়); নতুন লাইন এই দামে শুরু হয়।
                      </p>
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">Adjustments &amp; Total</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{values.adjustments.length} {values.adjustments.length === 1 ? "row" : "rows"}</Badge>
                      </div>
                      {readOnly ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={APP_FORM_SECTION_BUTTON_CLASS}
                          onClick={() => update("adjustments", [...values.adjustments, emptyAdjustment()])}
                        >
                          <Plus className="size-3" />
                          Add adjustment
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="grid gap-3 px-3 py-3 sm:px-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
                      <div className="min-w-0">
                        {values.adjustments.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                            No adjustments. Use Add adjustment for a discount (Less) or a charge (Add).
                          </div>
                        ) : (
                          <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                            <AppGridTable gridId={ADJUSTMENTS_GRID_ID} columns={adjustmentColumns} className="text-left text-xs">
                              <thead className={HEAD_CLASS}>
                                <tr>
                                  <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                  <AppGridTh column="type" className="px-2 py-2">Type *</AppGridTh>
                                  <AppGridTh column="description" className="px-2 py-2">Description *</AppGridTh>
                                  <AppGridTh column="amount" className="px-2 py-2 text-right">Amount *</AppGridTh>
                                  {readOnly ? null : (
                                    <AppGridTh column="actions" className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]">
                                      <span className="sr-only">Actions</span>
                                    </AppGridTh>
                                  )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                                {values.adjustments.map((row, index) => (
                                  <tr key={row.key} className="bg-white dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                    {readOnly ? (
                                      <>
                                        <td className={TD_CLASS}>{row.adjustmentType === "ADD" ? "Add (+)" : "Less (−)"}</td>
                                        <td className={TEXT_CELL_CLASS} title={row.description}>{row.description || "-"}</td>
                                        <td className={NUM_CELL_CLASS}>{formatMoney(Number(row.amount))}</td>
                                      </>
                                    ) : (
                                      <>
                                        <td className="px-1 py-1">
                                          <AppSelect
                                            value={row.adjustmentType}
                                            onValueChange={(next) => updateAdjustment(row.key, { adjustmentType: next as AdjustmentType })}
                                            options={ADJUSTMENT_OPTIONS}
                                            triggerClassName="h-7 text-xs"
                                          />
                                        </td>
                                        <td className="px-1 py-1">
                                          <Input
                                            value={row.description}
                                            maxLength={200}
                                            aria-label="Adjustment description"
                                            placeholder="e.g. Discount, Air freight"
                                            {...appGridCell(ADJUSTMENTS_GRID_ID, index, 0)}
                                            onChange={(event) => updateAdjustment(row.key, { description: event.target.value })}
                                            className={CELL_INPUT_CLASS}
                                          />
                                        </td>
                                        <td className="px-1 py-1">
                                          <Input
                                            value={row.amount}
                                            inputMode="decimal"
                                            aria-label="Adjustment amount"
                                            {...appGridCell(ADJUSTMENTS_GRID_ID, index, 1)}
                                            onChange={(event) => updateAdjustment(row.key, { amount: event.target.value })}
                                            className={cn(CELL_INPUT_CLASS, "text-right")}
                                          />
                                        </td>
                                        <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                            title="Remove this adjustment"
                                            onClick={() => update("adjustments", values.adjustments.filter((item) => item.key !== row.key))}
                                          >
                                            <Trash2 className="size-3" />
                                            <span className="sr-only">Remove adjustment</span>
                                          </Button>
                                        </td>
                                      </>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </AppGridTable>
                          </div>
                        )}
                      </div>
                      <dl className="space-y-1 rounded-lg border border-slate-200/70 bg-white p-3 text-xs dark:border-white/10 dark:bg-white/[0.02]">
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500 dark:text-slate-400">Gross amount</dt>
                          <dd className="tabular-nums">{currency} {formatMoney(totals.gross)}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500 dark:text-slate-400">Adjustments</dt>
                          <dd className={cn("tabular-nums", totals.adjustment < 0 && "text-red-700 dark:text-red-300")}>{formatMoney(totals.adjustment)}</dd>
                        </div>
                        <div className="flex justify-between gap-3 border-t border-slate-200/70 pt-1 text-sm font-semibold dark:border-white/10">
                          <dt>Net amount</dt>
                          <dd className={cn("tabular-nums", totals.net < 0 && "text-red-700 dark:text-red-300")}>{currency} {formatMoney(totals.net)}</dd>
                        </div>
                        {info?.amountInWords ? (
                          <p className="pt-1 text-[11px] text-slate-500 dark:text-slate-400" title="As saved">{info.amountInWords}</p>
                        ) : null}
                        {info?.status === "ISSUED" ? (
                          <>
                            <div className="flex justify-between gap-3 border-t border-slate-200/70 pt-1 dark:border-white/10">
                              <dt className="text-slate-500 dark:text-slate-400">Received</dt>
                              <dd className="tabular-nums text-emerald-700 dark:text-emerald-300">{currency} {formatMoney(info.receivedAmount)}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-slate-500 dark:text-slate-400">Settled (received + deductions)</dt>
                              <dd className="tabular-nums">{currency} {formatMoney(info.settledAmount)}</dd>
                            </div>
                            <div className="flex justify-between gap-3 font-semibold">
                              <dt>Outstanding</dt>
                              <dd className={cn("tabular-nums", info.outstandingAmount > 0 && "text-amber-700 dark:text-amber-300")}>{currency} {formatMoney(info.outstandingAmount)}</dd>
                            </div>
                            <p className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {info.receiptNos
                                ? `Buyer receipts: ${info.receiptNos}. রিসিপ্টে থাকা ইনভয়েস Reopen করা যায় না; আগে রিসিপ্ট থেকে সরান।`
                                : "এখনো কোনো Buyer Receipt নেই; Buyer Receipts পাতায় টাকা জমা দিলে এখানে দেখাবে।"}
                            </p>
                          </>
                        ) : null}
                      </dl>
                    </CardContent>
                  </Card>

                  {info ? (
                    <Card className={APP_FORM_SECTION_CARD_CLASS}>
                      <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                        <div className="flex items-center gap-1">
                          <CardTitle className="text-sm">Packing</CardTitle>
                          <AppListPageLink href="/merchandising/production/orders/packing-lists" label="packing list" className={LINK_CLASS} />
                        </div>
                      </CardHeader>
                      <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 py-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-5">
                        {info.packingListNo ? (
                          <>
                            <ReadOnlyField label="Packing List No" value={info.packingListNo} />
                            <ReadOnlyField label="Cartons" value={info.totalCartons != null ? formatQty(info.totalCartons) : "-"} />
                            <ReadOnlyField label="Net Weight (kg)" value={weightText(info.netWeight)} />
                            <ReadOnlyField label="Gross Weight (kg)" value={weightText(info.grossWeight)} />
                            <ReadOnlyField label="CBM" value={info.cbm != null ? info.cbm.toFixed(3) : "-"} />
                          </>
                        ) : (
                          <p className="text-xs text-slate-500 sm:col-span-2 xl:col-span-5 dark:text-slate-400">
                            এই শিপমেন্টের এখনো প্যাকিং লিস্ট নেই; Packing Lists পাতায় বানালে কার্টন, ওজন ও CBM এখানে ও ইনভয়েসের PDF-এ আসবে।
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ) : null}

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <CardTitle className="text-sm">Remarks</CardTitle>
                    </CardHeader>
                    <CardContent className="px-3 py-2 sm:px-4">
                      {readOnly ? (
                        <p className="text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
                      ) : (
                        <Textarea rows={2} maxLength={1000} value={values.remarks} onChange={(event) => update("remarks", event.target.value)} className="min-h-14 text-xs" />
                      )}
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
                    pageName="Commercial Invoice"
                    title="Commercial invoice number format (for the whole organization)"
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
