"use client"

import type { ReactNode } from "react"
import { Ban, CircleCheck, FileLock2, FileText, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react"

import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppCombobox, type AppComboboxOption, type AppComboboxLoadParams, type AppComboboxLoadResult } from "@/components/app-combobox"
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
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { cn } from "@/lib/utils"

import {
  CONTRACT_TYPE_LABELS,
  formatDay,
  formatMoney,
  formatPrice,
  formatQty,
  lcTotals,
  lineAmount,
  type ContractType,
  type ExportLcFormInfo,
  type ExportLcFormValues,
  type ExportLcLineValues,
  type LcAmendment,
} from "../export-lc.types"
import { BankPickerField } from "@/features/merchandising/banks/component/bank-picker-field"
import type { ExportLcOptionLoader } from "./export-lc-filters"
import { LcAmendmentEntryCard, LcAmendmentsTable, LcStatusBadge, type LcFileHandlers } from "./lc-common"

type ValuesUpdate = ExportLcFormValues | ((current: ExportLcFormValues) => ExportLcFormValues)

export type ExportLcLookups = {
  buyer: ExportLcOptionLoader
  currency: ExportLcOptionLoader
  paymentTerm: ExportLcOptionLoader
  deliveryTerm: ExportLcOptionLoader
  shipMode: ExportLcOptionLoader
  portOfLoading: ExportLcOptionLoader
  portOfDischarge: ExportLcOptionLoader
}

/** The stored L/C's status steps (edit mode); each left out hides its button. */
export type ExportLcActions = {
  onOpenLc?: () => void
  onClose?: () => void
  onCancelLc?: () => void
  onReopen?: () => void
  onDelete?: () => void
}

export type ExportLcFormDialogProps = {
  open: boolean
  mode: "create" | "edit" | "view"
  /** R32: the stored record after a save, read only, with Add New and Edit beside Close. */
  view?: { onAddNew?: () => void; onEdit: () => void }
  /** A closed / cancelled L/C, or a user without Update: everything is text, no Save. */
  /** The bank pickers: the organization's active banks. */
  bankLoader: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: ExportLcFormValues
  info: ExportLcFormInfo | null
  errors: string[]
  lookups: ExportLcLookups
  onValuesChange: (update: ValuesUpdate) => void
  /** Opens the Add PO lines picker (needs the buyer). */
  onAddLines: () => void
  actions: ExportLcActions
  /** Shows the Configuration (R29): the organization's "Export LC" number format. Left out to hide it. */
  configurationCtx?: ApiContext
  /** Opens a history row's edit dialog (Update permission, any status); left out = no pencil. */
  onEditAmendment?: (row: LcAmendment) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
} & LcFileHandlers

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

const LINES_GRID_ID = "export-lc-lines"
const AMENDMENTS_GRID_ID = "export-lc-amendments"
const DEFAULT_FORMAT = "ELC-{{GrossSerial}}"

const CONTRACT_TYPE_OPTIONS = Object.entries(CONTRACT_TYPE_LABELS).map(([value, label]) => ({ value, label }))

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

function Figure({ label, value, tone }: { label: string; value: string; tone?: "warn" | "good" }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd
        className={cn(
          "tabular-nums",
          tone === "warn" && "font-semibold text-red-700 dark:text-red-300",
          tone === "good" && "font-semibold text-emerald-700 dark:text-emerald-300",
        )}
      >
        {value}
      </dd>
    </div>
  )
}

type TextKey = "lcNo" | "expiryPlace"
type NumberKey = "lcValue" | "tolerancePercent" | "btbLimitPercent"
type DayKey = "lcDate" | "expiryDate" | "lastShipmentDate"
type LookupKey = "paymentTerm" | "deliveryTerm" | "shipMode" | "portOfLoading" | "portOfDischarge"

export function ExportLcFormDialog({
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
  actions,
  configurationCtx,
  onEditAmendment,
  onOpenChange,
  onSubmit,
  onUploadFile,
  onDownloadFile,
}: ExportLcFormDialogProps) {
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const amending = isEdit && info?.status === "OPEN" && !readOnly
  const correcting = amending && values.entryType === "CORRECTION"
  // Buyer and currency stay once the L/C has been opened (an amendment keeps them).
  const partiesLocked = readOnly || (isEdit && info != null && info.status !== "DRAFT")
  const totals = lcTotals(values)
  const currency = values.currency?.label ?? ""
  const money = (value: number) => `${currency ? `${currency} ` : ""}${formatMoney(value)}`

  function update<K extends keyof ExportLcFormValues>(key: K, value: ExportLcFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: value }))
  }

  function updateLine(key: string, patch: Partial<ExportLcLineValues>) {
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

  function numberField(key: NumberKey, label: string, required = false) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={required}>{label}</FieldLabel>
        {readOnly ? (
          <p className={cn(READ_ONLY_FIELD_CLASS, "justify-end tabular-nums")}>{values[key] || "-"}</p>
        ) : (
          <Input
            value={values[key]}
            inputMode="decimal"
            onChange={(event) => update(key, event.target.value)}
            className={cn(FIELD_INPUT_CLASS, "text-right")}
          />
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

  function lookupField(
    key: "buyer" | "currency" | LookupKey,
    label: string,
    loadItems: ExportLcOptionLoader,
    link: { href: string; label: string },
    options: { required?: boolean; locked?: boolean; onChange?: (option: AppComboboxOption | null) => void } = {},
  ) {
    const value = values[key]
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required={options.required}>{label}</FieldLabel>
          <AppListPageLink href={link.href} label={link.label} className={LINK_CLASS} />
        </div>
        {readOnly || options.locked ? (
          <p className={READ_ONLY_FIELD_CLASS} title={value?.label}>{value?.label || "-"}</p>
        ) : (
          <AppCombobox
            value={value}
            onValueChange={options.onChange ?? ((option) => update(key, option))}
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

  function flag(key: "partialShipmentAllowed" | "transshipmentAllowed", label: string) {
    return (
      <div className="flex h-7 items-center justify-between gap-2 self-end rounded-md border border-slate-200/70 bg-white px-2 dark:border-white/10 dark:bg-white/[0.02]">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
        <Switch checked={values[key]} disabled={readOnly} onCheckedChange={(checked) => update(key, checked)} />
      </div>
    )
  }

  const title = !isEdit
    ? "New export L/C"
    : readOnly
      ? `Export L/C ${values.lcNo || info?.elcNo || ""}`
      : correcting
        ? `Correct export L/C ${values.lcNo}`
        : amending
          ? `Amend export L/C ${values.lcNo}`
        : `Edit export L/C ${values.lcNo}`
  const description = !isEdit
    ? "বায়ারের L/C বা সেলস কন্ট্র্যাক্ট লিখুন: নম্বর, তারিখ, মূল্য ও শর্ত, তারপর Add PO lines দিয়ে জবের PO + Style লাইন যোগ করুন। লাইনের মোট মূল্য L/C মূল্য + টলারেন্স ছাড়াতে পারবে না। Draft অবস্থায় যা খুশি বদলানো যায়; Open করলে প্রতিটি সেভ একটি অ্যামেন্ডমেন্ট।"
    : info?.status === "OPEN"
      ? readOnly
        ? "এই L/C খোলা আছে; আপনার শুধু দেখার অনুমতি আছে।"
        : "L/C খোলা: সেভ করলে তা ইতিহাসে লেখা হবে, ব্যাংকের অ্যামেন্ডমেন্ট হলে Amendment (নম্বর বাড়বে, নোটিশ যুক্ত করা যায়), নিজের ভুল এন্ট্রি ঠিক করলে Correction (নম্বর বাড়বে না)। বায়ার ও কারেন্সি বদলানো যায় না; ব্যাক-টু-ব্যাক L/C-গুলো নতুন লিমিটের মধ্যে থাকতে হবে।"
      : info?.status === "CLOSED" || info?.status === "CANCELLED"
        ? "এই L/C বন্ধ বা বাতিল: কিছু বদলাতে আগে Reopen করুন।"
        : readOnly
          ? "এই L/C শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
          : "Draft L/C: সব কিছু বদলানো যায়। লাইন যোগ করে Open করুন; তখন থেকে ব্যাক-টু-ব্যাক L/C ও কমার্শিয়াল ইনভয়েস এটি ব্যবহার করতে পারবে।"

  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "job", width: 100 },
    { id: "po", width: 120 },
    { id: "style", width: 140 },
    { id: "delivery", width: 100 },
    { id: "order", width: 84 },
    { id: "default", width: 80 },
    { id: "qty", width: 96 },
    { id: "price", width: 96 },
    { id: "amount", width: 110 },
    { id: "invoiced", width: 84 },
    { id: "remarks", width: 180 },
    ...(readOnly ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]

  const overValue = totals.amount > totals.max
  const btbUsed = info?.btbUsedAmount ?? 0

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
                  {isEdit && info ? <LcStatusBadge status={info.status} /> : null}
                  {info && info.amendmentNo > 0 ? (
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">Amendment {info.amendmentNo}</span>
                  ) : null}
                </DialogTitle>
                {/* R29: the Configuration popover as an icon beside the title on mobile; the footer holds it from sm up. */}
                {configurationCtx ? (
                  <DocumentNumberFormatPopover
                    placement="header"
                    ctx={configurationCtx}
                    pageName="Export LC"
                    title="Export L/C number format (for the whole organization)"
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
                      <CardTitle className="text-sm">Export L/C</CardTitle>
                      {isEdit ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {actions.onOpenLc ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-emerald-200 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-200")}
                              onClick={actions.onOpenLc}
                            >
                              <CircleCheck className="size-3" />
                              Open
                            </Button>
                          ) : null}
                          {actions.onClose ? (
                            <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={actions.onClose}>
                              <FileLock2 className="size-3" />
                              Close L/C
                            </Button>
                          ) : null}
                          {actions.onReopen ? (
                            <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={actions.onReopen}>
                              <RotateCcw className="size-3" />
                              Reopen
                            </Button>
                          ) : null}
                          {actions.onCancelLc ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn(APP_FORM_SECTION_BUTTON_CLASS, "border-red-200 text-red-700 dark:border-red-400/30 dark:text-red-200")}
                              onClick={actions.onCancelLc}
                            >
                              <Ban className="size-3" />
                              Cancel L/C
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
                      {isEdit ? <ReadOnlyField label="ELC No" value={info?.elcNo ?? ""} /> : null}
                      <div className={FIELD_CLASS}>
                        <FieldLabel required>Type</FieldLabel>
                        {readOnly ? (
                          <p className={READ_ONLY_FIELD_CLASS}>{CONTRACT_TYPE_LABELS[values.contractType]}</p>
                        ) : (
                          <AppSelect
                            value={values.contractType}
                            onValueChange={(next) => update("contractType", next as ContractType)}
                            options={CONTRACT_TYPE_OPTIONS}
                          />
                        )}
                      </div>
                      {textField("lcNo", values.contractType === "SALES_CONTRACT" ? "Contract No" : "L/C No", 100, true)}
                      {dayField("lcDate", values.contractType === "SALES_CONTRACT" ? "Contract Date" : "L/C Date", true)}
                      {lookupField("buyer", "Buyer", lookups.buyer, { href: "/merchandising/masters/buyers", label: "buyer" }, {
                        required: true,
                        locked: partiesLocked,
                        // The lines are the buyer's job lines: another buyer starts them again.
                        onChange: (option) =>
                          onValuesChange((current) => ({
                            ...current,
                            buyer: option,
                            lines: option?.value === current.buyer?.value ? current.lines : [],
                          })),
                      })}
                      {lookupField("currency", "Currency", lookups.currency, { href: "/app-config/data/currencies", label: "currency" }, {
                        required: true,
                        locked: partiesLocked,
                      })}
                      {numberField("lcValue", "L/C Value", true)}
                      {numberField("tolerancePercent", "Tolerance %")}
                      {dayField("lastShipmentDate", "Last Shipment Date")}
                      {dayField("expiryDate", "Expiry Date")}
                      {textField("expiryPlace", "Expiry Place", 100)}
                      {numberField("btbLimitPercent", "BTB Limit %")}
                      <BankPickerField label="Issuing Bank" value={values.issuingBank} onValueChange={(option) => update("issuingBank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
                      <BankPickerField label="Advising Bank" value={values.advisingBank} onValueChange={(option) => update("advisingBank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
                      <BankPickerField label="Lien Bank" value={values.lienBank} onValueChange={(option) => update("lienBank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
                      {info && info.status !== "DRAFT" ? (
                        <ReadOnlyField
                          label={info.status === "CANCELLED" ? "Cancelled On" : info.status === "CLOSED" ? "Closed On" : "Opened On"}
                          value={formatDay(info.status === "CANCELLED" ? info.cancelledDate : info.status === "CLOSED" ? info.closedDate : info.openedDate)}
                        />
                      ) : null}
                      {info?.status === "CANCELLED" && info.cancelReason ? (
                        <div className={cn(FIELD_CLASS, "sm:col-span-2 xl:col-span-4")}>
                          <FieldLabel>Cancel Reason</FieldLabel>
                          <p className="text-xs whitespace-pre-wrap text-red-700 dark:text-red-300">{info.cancelReason}</p>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <CardTitle className="text-sm">Terms</CardTitle>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 py-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
                      {lookupField("paymentTerm", "Payment Term", lookups.paymentTerm, { href: "/merchandising/masters/payment-terms", label: "payment term" })}
                      {lookupField("deliveryTerm", "Delivery Term", lookups.deliveryTerm, { href: "/merchandising/masters/delivery-terms", label: "delivery term" })}
                      {lookupField("shipMode", "Ship Mode", lookups.shipMode, { href: "/merchandising/masters/ship-modes", label: "ship mode" })}
                      {lookupField("portOfLoading", "Port of Loading", lookups.portOfLoading, { href: "/merchandising/masters/ports-of-loading", label: "port of loading" })}
                      {lookupField("portOfDischarge", "Port of Discharge", lookups.portOfDischarge, {
                        href: "/merchandising/masters/ports-of-discharge",
                        label: "port of discharge",
                      })}
                      {flag("partialShipmentAllowed", "Partial Shipment Allowed")}
                      {flag("transshipmentAllowed", "Transshipment Allowed")}
                    </CardContent>
                  </Card>

                  {amending ? (
                    <LcAmendmentEntryCard
                      values={values}
                      amendmentNo={info?.amendmentNo ?? 0}
                      onChange={(patch) => onValuesChange((current) => ({ ...current, ...patch }))}
                      onUploadFile={onUploadFile}
                      onDownloadFile={onDownloadFile}
                    />
                  ) : null}

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-sm">PO Lines</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                          {values.lines.length} {values.lines.length === 1 ? "row" : "rows"}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">{formatQty(totals.quantity)} pcs</Badge>
                      </div>
                      {readOnly ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={APP_FORM_SECTION_BUTTON_CLASS}
                          disabled={!values.buyer}
                          title={values.buyer ? undefined : "Pick the buyer first"}
                          onClick={onAddLines}
                        >
                          <Plus className="size-3" />
                          Add PO lines
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="grid gap-3 px-3 py-3 sm:px-4 2xl:grid-cols-[minmax(0,1fr)_18rem]">
                      <div className="min-w-0">
                        {values.lines.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                            {readOnly ? "No PO lines." : values.buyer ? "Use Add PO lines to pick the buyer's PO + style lines." : "Pick the buyer, then use Add PO lines."}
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
                                  <AppGridTh column="delivery" className="px-2 py-2">Delivery</AppGridTh>
                                  <AppGridTh column="order" className="px-2 py-2 text-right">Order</AppGridTh>
                                  <AppGridTh column="default" className="px-2 py-2 text-right" title="The job lines' FOB, weighted by their quantities">FOB</AppGridTh>
                                  <AppGridTh column="qty" className="px-2 py-2 text-right">Qty *</AppGridTh>
                                  <AppGridTh column="price" className="px-2 py-2 text-right">Unit Price *</AppGridTh>
                                  <AppGridTh column="amount" className="px-2 py-2 text-right">Amount</AppGridTh>
                                  <AppGridTh column="invoiced" className="px-2 py-2 text-right" title="Pieces on commercial invoices that picked this L/C">Invoiced</AppGridTh>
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
                                {values.lines.map((line, index) => (
                                  <tr key={line.key} className="bg-white dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                    <td className={TEXT_CELL_CLASS}>{line.jobNo || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={line.poNo}>{line.poNo || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={line.styleNo}>{line.styleNo || "-"}</td>
                                    <td className={TEXT_CELL_CLASS}>{formatDay(line.deliveryDate)}</td>
                                    <td className={NUM_CELL_CLASS}>{formatQty(line.orderQty)}</td>
                                    <td className={cn(NUM_CELL_CLASS, "text-slate-500")}>{formatPrice(line.defaultUnitPrice)}</td>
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
                                            className={cn(CELL_INPUT_CLASS, "text-right")}
                                          />
                                        </td>
                                        <td className="px-1 py-1">
                                          <Input
                                            value={line.unitPrice}
                                            inputMode="decimal"
                                            aria-label="Unit price"
                                            {...appGridCell(LINES_GRID_ID, index, 1)}
                                            onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })}
                                            className={cn(CELL_INPUT_CLASS, "text-right")}
                                          />
                                        </td>
                                      </>
                                    )}
                                    <td className={cn(NUM_CELL_CLASS, "font-semibold")}>{formatMoney(lineAmount(line))}</td>
                                    <td className={cn(NUM_CELL_CLASS, "text-slate-500")}>{line.invoicedQty ? formatQty(line.invoicedQty) : "-"}</td>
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
                                ))}
                                <tr className="bg-slate-50 font-semibold dark:bg-white/[0.04]">
                                  <td className={TD_CLASS} colSpan={7}>Total</td>
                                  <td className={NUM_CELL_CLASS}>{formatQty(totals.quantity)}</td>
                                  <td className={TD_CLASS} />
                                  <td className={cn(NUM_CELL_CLASS, overValue && "text-red-700 dark:text-red-300")}>{formatMoney(totals.amount)}</td>
                                  <td className={TD_CLASS} colSpan={readOnly ? 2 : 3} />
                                </tr>
                              </tbody>
                            </AppGridTable>
                          </div>
                        )}
                      </div>
                      <dl className="h-fit w-full space-y-1 justify-self-end rounded-lg sm:max-w-sm 2xl:max-w-none border border-slate-200/70 bg-white p-3 text-xs dark:border-white/10 dark:bg-white/[0.02]">
                        <Figure label="L/C value" value={money(totals.value)} />
                        <Figure label="With tolerance (max)" value={money(totals.max)} />
                        <Figure label="PO lines" value={money(totals.amount)} tone={overValue ? "warn" : undefined} />
                        <div className="border-t border-slate-200/70 pt-1 dark:border-white/10">
                          <Figure label="Room left" value={money(totals.max - totals.amount)} tone={overValue ? "warn" : "good"} />
                        </div>
                      </dl>
                    </CardContent>
                  </Card>

                  <Card className={APP_FORM_SECTION_CARD_CLASS}>
                    <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                      <div className="flex flex-wrap items-center gap-1">
                        <CardTitle className="text-sm">Back to Back &amp; Invoices</CardTitle>
                        <AppListPageLink href="/commercial/lc/back-to-back-lcs" label="back to back L/C" className={LINK_CLASS} />
                      </div>
                    </CardHeader>
                    <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 py-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-5">
                      <ReadOnlyField label="BTB Limit" value={money(totals.btbLimit)} />
                      <ReadOnlyField label={`BTB Opened (${info?.btbLcCount ?? 0})`} value={money(btbUsed)} />
                      <ReadOnlyField label="BTB Balance" value={money(totals.btbLimit - btbUsed)} />
                      <ReadOnlyField
                        label={`Invoiced (${info?.invoiceCount ?? 0})`}
                        value={`${money(info?.invoicedAmount ?? 0)} · ${formatQty(info?.invoicedQuantity ?? 0)} pcs`}
                      />
                      <ReadOnlyField label="Realised" value={money(info?.receivedAmount ?? 0)} />
                      <p className="text-[11px] text-slate-500 sm:col-span-2 xl:col-span-5 dark:text-slate-400">
                        BTB Limit = L/C মূল্য × BTB Limit %। এই L/C-র বিপরীতে খোলা ব্যাক-টু-ব্যাক L/C-গুলোর মোট এর বেশি হতে পারে না; ইনভয়েসড = যে কমার্শিয়াল ইনভয়েসগুলো এই L/C বেছে নিয়েছে; Realised = সেই ইনভয়েসগুলোর বিপরীতে Buyer Receipt-এ পাওয়া টাকা।
                      </p>
                    </CardContent>
                  </Card>

                  {isEdit && info && info.amendments.length > 0 ? (
                    <Card className={APP_FORM_SECTION_CARD_CLASS}>
                      <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-sm">Amendments &amp; Corrections</CardTitle>
                          <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{info.amendments.length}</Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="px-3 py-3 sm:px-4">
                        <LcAmendmentsTable
                          gridId={AMENDMENTS_GRID_ID}
                          amendments={info.amendments}
                          onEdit={onEditAmendment}
                          onDownloadFile={onDownloadFile}
                        />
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
                    pageName="Export LC"
                    title="Export L/C number format (for the whole organization)"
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
                    {isEdit ? (correcting ? "Correct" : amending ? "Amend" : "Update") : "Save"}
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
