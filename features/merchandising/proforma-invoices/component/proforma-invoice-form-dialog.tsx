"use client"

import type { ReactNode } from "react"
import { FileText, Loader2, Plus, Trash2 } from "lucide-react"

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
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { LcStatusBadge } from "@/features/merchandising/export-lcs/component/lc-common"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { workOrderTypeLabel } from "@/features/merchandising/work-orders/work-order.const"
import { cn } from "@/lib/utils"

import {
  formatDay,
  formatMoney,
  formatPrice,
  formatQty,
  lineAmount,
  lineBalance,
  linesCurrency,
  parseNumber,
  piTotals,
  type PiLineValues,
  type ProformaInvoiceFormInfo,
  type ProformaInvoiceFormValues,
} from "../proforma-invoice.types"
import { BankPickerField } from "@/features/merchandising/banks/component/bank-picker-field"
import type { ProformaInvoiceOptionLoader } from "./proforma-invoice-filters"

type ValuesUpdate = ProformaInvoiceFormValues | ((current: ProformaInvoiceFormValues) => ProformaInvoiceFormValues)

export type ProformaInvoiceLookups = {
  supplier: ProformaInvoiceOptionLoader
  paymentTerm: ProformaInvoiceOptionLoader
  deliveryTerm: ProformaInvoiceOptionLoader
  shipMode: ProformaInvoiceOptionLoader
  portOfLoading: ProformaInvoiceOptionLoader
}

export type ProformaInvoiceFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** A PI on a live back-to-back L/C, or a user without Update: everything is text, no Save. */
  /** The bank pickers: the organization's active banks. */
  bankLoader: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: ProformaInvoiceFormValues
  info: ProformaInvoiceFormInfo | null
  errors: string[]
  lookups: ProformaInvoiceLookups
  onValuesChange: (update: ValuesUpdate) => void
  /** Opens the Add work order lines picker (needs the supplier). */
  onAddLines: () => void
  /** The stored PI's Delete (edit mode); left out to hide it. */
  onDelete?: () => void
  /** Shows the Configuration (R29): the organization's "Proforma Invoice" number format. Left out to hide it. */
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

const LINES_GRID_ID = "proforma-invoice-lines"
const DEFAULT_FORMAT = "PI-{{GrossSerial}}"

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function ReadOnlyField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={FIELD_CLASS}>
      <FieldLabel>{label}</FieldLabel>
      <p className={READ_ONLY_FIELD_CLASS} title={typeof value === "string" ? value : undefined}>{value || "-"}</p>
    </div>
  )
}

type TextKey = "supplierPiNo" | "hsCode"
type DayKey = "piDate" | "validityDate"
type LookupKey = "paymentTerm" | "deliveryTerm" | "shipMode" | "portOfLoading"

export function ProformaInvoiceFormDialog({
  open,
  mode,
  bankLoader,
  readOnly: lockedByRecord,
  view,
  loading,
  submitting,
  values,
  info,
  errors,
  lookups,
  onValuesChange,
  onAddLines,
  onDelete,
  configurationCtx,
  onOpenChange,
  onSubmit,
}: ProformaInvoiceFormDialogProps) {
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const totals = piTotals(values)
  const currency = linesCurrency(values) || info?.currencyCode || ""
  const onBtb = Boolean(info?.backToBackLcId)
  const paid = Boolean(info?.paymentNos)

  function update<K extends keyof ProformaInvoiceFormValues>(key: K, value: ProformaInvoiceFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: value }))
  }

  function updateLine(key: string, patch: Partial<PiLineValues>) {
    onValuesChange((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))
  }

  function textField(key: TextKey, label: string, maxLength: number, required = false) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={required}>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={values[key]}>{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} maxLength={maxLength} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function dayField(key: DayKey, label: string, required = false) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={required}>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS}>{values[key] ? formatDay(values[key]) : "-"}</p>
        ) : (
          <AppDatePicker value={values[key]} required={required} onValueChange={(value) => update(key, value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function lookupField(key: LookupKey, label: string, loadItems: ProformaInvoiceOptionLoader, href: string) {
    const value = values[key]
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel>{label}</FieldLabel>
          <AppListPageLink href={href} label={label.toLowerCase()} className={LINK_CLASS} />
        </div>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={value?.label}>{value?.label || "-"}</p>
        ) : (
          <AppCombobox
            value={value}
            onValueChange={(option) => update(key, option)}
            loadItems={loadItems}
            initialLimit={20}
            searchLimit={20}
            placeholder={`Pick ${label.toLowerCase()}`}
            showClear={Boolean(value)}
            inputClassName={FIELD_INPUT_CLASS}
          />
        )}
      </div>
    )
  }

  const title = !isEdit
    ? "New proforma invoice"
    : readOnly
      ? `Proforma invoice ${values.supplierPiNo || info?.piNo || ""}`
      : `Edit proforma invoice ${values.supplierPiNo}`
  const description = !isEdit
    ? "সাপ্লায়ারের পাঠানো PI লিখুন: সাপ্লায়ার, তার PI নম্বর ও তারিখ, তারপর Add work order lines দিয়ে তাকে দেওয়া ওয়ার্ক অর্ডারের লাইন যোগ করুন। পরিমাণ ওয়ার্ক অর্ডারের balance ছাড়াতে পারবে না; সব লাইন এক কারেন্সিতে।"
    : onBtb
      ? "এই PI একটি চালু ব্যাক-টু-ব্যাক L/C-তে আছে, তাই বদলানো বা মুছে ফেলা যাবে না। বদলাতে আগে L/C থেকে সরান বা L/C বাতিল করুন।"
      : paid
        ? `এই PI-তে সাপ্লায়ার পেমেন্ট (${info?.paymentNos}) আছে, তাই বদলানো বা মুছে ফেলা যাবে না। বদলাতে আগে পেমেন্ট থেকে সরান।`
        : readOnly
        ? "এই PI শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
        : "PI বদলানো যাবে যতক্ষণ কোনো ব্যাক-টু-ব্যাক L/C এটি নেয়নি। পরিমাণ ওয়ার্ক অর্ডারের balance ছাড়াতে পারবে না।"

  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "wo", width: 130 },
    { id: "job", width: 150 },
    { id: "item", width: 200 },
    { id: "woQty", width: 84 },
    { id: "other", width: 80 },
    { id: "balance", width: 84 },
    { id: "qty", width: 96 },
    { id: "price", width: 96 },
    { id: "amount", width: 110 },
    { id: "remarks", width: 180 },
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
                <DialogTitle className="min-w-0">{title}</DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configurationCtx}
                    pageName="Proforma Invoice"
                    title="Proforma invoice number format (for the whole organization)"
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
                  <Skeleton className="h-56 rounded-lg" />
                </div>
              ) : (
                <>
                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                      <CardTitle className="text-sm">Proforma Invoice</CardTitle>
                      {isEdit && onDelete ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-red-200 text-red-700 dark:border-red-400/30 dark:text-red-200")}
                          onClick={onDelete}
                        >
                          <Trash2 className="size-3" />
                          Delete
                        </Button>
                      ) : null}
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {isEdit ? <ReadOnlyField label="PI No" value={info?.piNo ?? ""} /> : null}
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel required>Supplier</FieldLabel>
                          <AppListPageLink href="/app-config/data/suppliers" label="supplier" className={LINK_CLASS} />
                        </div>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS} title={values.supplier?.label}>{values.supplier?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.supplier}
                            // The lines are the supplier's work order lines: another supplier starts them again.
                            onValueChange={(option) =>
                              onValuesChange((current) => ({
                                ...current,
                                supplier: option,
                                lines: option?.value === current.supplier?.value ? current.lines : [],
                              }))
                            }
                            loadItems={lookups.supplier}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder="Pick supplier"
                            showClear={Boolean(values.supplier)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      {textField("supplierPiNo", "Supplier PI No", 100, true)}
                      {dayField("piDate", "PI Date", true)}
                      {dayField("validityDate", "Valid Until")}
                      <ReadOnlyField label="Currency" value={currency || "From the work orders"} />
                      {lookupField("paymentTerm", "Payment Term", lookups.paymentTerm, "/merchandising/masters/payment-terms")}
                      {lookupField("deliveryTerm", "Delivery Term", lookups.deliveryTerm, "/merchandising/masters/delivery-terms")}
                      {lookupField("shipMode", "Ship Mode", lookups.shipMode, "/merchandising/masters/ship-modes")}
                      {lookupField("portOfLoading", "Port of Loading", lookups.portOfLoading, "/merchandising/masters/ports-of-loading")}
                      {textField("hsCode", "HS Code", 50)}
                      <BankPickerField label="Beneficiary Bank" value={values.beneficiaryBank} onValueChange={(option) => update("beneficiaryBank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
                      {isEdit ? (
                        <div className={FIELD_CLASS}>
                          <div className="flex items-center gap-1">
                            <FieldLabel>Back to Back L/C</FieldLabel>
                            <AppListPageLink href="/commercial/lc/back-to-back-lcs" label="back to back L/C" className={LINK_CLASS} />
                          </div>
                          <div className={cn(READ_ONLY_FIELD_CLASS, "gap-1")}>
                            {onBtb ? (
                              <>
                                <span className="truncate">{info?.backToBackLcNo || "No L/C no. yet"}</span>
                                <LcStatusBadge status={info?.backToBackLcStatus} />
                              </>
                            ) : (
                              "Not on one yet"
                            )}
                          </div>
                        </div>
                      ) : null}
                      {isEdit && info ? (
                        <>
                          <ReadOnlyField label="Paid" value={`${currency ? `${currency} ` : ""}${formatMoney(info.paidAmount)}`} />
                          <ReadOnlyField label="Payable" value={`${currency ? `${currency} ` : ""}${formatMoney(info.payableAmount)}`} />
                          <div className={FIELD_CLASS}>
                            <div className="flex items-center gap-1">
                              <FieldLabel>Supplier Payments</FieldLabel>
                              <AppListPageLink href="/commercial/payments/supplier-payments" label="supplier payment" className={LINK_CLASS} />
                            </div>
                            <div className={READ_ONLY_FIELD_CLASS} title={info.paymentNos || undefined}>
                              <span className="truncate">{info.paymentNos || "None yet"}</span>
                            </div>
                          </div>
                        </>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">Work Order Lines</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                          {values.lines.length} {values.lines.length === 1 ? "row" : "rows"}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">
                          {currency ? `${currency} ` : ""}
                          {formatMoney(totals.amount)}
                        </Badge>
                      </div>
                      {readOnly ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={APP_FORM_SECTION_BUTTON_CLASS}
                          disabled={!values.supplier}
                          title={values.supplier ? undefined : "Pick the supplier first"}
                          onClick={onAddLines}
                        >
                          <Plus className="size-3" />
                          Add work order lines
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-2 px-3 py-3 sm:px-4">
                      {values.lines.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                          {readOnly ? "No lines." : values.supplier ? "Use Add work order lines to pick the lines of the supplier's work orders." : "Pick the supplier, then use Add work order lines."}
                        </div>
                      ) : (
                        <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                          <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                            <thead className={HEAD_CLASS}>
                              <tr>
                                <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                <AppGridTh column="wo" className="px-2 py-2">Work Order</AppGridTh>
                                <AppGridTh column="job" className="px-2 py-2">Job / PO / Style</AppGridTh>
                                <AppGridTh column="item" className="px-2 py-2">Item</AppGridTh>
                                <AppGridTh column="woQty" className="px-2 py-2 text-right">WO Qty</AppGridTh>
                                <AppGridTh column="other" className="px-2 py-2 text-right" title="Quantity on the other live PIs">Other PI</AppGridTh>
                                <AppGridTh column="balance" className="px-2 py-2 text-right" title="Balance = WO Qty - Other PI">Balance</AppGridTh>
                                <AppGridTh column="qty" className="px-2 py-2 text-right">Qty *</AppGridTh>
                                <AppGridTh column="price" className="px-2 py-2 text-right">Rate *</AppGridTh>
                                <AppGridTh column="amount" className="px-2 py-2 text-right">Amount</AppGridTh>
                                <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                                {readOnly ? null : (
                                  <AppGridTh
                                    column="actions"
                                    className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-slate-50 px-0.5 py-2 dark:border-white/10 dark:bg-[#0d1020]"
                                  >
                                    <span className="sr-only">Actions</span>
                                  </AppGridTh>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                              {values.lines.map((line, index) => {
                                const balance = lineBalance(line)
                                const over = (parseNumber(line.quantity) ?? 0) > balance
                                const jobText = [line.jobNo, line.poNo, line.styleNo].filter(Boolean).join(" / ")
                                return (
                                  <tr key={line.key} className="bg-white dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                    <td className={TEXT_CELL_CLASS} title={workOrderTypeLabel(line.woType)}>
                                      <p className="truncate">{line.woNo || "-"}</p>
                                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{workOrderTypeLabel(line.woType)}</p>
                                    </td>
                                    <td className={TEXT_CELL_CLASS} title={jobText}>{jobText || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={line.itemDescription}>
                                      {line.itemDescription || "-"}
                                      {line.uomName ? <span className="text-slate-500"> ({line.uomName})</span> : null}
                                    </td>
                                    <td className={NUM_CELL_CLASS}>{formatQty(line.woQuantity)}</td>
                                    <td className={cn(NUM_CELL_CLASS, "text-slate-500")}>{formatQty(line.otherPiQuantity)}</td>
                                    <td className={NUM_CELL_CLASS}>{formatQty(balance)}</td>
                                    {readOnly ? (
                                      <>
                                        <td className={NUM_CELL_CLASS}>{formatQty(Number(line.quantity))}</td>
                                        <td className={NUM_CELL_CLASS}>{line.unitPrice ? formatPrice(Number(line.unitPrice)) : "-"}</td>
                                      </>
                                    ) : (
                                      <>
                                        <td className="px-1 py-1">
                                          <Input
                                            value={line.quantity}
                                            inputMode="decimal"
                                            aria-label="Quantity"
                                            {...appGridCell(LINES_GRID_ID, index, 0)}
                                            onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                                            className={cn(CELL_INPUT_CLASS, "text-right", over && "border-red-300 dark:border-red-400/40")}
                                          />
                                        </td>
                                        <td className="px-1 py-1">
                                          <Input
                                            value={line.unitPrice}
                                            inputMode="decimal"
                                            aria-label="Rate"
                                            {...appGridCell(LINES_GRID_ID, index, 1)}
                                            onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })}
                                            className={cn(CELL_INPUT_CLASS, "text-right")}
                                          />
                                        </td>
                                      </>
                                    )}
                                    <td className={cn(NUM_CELL_CLASS, "font-semibold")}>{formatMoney(lineAmount(line))}</td>
                                    {readOnly ? (
                                      <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                                    ) : (
                                      <>
                                        <td className="px-1 py-1">
                                          <Input
                                            value={line.remarks}
                                            maxLength={500}
                                            aria-label="Remarks"
                                            {...appGridCell(LINES_GRID_ID, index, 2)}
                                            onChange={(event) => updateLine(line.key, { remarks: event.target.value })}
                                            className={CELL_INPUT_CLASS}
                                          />
                                        </td>
                                        <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                            title="Remove this line"
                                            onClick={() => update("lines", values.lines.filter((item) => item.key !== line.key))}
                                          >
                                            <Trash2 className="size-3" />
                                            <span className="sr-only">Remove line</span>
                                          </Button>
                                        </td>
                                      </>
                                    )}
                                  </tr>
                                )
                              })}
                              <tr className="bg-slate-50 font-semibold dark:bg-white/[0.04]">
                                <td className={TD_CLASS} colSpan={7}>Total</td>
                                <td className={NUM_CELL_CLASS}>{formatQty(totals.quantity)}</td>
                                <td className={TD_CLASS} />
                                <td className={NUM_CELL_CLASS}>{formatMoney(totals.amount)}</td>
                                <td className={TD_CLASS} colSpan={readOnly ? 1 : 2} />
                              </tr>
                            </tbody>
                          </AppGridTable>
                        </div>
                      )}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Balance = ওয়ার্ক অর্ডারের পরিমাণ − অন্য চালু PI-গুলোর পরিমাণ। পরিমাণ এর বেশি হতে পারে না; কম হলে বাকিটা পরের PI-তে নেওয়া যাবে।
                      </p>
                    </CardContent>
                  </Card>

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
                    pageName="Proforma Invoice"
                    title="Proforma invoice number format (for the whole organization)"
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
