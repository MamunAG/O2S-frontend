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
import { AppListPageLink } from "@/components/app-list-page-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  LcAmendmentEntryCard,
  LcAmendmentsTable,
  LcStatusBadge,
  type LcFileHandlers,
} from "@/features/merchandising/export-lcs/component/lc-common"
import type { LcAmendment } from "@/features/merchandising/export-lcs/export-lc.types"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { cn } from "@/lib/utils"

import {
  btbValue,
  formatDay,
  formatMoney,
  formatQty,
  type BackToBackLcFormInfo,
  type BackToBackLcFormValues,
  type BtbLimit,
} from "../back-to-back-lc.types"
import { BankPickerField } from "@/features/merchandising/banks/component/bank-picker-field"
import type { BackToBackLcOptionLoader } from "./back-to-back-lc-filters"

type ValuesUpdate = BackToBackLcFormValues | ((current: BackToBackLcFormValues) => BackToBackLcFormValues)

export type BackToBackLcLookups = {
  exportLc: BackToBackLcOptionLoader
  supplier: BackToBackLcOptionLoader
}

/** The stored L/C's status steps (edit mode); each left out hides its button. */
export type BackToBackLcActions = {
  onOpenLc?: () => void
  onClose?: () => void
  onCancelLc?: () => void
  onReopen?: () => void
  onDelete?: () => void
}

export type BackToBackLcFormDialogProps = {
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
  values: BackToBackLcFormValues
  info: BackToBackLcFormInfo | null
  /** The export L/C's figures; null while not known (a new L/C whose export L/C could not be read). */
  limit: BtbLimit | null
  errors: string[]
  lookups: BackToBackLcLookups
  onValuesChange: (update: ValuesUpdate) => void
  /** A new export L/C picked: the workspace reads its limit and drops the PIs. */
  onExportLcChange: (option: AppComboboxOption | null) => void
  /** Opens the Add PIs picker (needs the export L/C and the supplier). */
  onAddPis: () => void
  actions: BackToBackLcActions
  /** Shows the Configuration (R29): the organization's "Back to Back LC" number format. Left out to hide it. */
  configurationCtx?: ApiContext
  /** Opens a history row's edit dialog (Update permission, any status); left out = no pencil. */
  onEditAmendment?: (row: LcAmendment) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
} & LcFileHandlers

const FIELD_CLASS = "min-w-0 space-y-0.5"
const FIELD_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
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

const PIS_GRID_ID = "back-to-back-lc-pis"
const AMENDMENTS_GRID_ID = "back-to-back-lc-amendments"
const DEFAULT_FORMAT = "BTB-{{GrossSerial}}"

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function ReadOnlyField({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={FIELD_CLASS}>
      <FieldLabel>{label}</FieldLabel>
      <p className={cn(READ_ONLY_FIELD_CLASS, className)} title={typeof value === "string" ? value : undefined}>{value || "-"}</p>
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

type TextKey = "lcNo"
type NumberKey = "tolerancePercent" | "tenorDays"
type DayKey = "applicationDate" | "lcDate" | "expiryDate" | "lastShipmentDate"

export function BackToBackLcFormDialog({
  open,
  mode,
  bankLoader,
  readOnly: lockedByRecord,
  view,
  loading,
  submitting,
  values,
  info,
  limit,
  errors,
  lookups,
  onValuesChange,
  onExportLcChange,
  onAddPis,
  actions,
  configurationCtx,
  onEditAmendment,
  onOpenChange,
  onSubmit,
  onUploadFile,
  onDownloadFile,
}: BackToBackLcFormDialogProps) {
  const isEdit = mode !== "create"
  // R32: view mode (after a save) shows the stored record as the read-only state does.
  const readOnly = lockedByRecord || Boolean(view)
  const amending = isEdit && info?.status === "OPENED" && !readOnly
  const correcting = amending && values.entryType === "CORRECTION"
  // An opened L/C keeps its export L/C, supplier, L/C no. and date (an amendment changes the rest).
  const fixedOnceOpened = readOnly || (isEdit && info != null && info.status !== "DRAFT")
  const value = btbValue(values)
  const currency = limit?.currencyCode ?? ""
  const money = (amount: number) => `${currency ? `${currency} ` : ""}${formatMoney(amount)}`
  const available = limit ? limit.btbLimitAmount - limit.otherBtbAmount : null
  const over = available != null && value > available + 0.005

  function update<K extends keyof BackToBackLcFormValues>(key: K, next: BackToBackLcFormValues[K]) {
    onValuesChange((current) => ({ ...current, [key]: next }))
  }

  function textField(key: TextKey, label: string, maxLength: number, locked = false) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly || locked ? (
          <p className={READ_ONLY_FIELD_CLASS} title={values[key]}>{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} maxLength={maxLength} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function numberField(key: NumberKey, label: string) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className={cn(READ_ONLY_FIELD_CLASS, "justify-end tabular-nums")}>{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} inputMode="decimal" onChange={(event) => update(key, event.target.value)} className={cn(FIELD_INPUT_CLASS, "text-right")} />
        )}
      </div>
    )
  }

  function dayField(key: DayKey, label: string, options: { required?: boolean; locked?: boolean } = {}) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={options.required}>{label}</FieldLabel>
        {readOnly || options.locked ? (
          <p className={READ_ONLY_FIELD_CLASS}>{values[key] ? formatDay(values[key]) : "-"}</p>
        ) : (
          <AppDatePicker value={values[key]} required={options.required} onValueChange={(next) => update(key, next)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  const title = !isEdit
    ? "New back to back L/C"
    : readOnly
      ? `Back to back L/C ${values.lcNo || info?.btbNo || ""}`
      : correcting
        ? `Correct back to back L/C ${values.lcNo}`
        : amending
          ? `Amend back to back L/C ${values.lcNo}`
        : `Edit back to back L/C ${values.lcNo || info?.btbNo || ""}`
  const description = !isEdit
    ? "যে এক্সপোর্ট L/C-র বিপরীতে খোলা হবে সেটি ও সাপ্লায়ার বেছে নিন, তারপর Add PIs দিয়ে সাপ্লায়ারের PI যোগ করুন। L/C-র মূল্য = PI-গুলোর মোট; এক্সপোর্ট L/C-র BTB লিমিটের মধ্যে থাকতে হবে। ব্যাংকের L/C নম্বর ও তারিখ পরে দেওয়া যায়, Open করার আগে লাগবে।"
    : info?.status === "OPENED"
      ? readOnly
        ? "এই L/C খোলা আছে; আপনার শুধু দেখার অনুমতি আছে।"
        : "L/C খোলা: সেভ করলে তা ইতিহাসে লেখা হবে, ব্যাংকের অ্যামেন্ডমেন্ট হলে Amendment (নম্বর বাড়বে, নোটিশ যুক্ত করা যায়), নিজের ভুল এন্ট্রি ঠিক করলে Correction (নম্বর বাড়বে না)। এক্সপোর্ট L/C, সাপ্লায়ার, L/C নম্বর ও তারিখ বদলানো যায় না।"
      : info?.status === "CLOSED" || info?.status === "CANCELLED"
        ? "এই L/C বন্ধ বা বাতিল: কিছু বদলাতে আগে Reopen করুন।"
        : readOnly
          ? "এই L/C শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
          : "Draft L/C: সব কিছু বদলানো যায়। ব্যাংকের L/C নম্বর ও তারিখ সেভ করে Open করুন (এক্সপোর্ট L/C Open থাকতে হবে)।"

  const piColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "pi", width: 170 },
    { id: "date", width: 100 },
    { id: "wo", width: 200 },
    { id: "job", width: 180 },
    { id: "qty", width: 90 },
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
                    pageName="Back to Back LC"
                    title="Back to back L/C number format (for the whole organization)"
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
                      <CardTitle className="text-sm">Back to Back L/C</CardTitle>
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
                      {isEdit ? <ReadOnlyField label="BTB No" value={info?.btbNo ?? ""} /> : null}
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel required>Export L/C</FieldLabel>
                          <AppListPageLink href="/commercial/lc/export-lcs" label="export L/C" className={LINK_CLASS} />
                        </div>
                        {fixedOnceOpened ? (
                          <p className={READ_ONLY_FIELD_CLASS} title={values.exportLc?.label}>{values.exportLc?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.exportLc}
                            onValueChange={onExportLcChange}
                            loadItems={lookups.exportLc}
                            initialLimit={20}
                            searchLimit={20}
                            placeholder="Search export L/C"
                            showClear={Boolean(values.exportLc)}
                            inputClassName={FIELD_INPUT_CLASS}
                          />
                        )}
                      </div>
                      <div className={FIELD_CLASS}>
                        <div className="flex items-center gap-1">
                          <FieldLabel required>Supplier</FieldLabel>
                          <AppListPageLink href="/app-config/data/suppliers" label="supplier" className={LINK_CLASS} />
                        </div>
                        {fixedOnceOpened ? (
                          <p className={READ_ONLY_FIELD_CLASS} title={values.supplier?.label}>{values.supplier?.label || "-"}</p>
                        ) : (
                          <AppCombobox
                            value={values.supplier}
                            // The PIs are the supplier's: another supplier starts them again.
                            onValueChange={(option) =>
                              onValuesChange((current) => ({
                                ...current,
                                supplier: option,
                                pis: option?.value === current.supplier?.value ? current.pis : [],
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
                      {dayField("applicationDate", "Application Date", { required: true })}
                      {textField("lcNo", "Bank L/C No", 100, fixedOnceOpened)}
                      {dayField("lcDate", "L/C Date", { locked: fixedOnceOpened })}
                      <ReadOnlyField label="Buyer" value={limit?.buyerName ?? ""} />
                      <ReadOnlyField label="L/C Value (PIs)" value={money(value)} className="justify-end tabular-nums" />
                      {isEdit && info ? <ReadOnlyField label="Paid to Supplier" value={money(info.paidAmount)} className="justify-end tabular-nums" /> : null}
                      {numberField("tolerancePercent", "Tolerance %")}
                      {numberField("tenorDays", "Tenor (days, 0 = at sight)")}
                      {dayField("lastShipmentDate", "Last Shipment Date")}
                      {dayField("expiryDate", "Expiry Date")}
                      <BankPickerField label="Issuing Bank" value={values.issuingBank} onValueChange={(option) => update("issuingBank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
                      <BankPickerField label="Advising Bank" value={values.advisingBank} onValueChange={(option) => update("advisingBank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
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
                        <CardTitle className="text-sm">Proforma Invoices</CardTitle>
                        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                          {values.pis.length} {values.pis.length === 1 ? "PI" : "PIs"}
                        </Badge>
                      </div>
                      {readOnly ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={APP_FORM_SECTION_BUTTON_CLASS}
                          disabled={!values.exportLc || !values.supplier}
                          title={values.exportLc && values.supplier ? undefined : "Pick the export L/C and the supplier first"}
                          onClick={onAddPis}
                        >
                          <Plus className="size-3" />
                          Add PIs
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="grid gap-3 px-3 py-3 sm:px-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
                      <div className="min-w-0">
                        {values.pis.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                            {readOnly
                              ? "No PIs."
                              : values.exportLc && values.supplier
                                ? "Use Add PIs to pick the supplier's proforma invoices."
                                : "Pick the export L/C and the supplier, then use Add PIs."}
                          </div>
                        ) : (
                          <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                            <AppGridTable gridId={PIS_GRID_ID} columns={piColumns} className="text-left text-xs">
                              <thead className={HEAD_CLASS}>
                                <tr>
                                  <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                                  <AppGridTh column="pi" className="px-2 py-2">Supplier PI No</AppGridTh>
                                  <AppGridTh column="date" className="px-2 py-2">PI Date</AppGridTh>
                                  <AppGridTh column="wo" className="px-2 py-2">Work Orders</AppGridTh>
                                  <AppGridTh column="job" className="px-2 py-2">Jobs</AppGridTh>
                                  <AppGridTh column="qty" className="px-2 py-2 text-right">Qty</AppGridTh>
                                  <AppGridTh column="amount" className="px-2 py-2 text-right">Amount</AppGridTh>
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
                                {values.pis.map((pi, index) => (
                                  <tr key={pi.key} className="bg-white dark:bg-transparent">
                                    <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                                    <td className={TEXT_CELL_CLASS} title={pi.piNo}>
                                      <p className="truncate font-medium">{pi.supplierPiNo || "-"}</p>
                                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{pi.piNo || "-"}</p>
                                    </td>
                                    <td className={TEXT_CELL_CLASS}>{formatDay(pi.piDate)}</td>
                                    <td className={TEXT_CELL_CLASS} title={pi.woNos}>{pi.woNos || "-"}</td>
                                    <td className={TEXT_CELL_CLASS} title={pi.jobNos}>{pi.jobNos || "-"}</td>
                                    <td className={NUM_CELL_CLASS}>{formatQty(pi.totalQuantity)}</td>
                                    <td className={cn(NUM_CELL_CLASS, "font-semibold")}>{formatMoney(pi.amount)}</td>
                                    {readOnly ? null : (
                                      <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 text-center dark:border-white/10 dark:bg-slate-950">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-sm"
                                          className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                          title="Take this PI off the L/C"
                                          onClick={() => update("pis", values.pis.filter((item) => item.key !== pi.key))}
                                        >
                                          <Trash2 className="size-3" />
                                          <span className="sr-only">Remove PI</span>
                                        </Button>
                                      </td>
                                    )}
                                  </tr>
                                ))}
                                <tr className="bg-slate-50 font-semibold dark:bg-white/[0.04]">
                                  <td className={TD_CLASS} colSpan={5}>Total</td>
                                  <td className={NUM_CELL_CLASS}>{formatQty(values.pis.reduce((sum, pi) => sum + pi.totalQuantity, 0))}</td>
                                  <td className={cn(NUM_CELL_CLASS, over && "text-red-700 dark:text-red-300")}>{formatMoney(value)}</td>
                                  {readOnly ? null : <td className={TD_CLASS} />}
                                </tr>
                              </tbody>
                            </AppGridTable>
                          </div>
                        )}
                      </div>
                      <dl className="h-fit space-y-1 rounded-lg border border-slate-200/70 bg-white p-3 text-xs dark:border-white/10 dark:bg-white/[0.02]">
                        {limit ? (
                          <>
                            <div className="flex items-center justify-between gap-2 pb-1">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">Export L/C limit</span>
                              {limit.exportLcStatus ? <LcStatusBadge status={limit.exportLcStatus} /> : null}
                            </div>
                            <Figure label="Export L/C value" value={money(limit.exportLcValue)} />
                            <Figure label="Back to back limit" value={money(limit.btbLimitAmount)} />
                            <Figure label="Other back to back L/Cs" value={money(limit.otherBtbAmount)} />
                            <Figure label="Available" value={money(available ?? 0)} />
                            <Figure label="This L/C" value={money(value)} tone={over ? "warn" : undefined} />
                            <div className="border-t border-slate-200/70 pt-1 dark:border-white/10">
                              <Figure label="Left after this" value={money((available ?? 0) - value)} tone={over ? "warn" : "good"} />
                            </div>
                          </>
                        ) : (
                          <p className="text-slate-500 dark:text-slate-400">
                            {values.exportLc
                              ? "এক্সপোর্ট L/C-র লিমিট এখানে দেখানো যাচ্ছে না (Export LC দেখার অনুমতি নেই); সেভ করার সময় API লিমিট মিলিয়ে দেখবে।"
                              : "এক্সপোর্ট L/C বেছে নিলে তার BTB লিমিট ও বাকি অংশ এখানে দেখা যাবে।"}
                          </p>
                        )}
                      </dl>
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
                    pageName="Back to Back LC"
                    title="Back to back L/C number format (for the whole organization)"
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
