"use client"

import { useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react"
import { CheckCircle2, Download, Paperclip, Pencil, Plus, RotateCcw, Scale, Trash2, X, XCircle, Loader2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_BORDERED_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { formatAuditDateTime } from "@/components/app-audit-columns"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import {
  FIELD_CLASS,
  FIELD_INPUT_CLASS,
  FieldLabel,
  HEAD_CLASS,
  LINK_CLASS,
  moneyIn,
  NUM_CELL_CLASS,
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
  CLAIM_TYPES,
  claimTypeLabel,
  formatDay,
  recoveryMethodLabel,
  todayValue,
  type AttachedFile,
  type ClaimFormInfo,
  type ClaimFormValues,
  type ClaimRecovery,
} from "../claim.types"
import { ClaimStatusBadge } from "./active-claims-section"
import type { ClaimOptionLoader } from "./claim-filters"

const NO_ITEMS: ClaimOptionLoader = async () => ({ items: [], hasNextPage: false })

/** An invoice option also names its shipment, filled in with it. */
export type ClaimInvoiceOption = AppComboboxOption & { shipmentId?: string; shipmentNo?: string }

/** The dialog's pickers. The invoice depends on the buyer and the currency; shipment and inspection on the buyer. */
export type ClaimLookups = {
  buyer: ClaimOptionLoader
  currency: ClaimOptionLoader
  supplier: ClaimOptionLoader
  invoice: (params: AppComboboxLoadParams, buyerId: string, currencyId: string) => ReturnType<ClaimOptionLoader>
  shipment: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<ClaimOptionLoader>
  inspection: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<ClaimOptionLoader>
}

/** The steps the editor offers; one left out is not shown. */
export type ClaimActions = {
  onAgree?: () => void
  onReject?: () => void
  onCompanyShare?: () => void
  onReopen?: () => void
  onDelete?: () => void
  onAddRecovery?: () => void
  onEditRecovery?: (recovery: ClaimRecovery) => void
  onDeleteRecovery?: (recovery: ClaimRecovery) => void
}

const RECOVERY_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "date", width: 110 },
  { id: "method", width: 150 },
  { id: "reference", width: 160 },
  { id: "amount", width: 130 },
  { id: "remarks", width: 220 },
  { id: "entered", width: 190 },
]

export function ClaimFormDialog({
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
  /** An agreed or rejected claim, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: ClaimFormValues
  info: ClaimFormInfo | null
  errors: string[]
  lookups: ClaimLookups
  actions: ClaimActions
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<ClaimFormValues>>
  onUploadFile: (file: File) => Promise<AttachedFile>
  onDownloadFile: (file: AttachedFile) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")

  const buyerId = values.buyer?.value ?? ""
  const currencyId = values.currency?.value ?? ""
  const { invoice, shipment, inspection } = lookups
  // One loader per what it depends on: a picker reloads only when that changes.
  const invoiceLoader = useMemo<ClaimOptionLoader>(
    () => (buyerId && currencyId ? (params) => invoice(params, buyerId, currencyId) : NO_ITEMS),
    [buyerId, currencyId, invoice],
  )
  const shipmentLoader = useMemo<ClaimOptionLoader>(() => (buyerId ? (params) => shipment(params, buyerId) : NO_ITEMS), [buyerId, shipment])
  const inspectionLoader = useMemo<ClaimOptionLoader>(() => (buyerId ? (params) => inspection(params, buyerId) : NO_ITEMS), [buyerId, inspection])

  const update = <K extends keyof ClaimFormValues>(key: K, value: ClaimFormValues[K]) => onValuesChange((current) => ({ ...current, [key]: value }))

  // Another buyer clears the links of the old one; another currency the invoice (it must be in the claim's currency).
  function setBuyer(buyer: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.buyer?.value === buyer?.value ? { ...current, buyer } : { ...current, buyer, invoice: null, shipment: null, inspection: null },
    )
  }
  function setCurrency(currency: AppComboboxOption | null) {
    onValuesChange((current) => (current.currency?.value === currency?.value ? { ...current, currency } : { ...current, currency, invoice: null }))
  }
  // An invoice brings its shipment with it (the API refuses an invoice of another shipment).
  function setInvoice(next: AppComboboxOption | null) {
    const picked = next as ClaimInvoiceOption | null
    onValuesChange((current) => ({
      ...current,
      invoice: next,
      shipment: picked?.shipmentId ? { value: picked.shipmentId, label: picked.shipmentNo || current.shipment?.label || "" } : current.shipment,
    }))
  }

  async function pickFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (!file) return
    setUploading(true)
    setUploadError("")
    try {
      update("file", await onUploadFile(file))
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
    loadItems: ClaimOptionLoader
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

  function headerButton(label: string, icon: ReactNode, onClick: (() => void) | undefined, tone?: "good" | "bad") {
    if (!onClick) return null
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(
          APP_FORM_SECTION_BUTTON_CLASS,
          tone === "good" && "border-emerald-200 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-200",
          tone === "bad" && "border-red-200 text-red-700 dark:border-red-400/30 dark:text-red-200",
        )}
        onClick={onClick}
      >
        {icon}
        {label}
      </Button>
    )
  }

  const currency = info?.currencyCode || values.currency?.label || ""
  const status = info?.status ?? "OPEN"
  const decided = isEdit && status !== "OPEN"
  const agreed = status === "AGREED"
  const recoveries = info?.recoveries ?? []
  const recoveryActions = Boolean(actions.onEditRecovery || actions.onDeleteRecovery)
  const recoveryColumns: AppGridColumn[] = recoveryActions ? [...RECOVERY_COLUMNS, { id: "actions", width: 64, resizable: false }] : RECOVERY_COLUMNS

  const title = !isEdit ? "New claim" : readOnly ? `Claim ${info?.claimNo ?? ""}` : `Edit claim ${info?.claimNo ?? ""}`
  const description = !isEdit
    ? "বায়ারের দাবি (Quality, দেরিতে বা কম শিপমেন্ট, Air freight, ডিসকাউন্ট …) লিখুন: তারিখ, বায়ার, মুদ্রা, কী নিয়ে দাবি ও কত টাকা। চাইলে কমার্শিয়াল ইনভয়েস, শিপমেন্ট, ইন্সপেকশন ও দায়ী কোম্পানি যুক্ত করুন। সেভের পর বায়ারের সাথে মীমাংসা হলে Agree, না হলে Reject করুন।"
    : readOnly
      ? status === "OPEN"
        ? "এই দাবি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
        : agreed
          ? "দাবিটি মীমাংসিত (Agreed), তাই এর তথ্য বদলানো যাবে না। বায়ার Buyer Receipt-এ deduction দিয়ে এটি কাটে; কোম্পানির অংশের আদায় নিচের Recoveries-এ লিখুন। বদলাতে হলে (কিছু কাটা বা আদায় না হয়ে থাকলে) Reopen করুন।"
          : "দাবিটি বাতিল (Rejected), তাই বদলানো যাবে না; দরকার হলে Reopen করে আবার Open করুন।"
      : "Open দাবি বদলানো যাবে। বায়ারের সাথে মীমাংসা হলে Agree (কত টাকায় ও কোম্পানির অংশ কত), না হলে Reject করুন।"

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
      configuration={configurationCtx ? { ctx: configurationCtx, pageName: "Claim", title: "Claim", defaultFormat: "CLM-{{GrossSerial}}" } : undefined}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Claim</CardTitle>
            {isEdit && info ? <ClaimStatusBadge status={info.status} /> : null}
          </div>
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {headerButton("Agree", <CheckCircle2 className="size-3" />, actions.onAgree, "good")}
              {headerButton("Reject", <XCircle className="size-3" />, actions.onReject, "bad")}
              {headerButton("Company share", <Scale className="size-3" />, actions.onCompanyShare)}
              {headerButton("Reopen", <RotateCcw className="size-3" />, actions.onReopen)}
              {headerButton("Delete", <Trash2 className="size-3" />, actions.onDelete, "bad")}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          {isEdit ? <ReadOnlyField label="Claim No" value={info?.claimNo ?? ""} /> : null}
          <div className={FIELD_CLASS}>
            <FieldLabel required>Type</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{claimTypeLabel(values.claimType)}</p>
            ) : (
              <AppSelect value={values.claimType} options={CLAIM_TYPES} onValueChange={(claimType) => update("claimType", claimType)} triggerClassName={FIELD_INPUT_CLASS} />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel required>Claim Date</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.claimDate)}</p>
            ) : (
              <AppDatePicker value={values.claimDate} required max={todayValue()} onValueChange={(value) => update("claimDate", value)} className={FIELD_INPUT_CLASS} />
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
            label: "Currency",
            href: "/app-config/data/currencies",
            noun: "currency",
            value: values.currency,
            onChange: setCurrency,
            loadItems: lookups.currency,
            placeholder: "Search currency",
            required: true,
          })}
          <div className={FIELD_CLASS}>
            <FieldLabel required>Claimed Amount</FieldLabel>
            {readOnly ? (
              <p className={cn(READ_ONLY_FIELD_CLASS, "justify-end tabular-nums")}>{moneyIn(currency, Number(values.claimedAmount) || 0)}</p>
            ) : (
              <Input
                value={values.claimedAmount}
                inputMode="decimal"
                placeholder="0.00"
                onChange={(event) => update("claimedAmount", event.target.value)}
                className={cn(FIELD_INPUT_CLASS, "text-right")}
              />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel>Buyer Reference</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS} title={values.buyerReference}>{values.buyerReference || "-"}</p>
            ) : (
              <Input
                value={values.buyerReference}
                maxLength={100}
                placeholder="The buyer's claim / debit note no."
                onChange={(event) => update("buyerReference", event.target.value)}
                className={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <div className={cn(FIELD_CLASS, "sm:col-span-2 xl:col-span-4")}>
            <FieldLabel required>Description</FieldLabel>
            {readOnly ? (
              <p className="min-h-7 text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.description || "-"}</p>
            ) : (
              <Textarea
                value={values.description}
                rows={2}
                maxLength={1000}
                placeholder="What the buyer claims for: shade variation in 1 200 pcs, 10 days late, air freight cost ..."
                onChange={(event) => update("description", event.target.value)}
                className="min-h-12 text-xs"
              />
            )}
          </div>
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Against</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 px-3 pb-2 sm:px-4">
          <div className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-4">
            {lookupField({
              label: "Commercial Invoice",
              href: "/commercial/lc/commercial-invoices",
              noun: "commercial invoice",
              value: values.invoice,
              onChange: setInvoice,
              loadItems: invoiceLoader,
              placeholder: values.buyer && values.currency ? "The buyer's invoices (optional)" : "Pick the buyer and currency first",
            })}
            {lookupField({
              label: "Shipment",
              href: "/merchandising/production/orders/shipments",
              noun: "shipment",
              value: values.shipment,
              onChange: (next) => update("shipment", next),
              loadItems: shipmentLoader,
              placeholder: values.buyer ? "The buyer's shipments (optional)" : "Pick the buyer first",
            })}
            {lookupField({
              label: "Quality Inspection",
              href: "/quality/inspections",
              noun: "quality inspection",
              value: values.inspection,
              onChange: (next) => update("inspection", next),
              loadItems: inspectionLoader,
              placeholder: values.buyer ? "The buyer's inspections (optional)" : "Pick the buyer first",
            })}
            {lookupField({
              label: "Company",
              href: "/app-config/data/suppliers",
              noun: "supplier",
              value: values.supplier,
              onChange: (next) => update("supplier", next),
              loadItems: lookups.supplier,
              placeholder: "The company responsible (optional)",
            })}
          </div>
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              ইনভয়েস বাছলে তার শিপমেন্টও বসে যায়। ইনভয়েস দাবির মুদ্রায় হতে হবে; Company হলো যে সাপ্লায়ার/কোম্পানি দায়ী, যার কাছ থেকে তার অংশ আদায় হবে।
            </p>
          )}
        </CardContent>
      </Card>

      {decided && info ? (
        <Card className={APP_FORM_SECTION_CARD_CLASS}>
          <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
            <CardTitle className="text-sm">{agreed ? "Agreement & Settlement" : "Rejection"}</CardTitle>
          </CardHeader>
          <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
            <ReadOnlyField label={agreed ? "Agreed" : "Rejected"} value={[formatDay(info.decidedDate), info.decidedByName].filter(Boolean).join(" · ") || "-"} />
            {agreed ? (
              <>
                <ReadOnlyField label="Agreed Amount" value={moneyIn(currency, info.agreedAmount)} />
                <ReadOnlyField label="Settled by Buyer" value={moneyIn(currency, info.settledAmount)} />
                <ReadOnlyField
                  label="Buyer Balance"
                  value={<span className={info.balanceAmount > 0 ? "text-amber-700 dark:text-amber-300" : undefined}>{moneyIn(currency, info.balanceAmount)}</span>}
                />
                <ReadOnlyField label="Buyer Receipts" value={info.receiptNos || "-"} />
                <ReadOnlyField label="Company Share" value={info.companyShareAmount > 0 ? `${moneyIn(currency, info.companyShareAmount)} · ${info.supplierName || "-"}` : "-"} />
                <ReadOnlyField label="Recovered" value={moneyIn(currency, info.recoveredAmount)} />
                <ReadOnlyField label="Left to Recover" value={moneyIn(currency, info.recoveryBalanceAmount)} />
              </>
            ) : null}
            <ReadOnlyField label={agreed ? "Note" : "Reason"} value={info.decisionNote || "-"} className="sm:col-span-2 xl:col-span-4" />
            {agreed ? (
              <p className="text-[11px] text-slate-500 sm:col-span-2 xl:col-span-4 dark:text-slate-400">
                বায়ার Buyer Receipt-এর কোনো লাইনে এই দাবি বেছে deduction দিলে তা Settled হিসেবে এখানে গোনা হয়।
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {agreed && info && (info.companyShareAmount > 0 || recoveries.length > 0) ? (
        <Card className={APP_FORM_SECTION_CARD_CLASS}>
          <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-sm">Recoveries from the Company</CardTitle>
              <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                {moneyIn(currency, info.recoveredAmount)} of {moneyIn(currency, info.companyShareAmount)}
              </Badge>
            </div>
            {actions.onAddRecovery ? (
              <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={actions.onAddRecovery}>
                <Plus className="size-3" />
                Add recovery
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="px-3 py-3 sm:px-4">
            {recoveries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                Nothing recovered yet. Use Add recovery for each debit note, deduction or payment from the company.
              </div>
            ) : (
              <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                <AppGridTable gridId="claim-recoveries" columns={recoveryColumns} className="text-left text-xs">
                  <thead className={HEAD_CLASS}>
                    <tr>
                      <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                      <AppGridTh column="date" className="px-2 py-2">Date</AppGridTh>
                      <AppGridTh column="method" className="px-2 py-2">Method</AppGridTh>
                      <AppGridTh column="reference" className="px-2 py-2">Reference</AppGridTh>
                      <AppGridTh column="amount" className="px-2 py-2 text-right">Amount</AppGridTh>
                      <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                      <AppGridTh column="entered" className="px-2 py-2">Entered</AppGridTh>
                      {recoveryActions ? (
                        <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                          <span className="sr-only">Actions</span>
                        </AppGridTh>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {recoveries.map((recovery, index) => (
                      <tr key={recovery.id} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        <td className={TEXT_CELL_CLASS}>{formatDay(recovery.recoveryDate)}</td>
                        <td className={TEXT_CELL_CLASS}>{recoveryMethodLabel(recovery.method)}</td>
                        <td className={TEXT_CELL_CLASS} title={recovery.reference ?? undefined}>{recovery.reference || "-"}</td>
                        <td className={NUM_CELL_CLASS}>{moneyIn(currency, recovery.amount)}</td>
                        <td className={TEXT_CELL_CLASS} title={recovery.remarks ?? undefined}>{recovery.remarks || "-"}</td>
                        <td className={TEXT_CELL_CLASS}>
                          {[recovery.createdByName, recovery.createdDate ? formatAuditDateTime(recovery.createdDate) : ""].filter(Boolean).join(" · ") || "-"}
                        </td>
                        {recoveryActions ? (
                          <td className={PINNED_CELL_CLASS}>
                            <div className="flex justify-center gap-0.5">
                              {actions.onEditRecovery ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-6 rounded-full text-slate-500"
                                  aria-label="Correct recovery"
                                  onClick={() => actions.onEditRecovery?.(recovery)}
                                >
                                  <Pencil className="size-3" />
                                </Button>
                              ) : null}
                              {actions.onDeleteRecovery ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                  aria-label="Take the recovery back"
                                  onClick={() => actions.onDeleteRecovery?.(recovery)}
                                >
                                  <Trash2 className="size-3" />
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </AppGridTable>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">File & Remarks</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 px-3 pb-2 sm:px-4 lg:grid-cols-2">
          <div className={FIELD_CLASS}>
            <FieldLabel>Claim Letter / Evidence</FieldLabel>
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
              <p className="text-[11px] text-slate-500 dark:text-slate-400">বায়ারের দাবির চিঠি, ছবি বা ডেবিট নোট যুক্ত করুন (সর্বোচ্চ ২০ MB)।</p>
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
    </PaymentEditorShell>
  )
}
