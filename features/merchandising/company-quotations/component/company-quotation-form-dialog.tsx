"use client"

import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from "react"
import { Ban, CheckCircle2, Plus, RotateCcw, Trash2, Trophy } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import {
  APP_FORM_SECTION_BUTTON_CLASS,
  APP_FORM_SECTION_CARD_CLASS,
  APP_FORM_SECTION_HEADER_CLASS,
} from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LcFileField, type LcFileHandlers } from "@/features/merchandising/export-lcs/component/lc-common"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { OverdueBadge } from "@/features/merchandising/buyer-enquiries/component/active-buyer-enquiries-section"
import {
  CELL_INPUT_CLASS,
  FIELD_CLASS,
  FIELD_INPUT_CLASS,
  FieldLabel,
  HEAD_CLASS,
  LINK_CLASS,
  NUM_CELL_CLASS,
  PaymentEditorShell,
  PINNED_CELL_CLASS,
  PINNED_HEAD_CLASS,
  READ_ONLY_FIELD_CLASS,
  ReadOnlyField,
  TD_CLASS,
  TEXT_CELL_CLASS,
} from "@/features/merchandising/payments/component/payment-common"
import { ComplianceBadge, RatingText, VendorApprovalBadge } from "@/features/merchandising/vendor-profiles/component/active-vendor-profiles-section"
import { cn } from "@/lib/utils"

import {
  compareOffers,
  emptyOffer,
  formatDay,
  formatPrice,
  formatQty,
  todayValue,
  vendorFromSummary,
  type CompanyQuotationFormInfo,
  type CompanyQuotationFormValues,
  type OfferValues,
  type VendorSummary,
} from "../company-quotation.types"
import { pricesText, QuotationStatusBadge } from "./active-company-quotations-section"
import type { QuotationOptionLoader } from "./company-quotation-filters"

const OFFERS_GRID_ID = "company-quotation-offers"
const NO_ITEMS: QuotationOptionLoader = async () => ({ items: [], hasNextPage: false })
const VENDOR_PROFILES_ROUTE = "/merchandising/production/sourcing/vendors"

const OFFER_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "rank", width: 60 },
  { id: "company", width: 180 },
  { id: "vendor", width: 170 },
  { id: "offerDate", width: 130 },
  { id: "fob", width: 90 },
  { id: "cm", width: 90 },
  { id: "vsTarget", width: 120 },
  { id: "leadTime", width: 80 },
  { id: "delivery", width: 130 },
  { id: "moq", width: 90 },
  { id: "validUntil", width: 130 },
  { id: "file", width: 200 },
  { id: "remarks", width: 170 },
]

/** The dialog's pickers; the style list depends on the buyer, the job list on the buyer and the style. */
export type CompanyQuotationLookups = {
  buyer: QuotationOptionLoader
  currency: QuotationOptionLoader
  supplier: QuotationOptionLoader
  style: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<QuotationOptionLoader>
  job: (params: AppComboboxLoadParams, buyerId: string, styleId: string) => ReturnType<QuotationOptionLoader>
  orderQuantity: (jobId: string, styleId: string) => Promise<{ quantity: number; deliveryDate?: string | null }>
  vendorSummary: (supplierId: string) => Promise<VendorSummary | null>
}

/** The steps the editor offers; one left out is not shown. */
export type CompanyQuotationActions = {
  /** Opens the select dialog, on this offer when given. */
  onSelect?: (offerId?: string) => void
  onCancel?: () => void
  onReopen?: () => void
  onDelete?: () => void
}

/** "+0.20" / "-0.15" against the target: red over it, green under it. */
function VsTarget({ label, value }: { label: string; value: number | null }) {
  if (value == null) return null
  return (
    <span className={cn("block whitespace-nowrap tabular-nums", value > 0 ? "text-red-600 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300")}>
      {label} {value > 0 ? "+" : ""}
      {formatPrice(value)}
    </span>
  )
}

export function CompanyQuotationFormDialog({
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
  files,
  configurationCtx,
  onValuesChange,
  onError,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  /** "view": the stored record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** A selected or cancelled quotation, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: CompanyQuotationFormValues
  info: CompanyQuotationFormInfo | null
  errors: string[]
  lookups: CompanyQuotationLookups
  actions: CompanyQuotationActions
  files: LcFileHandlers
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<CompanyQuotationFormValues>>
  onError: (caught: unknown, fallback: string) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const buyerId = values.buyer?.value ?? ""
  const styleId = values.style?.value ?? ""
  const { style, job } = lookups
  // One loader per what it depends on: a picker reloads only when that changes.
  const styleLoader = useMemo<QuotationOptionLoader>(() => (buyerId ? (params) => style(params, buyerId) : NO_ITEMS), [buyerId, style])
  const jobLoader = useMemo<QuotationOptionLoader>(() => (buyerId && styleId ? (params) => job(params, buyerId, styleId) : NO_ITEMS), [buyerId, job, styleId])

  const comparison = compareOffers(values)
  const currency = values.currency?.label ?? ""

  const update = <K extends keyof CompanyQuotationFormValues>(key: K, value: CompanyQuotationFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  function updateOffer(key: string, patch: Partial<OfferValues>) {
    onValuesChange((current) => ({ ...current, offers: current.offers.map((offer) => (offer.key === key ? { ...offer, ...patch } : offer)) }))
  }

  // Another buyer's style and job do not belong here.
  function setBuyer(buyer: AppComboboxOption | null) {
    onValuesChange((current) => (current.buyer?.value === buyer?.value ? { ...current, buyer } : { ...current, buyer, style: null, job: null }))
  }

  function setStyle(picked: AppComboboxOption | null) {
    onValuesChange((current) => (current.style?.value === picked?.value ? { ...current, style: picked } : { ...current, style: picked, job: null }))
  }

  // A job's pieces of the style and their earliest delivery fill the quantity and the delivery date.
  function setJob(picked: AppComboboxOption | null) {
    update("job", picked)
    if (!picked || !styleId) return
    lookups
      .orderQuantity(picked.value, styleId)
      .then((order) => {
        onValuesChange((current) =>
          current.job?.value !== picked.value
            ? current
            : {
                ...current,
                quantity: order.quantity ? String(order.quantity) : current.quantity,
                deliveryDate: order.deliveryDate ? order.deliveryDate.slice(0, 10) : current.deliveryDate,
              },
        )
      })
      .catch((caught: unknown) => onError(caught, "Unable to read the job's quantity."))
  }

  // A picked company's vendor profile (approval, rating, compliance) shows beside its offer at once.
  function setSupplier(offerKey: string, supplier: AppComboboxOption | null) {
    updateOffer(offerKey, { supplier, vendor: supplier ? undefined : null })
    if (!supplier) return
    lookups
      .vendorSummary(supplier.value)
      .then((summary) => {
        onValuesChange((current) => ({
          ...current,
          offers: current.offers.map((offer) =>
            offer.key === offerKey && offer.supplier?.value === supplier.value ? { ...offer, vendor: vendorFromSummary(summary) } : offer,
          ),
        }))
      })
      .catch(() => {
        // only shown for comparison: the offer still saves
        updateOffer(offerKey, { vendor: null })
      })
  }

  function lookupField(props: {
    label: string
    href: string
    noun: string
    value: AppComboboxOption | null
    onChange: (option: AppComboboxOption | null) => void
    loadItems: QuotationOptionLoader
    placeholder: string
    required?: boolean
    emptyMessage?: string
  }) {
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required={props.required}>{props.label}</FieldLabel>
          <AppListPageLink href={props.href} label={props.noun} className={LINK_CLASS} />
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
            emptyMessage={props.emptyMessage}
            showClear={Boolean(props.value)}
            inputClassName={FIELD_INPUT_CLASS}
          />
        )}
      </div>
    )
  }

  function dayField(label: string, value: string, onChange: (value: string) => void, options: { required?: boolean; min?: string; max?: string } = {}) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={options.required}>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS}>{formatDay(value)}</p>
        ) : (
          <AppDatePicker value={value} required={options.required} min={options.min} max={options.max} onValueChange={onChange} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  function numberField(label: string, value: string, onChange: (value: string) => void, options: { required?: boolean; decimal?: boolean } = {}) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel required={options.required}>{label}</FieldLabel>
        {readOnly ? (
          <p className={cn(READ_ONLY_FIELD_CLASS, "text-right")}>{value ? (options.decimal ? formatPrice(Number(value)) : formatQty(Number(value))) : "-"}</p>
        ) : (
          <Input
            value={value}
            inputMode={options.decimal ? "decimal" : "numeric"}
            onChange={(event) => onChange(event.target.value)}
            className={cn(FIELD_INPUT_CLASS, "text-right")}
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

  function cellInput(offer: OfferValues, index: number, column: number, field: "fobPrice" | "cmPerDzn" | "leadTimeDays" | "minOrderQty" | "remarks", label: string) {
    const numeric = field !== "remarks"
    return (
      <td className="px-1 py-1">
        <Input
          value={offer[field]}
          maxLength={numeric ? undefined : 500}
          inputMode={field === "fobPrice" || field === "cmPerDzn" ? "decimal" : numeric ? "numeric" : undefined}
          aria-label={label}
          {...appGridCell(OFFERS_GRID_ID, index, column)}
          onChange={(event) => updateOffer(offer.key, { [field]: event.target.value })}
          className={cn(CELL_INPUT_CLASS, numeric && "text-right")}
        />
      </td>
    )
  }

  const status = info?.status ?? "OPEN"
  const offerColumns: AppGridColumn[] = readOnly ? OFFER_COLUMNS : [...OFFER_COLUMNS, { id: "actions", width: 64, resizable: false }]
  const lowestOf = (field: "fobPrice" | "cmPerDzn") => {
    const prices = values.offers.map((offer) => Number(offer[field])).filter((value) => value > 0)
    return prices.length ? Math.min(...prices) : null
  }
  const lowest = { fob: lowestOf("fobPrice"), cm: lowestOf("cmPerDzn") }
  const pricedOffers = values.offers.filter((offer) => (comparison.get(offer.key)?.rank ?? null) != null).length

  const title = !isEdit ? "New company quotation" : readOnly ? `Company quotation ${info?.quotationNo ?? ""}` : `Edit company quotation ${info?.quotationNo ?? ""}`
  const description = !isEdit
    ? "একটি স্টাইলের দাম কয়েকটি কোম্পানির কাছে চাওয়া: বায়ার, স্টাইল, (থাকলে) জব, পরিমাণ, Target FOB / CM ও ডেলিভারির তারিখ দিন; প্রতিটি কোম্পানির অফার (FOB, CM প্রতি ডজন, লিড টাইম, MOQ) Offers-এ যোগ করুন। পাশাপাশি তুলনা, ভেন্ডরের অনুমোদন, রেটিং ও কমপ্লায়েন্স দেখে একটি অফার Select করুন; সেটিই Order Placement-এ যায়।"
    : readOnly
      ? status === "SELECTED"
        ? "একটি অফার বাছাই হয়েছে, তাই কোটেশনটি আর বদলানো যাবে না। কোনো Order Placement এটি না নিলে Reopen করে আবার খোলা যায়।"
        : status === "CANCELLED"
          ? "কোটেশনটি বাতিল, তাই বদলানো যাবে না; দরকার হলে Reopen করুন।"
          : "এই কোটেশন শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "অনুরোধ ও অফার বদলানো যাবে। Rank সবচেয়ে কম FOB (না থাকলে CM) অনুযায়ী; সবুজ মানে Target-এর নিচে, লাল মানে উপরে। অফার বাছাই করতে আগে সেভ করুন, তারপর Select offer।"

  return (
    <PaymentEditorShell
      open={open}
      title={title}
      description={description}
      errors={errors}
      loading={loading}
      readOnly={readOnly}
      submitting={submitting}
      isEdit={isEdit}
      configuration={
        configurationCtx
          ? { ctx: configurationCtx, pageName: "Company Quotation", title: "Company Quotation", defaultFormat: "FQ-{{GrossSerial}}" }
          : undefined
      }
      footerNote={
        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
          {values.offers.length} offer(s) · {pricedOffers} priced
        </Badge>
      }
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Request</CardTitle>
            {isEdit && info ? <QuotationStatusBadge status={info.status} /> : null}
            {isEdit && info?.isOverdue ? <OverdueBadge /> : null}
          </div>
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {headerButton("Select offer", <CheckCircle2 className="size-3" />, actions.onSelect ? () => actions.onSelect?.() : undefined, "good")}
              {headerButton("Cancel", <Ban className="size-3" />, actions.onCancel, "bad")}
              {headerButton("Reopen", <RotateCcw className="size-3" />, actions.onReopen)}
              {headerButton("Delete", <Trash2 className="size-3" />, actions.onDelete, "bad")}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          {isEdit ? <ReadOnlyField label="Quotation No" value={info?.quotationNo ?? ""} /> : null}
          {dayField("Request Date", values.requestDate, (value) => update("requestDate", value), { required: true, max: todayValue() })}
          {dayField("Response Due", values.responseDueDate, (value) => update("responseDueDate", value), { min: values.requestDate || undefined })}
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
            placeholder: buyerId ? "Search style" : "Pick the buyer first",
            required: true,
          })}
          {lookupField({
            label: "Job",
            href: "/merchandising/production/orders/purchase-order",
            noun: "job",
            value: values.job,
            onChange: setJob,
            loadItems: jobLoader,
            placeholder: styleId ? "Search job (optional)" : "Pick the style first",
            emptyMessage: "No job of this buyer has a line of the style.",
          })}
          {lookupField({
            label: "Currency",
            href: "/app-config/data/currencies",
            noun: "currency",
            value: values.currency,
            onChange: (picked) => update("currency", picked),
            loadItems: lookups.currency,
            placeholder: "Search currency",
            required: true,
          })}
          {numberField("Quantity (pcs)", values.quantity, (value) => update("quantity", value), { required: true })}
          {numberField(`Target FOB${currency ? ` (${currency})` : ""}`, values.targetFob, (value) => update("targetFob", value), { decimal: true })}
          {numberField("Target CM / Dzn", values.targetCmPerDzn, (value) => update("targetCmPerDzn", value), { decimal: true })}
          {dayField("Delivery Date", values.deliveryDate, (value) => update("deliveryDate", value))}
          {status === "SELECTED" && info ? (
            <>
              <ReadOnlyField label="Selected Company" value={info.selectedSupplierName || "-"} />
              <ReadOnlyField label="Selected On" value={formatDay(info.selectedDate)} />
              <ReadOnlyField label="Selection Note" value={info.selectionNote || "-"} className="sm:col-span-2" />
              <ReadOnlyField label="Order Placements" value={String(info.orderPlacementCount)} />
            </>
          ) : null}
          {status === "CANCELLED" && info ? (
            <>
              <ReadOnlyField label="Cancelled On" value={formatDay(info.cancelledDate)} />
              <ReadOnlyField label="Reason" value={info.cancelReason || "-"} className="sm:col-span-2 xl:col-span-3" />
            </>
          ) : null}
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:col-span-2 xl:col-span-4">
              জব বাছালে সেই জবে স্টাইলটির মোট পিস ও প্রথম ডেলিভারির তারিখ নিজে থেকে বসে; দরকার হলে বদলানো যায়। জব ছাড়াও কোটেশন করা যায় (অর্ডার আসার আগে)।
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Offers &amp; Comparison</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.offers.length}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              onClick={() => onValuesChange((current) => ({ ...current, offers: [...current.offers, emptyOffer()] }))}
            >
              <Plus className="size-3" />
              Add offer
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.offers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No offers." : "Use Add offer for each company's price as it comes in."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={OFFERS_GRID_ID} columns={offerColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="rank" className="px-2 py-2 text-center" title="1 = the cheapest (by FOB when any offer gives one, else by CM)">Rank</AppGridTh>
                    <AppGridTh column="company" className="px-2 py-2">
                      <span className="inline-flex items-center gap-1">
                        Company
                        <AppListPageLink href="/app-config/data/suppliers" label="supplier" className={LINK_CLASS} />
                      </span>
                    </AppGridTh>
                    <AppGridTh column="vendor" className="px-2 py-2" title="The company's vendor profile: approval, rating, compliance">
                      <span className="inline-flex items-center gap-1">
                        Vendor
                        <AppListPageLink href={VENDOR_PROFILES_ROUTE} label="vendor profile" className={LINK_CLASS} />
                      </span>
                    </AppGridTh>
                    <AppGridTh column="offerDate" className="px-2 py-2">Offer Date</AppGridTh>
                    <AppGridTh column="fob" className="px-2 py-2 text-right">FOB</AppGridTh>
                    <AppGridTh column="cm" className="px-2 py-2 text-right">CM / Dzn</AppGridTh>
                    <AppGridTh column="vsTarget" className="px-2 py-2 text-right" title="Offer minus target: green under it, red over it">vs Target</AppGridTh>
                    <AppGridTh column="leadTime" className="px-2 py-2 text-right" title="Days">Lead Time</AppGridTh>
                    <AppGridTh column="delivery" className="px-2 py-2">Delivery</AppGridTh>
                    <AppGridTh column="moq" className="px-2 py-2 text-right">MOQ</AppGridTh>
                    <AppGridTh column="validUntil" className="px-2 py-2">Valid Until</AppGridTh>
                    <AppGridTh column="file" className="px-2 py-2">File</AppGridTh>
                    <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.offers.map((offer, index) => {
                    const compared = comparison.get(offer.key)
                    const vendor = offer.vendor
                    const suspended = vendor?.approvalStatus === "SUSPENDED"
                    return (
                      <tr
                        key={offer.key}
                        className={cn(
                          "bg-white dark:bg-transparent",
                          offer.isSelected && "bg-emerald-50/70 dark:bg-emerald-500/10",
                        )}
                      >
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        <td className={cn(TD_CLASS, "text-center")}>
                          {compared?.rank ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-0.5 font-semibold tabular-nums",
                                compared.rank === 1 ? "text-emerald-700 dark:text-emerald-300" : "text-slate-600 dark:text-slate-300",
                              )}
                            >
                              {compared.rank === 1 ? <Trophy className="size-3" /> : null}
                              {compared.rank}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                        {readOnly ? (
                          <td className={TEXT_CELL_CLASS} title={offer.supplier?.label}>
                            <span className="inline-flex max-w-full items-center gap-1">
                              <span className="truncate">{offer.supplier?.label || "-"}</span>
                              {offer.isSelected ? <CheckCircle2 className="size-3 shrink-0 text-emerald-600" /> : null}
                            </span>
                          </td>
                        ) : (
                          <td className="px-1 py-1">
                            <AppCombobox
                              value={offer.supplier}
                              onValueChange={(picked) => setSupplier(offer.key, picked)}
                              loadItems={lookups.supplier}
                              initialLimit={20}
                              searchLimit={20}
                              placeholder="Search company"
                              showClear={Boolean(offer.supplier)}
                              inputProps={{ "aria-label": "Company", ...appGridCell(OFFERS_GRID_ID, index, 0) }}
                              inputClassName={CELL_INPUT_CLASS}
                            />
                          </td>
                        )}
                        <td className={TD_CLASS}>
                          {vendor === undefined ? (
                            <span className="text-[11px] text-slate-400">{offer.supplier ? "Loading…" : "-"}</span>
                          ) : vendor === null ? (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">No vendor profile</span>
                          ) : (
                            <span className="flex min-w-0 flex-wrap items-center gap-1" title={[vendor.productCategories, vendor.auditSummary].filter(Boolean).join(" · ")}>
                              <VendorApprovalBadge status={vendor.approvalStatus} />
                              <ComplianceBadge status={vendor.complianceStatus} />
                              <RatingText value={vendor.rating} />
                            </span>
                          )}
                        </td>
                        {readOnly ? (
                          <>
                            <td className={TEXT_CELL_CLASS}>{formatDay(offer.offerDate)}</td>
                            <td className={cn(NUM_CELL_CLASS, compared?.isLowestFob && "font-semibold text-emerald-700 dark:text-emerald-300")}>
                              {offer.fobPrice ? formatPrice(Number(offer.fobPrice)) : "-"}
                            </td>
                            <td className={cn(NUM_CELL_CLASS, compared?.isLowestCm && "font-semibold text-emerald-700 dark:text-emerald-300")}>
                              {offer.cmPerDzn ? formatPrice(Number(offer.cmPerDzn)) : "-"}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-1 py-1">
                              <AppDatePicker
                                value={offer.offerDate}
                                required
                                max={todayValue()}
                                aria-label="Offer date"
                                {...appGridCell(OFFERS_GRID_ID, index, 1)}
                                onValueChange={(offerDate) => updateOffer(offer.key, { offerDate })}
                                className={CELL_INPUT_CLASS}
                              />
                            </td>
                            {cellInput(offer, index, 2, "fobPrice", "FOB price")}
                            {cellInput(offer, index, 3, "cmPerDzn", "CM per dozen")}
                          </>
                        )}
                        <td className={cn(NUM_CELL_CLASS, "text-[11px]")}>
                          {compared?.fobVsTarget == null && compared?.cmVsTarget == null ? (
                            "-"
                          ) : (
                            <>
                              <VsTarget label="FOB" value={compared?.fobVsTarget ?? null} />
                              <VsTarget label="CM" value={compared?.cmVsTarget ?? null} />
                            </>
                          )}
                        </td>
                        {readOnly ? (
                          <td className={NUM_CELL_CLASS}>{offer.leadTimeDays ? `${offer.leadTimeDays}d` : "-"}</td>
                        ) : (
                          cellInput(offer, index, 4, "leadTimeDays", "Lead time (days)")
                        )}
                        {readOnly ? (
                          <td className={cn(TEXT_CELL_CLASS, compared?.isLate && "text-red-600 dark:text-red-300")} title={compared?.isLate ? "After the wanted delivery date" : undefined}>
                            {formatDay(offer.offeredDeliveryDate)}
                            {compared?.isLate ? " (late)" : ""}
                          </td>
                        ) : (
                          <td className="px-1 py-1">
                            <AppDatePicker
                              value={offer.offeredDeliveryDate}
                              aria-label="Offered delivery date"
                              {...appGridCell(OFFERS_GRID_ID, index, 5)}
                              onValueChange={(offeredDeliveryDate) => updateOffer(offer.key, { offeredDeliveryDate })}
                              className={cn(CELL_INPUT_CLASS, compared?.isLate && "border-red-300 text-red-700 dark:border-red-400/40 dark:text-red-300")}
                            />
                          </td>
                        )}
                        {readOnly ? (
                          <td className={NUM_CELL_CLASS}>{offer.minOrderQty ? formatQty(Number(offer.minOrderQty)) : "-"}</td>
                        ) : (
                          cellInput(offer, index, 6, "minOrderQty", "Minimum order")
                        )}
                        {readOnly ? (
                          <td className={cn(TEXT_CELL_CLASS, compared?.isExpired && "text-red-600 dark:text-red-300")}>
                            {formatDay(offer.validUntil)}
                            {compared?.isExpired ? " (expired)" : ""}
                          </td>
                        ) : (
                          <td className="px-1 py-1">
                            <AppDatePicker
                              value={offer.validUntil}
                              min={offer.offerDate || undefined}
                              aria-label="Valid until"
                              {...appGridCell(OFFERS_GRID_ID, index, 7)}
                              onValueChange={(validUntil) => updateOffer(offer.key, { validUntil })}
                              className={cn(CELL_INPUT_CLASS, compared?.isExpired && "border-red-300 text-red-700 dark:border-red-400/40 dark:text-red-300")}
                            />
                          </td>
                        )}
                        <td className="px-1 py-1">
                          <LcFileField
                            file={offer.file}
                            readOnly={readOnly}
                            onChange={(file) => updateOffer(offer.key, { file })}
                            onUploadFile={files.onUploadFile}
                            onDownloadFile={files.onDownloadFile}
                          />
                        </td>
                        {readOnly ? <td className={TEXT_CELL_CLASS} title={offer.remarks}>{offer.remarks || "-"}</td> : cellInput(offer, index, 8, "remarks", "Remarks")}
                        {readOnly ? null : (
                          <td className={PINNED_CELL_CLASS}>
                            <div className="flex items-center justify-center gap-0.5">
                              {actions.onSelect && offer.id && compared?.rank ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-6 rounded-full text-emerald-600 hover:text-emerald-700"
                                  aria-label="Select this offer"
                                  disabled={suspended}
                                  title={suspended ? "The company is suspended on its vendor profile." : "Select this offer (save your changes first)"}
                                  onClick={() => actions.onSelect?.(offer.id)}
                                >
                                  <CheckCircle2 className="size-3" />
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                aria-label="Remove offer"
                                title="Remove offer"
                                onClick={() => onValuesChange((current) => ({ ...current, offers: current.offers.filter((item) => item.key !== offer.key) }))}
                              >
                                <Trash2 className="size-3" />
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </AppGridTable>
            </div>
          )}
          {values.offers.length ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {readOnly
                ? `সবচেয়ে কম দাম: ${pricesText(lowest.fob, lowest.cm) || "-"}`
                : "প্রতিটি কোম্পানি একবারই থাকবে; FOB বা CM প্রতি ডজন (বা দুটোই) দিন। সবুজ Rank 1 সবচেয়ে সস্তা; লাল Delivery মানে চাওয়া তারিখের পরে, লাল Valid Until মানে মেয়াদ শেষ। Suspended ভেন্ডরের অফার বাছাই করা যায় না।"}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Remarks</CardTitle>
        </CardHeader>
        <CardContent className="px-3 pb-2 sm:px-4">
          {readOnly ? (
            <p className="min-h-7 text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-200">{values.remarks || "-"}</p>
          ) : (
            <Textarea value={values.remarks} rows={3} maxLength={1000} onChange={(event) => update("remarks", event.target.value)} className="min-h-16 text-xs" />
          )}
        </CardContent>
      </Card>
    </PaymentEditorShell>
  )
}
