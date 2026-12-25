"use client"

import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from "react"
import {
  Check,
  FileSignature,
  ListPlus,
  MessageSquareReply,
  RotateCcw,
  Send,
  ThumbsDown,
  Trash2,
  Undo2,
  Plus,
  Tags,
} from "lucide-react"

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
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import {
  CELL_INPUT_CLASS,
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
  emptyLine,
  formatDay,
  formatMoney,
  formatPrice,
  formatQty,
  known,
  marginFromPrice,
  priceFromMargin,
  quotationTotals,
  todayValue,
  type CostingOption,
  type PriceQuotationFormInfo,
  type PriceQuotationFormValues,
  type PriceQuotationLineValues,
  type PriceQuotationRound,
} from "../price-quotation.types"
import { ExpiredBadge, QuotationStatusBadge } from "./active-price-quotations-section"
import type { QuotationOptionLoader } from "./price-quotation-filters"

const LINES_GRID_ID = "price-quotation-lines"
const ROUNDS_GRID_ID = "price-quotation-rounds"
const NO_ITEMS: QuotationOptionLoader = async () => ({ items: [], hasNextPage: false })

const LINE_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "style", width: 160 },
  { id: "enquiryRef", width: 110 },
  { id: "description", width: 180 },
  { id: "quantity", width: 90 },
  { id: "costing", width: 160 },
  { id: "costPrice", width: 90 },
  { id: "marginPercent", width: 80 },
  { id: "targetPrice", width: 90 },
  { id: "quotedPrice", width: 100 },
  { id: "counterPrice", width: 90 },
  { id: "agreedPrice", width: 90 },
  { id: "value", width: 110 },
  { id: "remarks", width: 170 },
]

const ROUND_COLUMNS: AppGridColumn[] = [
  { id: "round", width: 70 },
  { id: "offer", width: 200 },
  { id: "counter", width: 220 },
  { id: "prices", width: 300 },
  { id: "by", width: 140 },
  { id: "actions", width: 150, resizable: false },
]

/** The dialog's pickers; the enquiry list depends on the buyer, the costing list on a line's style. */
export type PriceQuotationLookups = {
  buyer: QuotationOptionLoader
  currency: QuotationOptionLoader
  paymentTerm: QuotationOptionLoader
  deliveryTerm: QuotationOptionLoader
  enquiry: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<QuotationOptionLoader>
  style: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<QuotationOptionLoader>
  costing: (params: AppComboboxLoadParams, styleId: string) => Promise<{ items: CostingOption[]; hasNextPage: boolean }>
}

/** The steps the editor offers; one left out is not shown. */
export type PriceQuotationActions = {
  onSend?: () => void
  onCounter?: () => void
  onOffer?: () => void
  onAccept?: () => void
  onReject?: () => void
  onCreateJob?: () => void
  onReopen?: () => void
  onDelete?: () => void
  onTakeBackRound?: (round: PriceQuotationRound) => void
  onTakeBackCounter?: (round: PriceQuotationRound) => void
  /** Replaces the lines with the picked enquiry's (a draft). */
  onFillFromEnquiry?: () => void
}

/** A line's costing picker: its own loader per style, so the list reloads only when the style changes. */
function CostingCell({
  styleId,
  value,
  gridRow,
  loadCostings,
  onPick,
}: {
  styleId: string
  value: CostingOption | null
  gridRow: number
  loadCostings: PriceQuotationLookups["costing"]
  onPick: (option: CostingOption | null) => void
}) {
  const loader = useMemo(
    () => (styleId ? (params: AppComboboxLoadParams) => loadCostings(params, styleId) : NO_ITEMS),
    [loadCostings, styleId],
  )
  return (
    <AppCombobox
      value={value}
      onValueChange={(option) => onPick(option as CostingOption | null)}
      loadItems={loader}
      initialLimit={20}
      searchLimit={20}
      placeholder={styleId ? "Pick costing" : "Pick the style first"}
      showClear={Boolean(value)}
      inputProps={{ "aria-label": "Costing", ...appGridCell(LINES_GRID_ID, gridRow, 3) }}
      inputClassName={CELL_INPUT_CLASS}
    />
  )
}

/** "STY-1 4.50 / 4.20" per line of a round: the offer, then the buyer's counter. */
function roundPrices(round: PriceQuotationRound) {
  return round.lines
    .map((line) => `${line.styleNo || "-"} ${formatPrice(line.offerPrice ?? null)}${line.counterPrice != null ? ` / ${formatPrice(line.counterPrice)}` : ""}`)
    .join(", ")
}

export function PriceQuotationFormDialog({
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
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  /** "view": the stored record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** A decided quotation, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: PriceQuotationFormValues
  info: PriceQuotationFormInfo | null
  errors: string[]
  lookups: PriceQuotationLookups
  actions: PriceQuotationActions
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<PriceQuotationFormValues>>
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const status = isEdit ? (info?.status ?? "DRAFT") : "DRAFT"
  // Once sent, the buyer, currency, enquiry and lines stay; the lines' prices change through rounds.
  const sent = status !== "DRAFT"
  const linesReadOnly = readOnly || sent
  const buyerId = values.buyer?.value ?? ""
  const { style, enquiry } = lookups
  const styleLoader = useMemo<QuotationOptionLoader>(() => (buyerId ? (params) => style(params, buyerId) : NO_ITEMS), [buyerId, style])
  const enquiryLoader = useMemo<QuotationOptionLoader>(() => (buyerId ? (params) => enquiry(params, buyerId) : NO_ITEMS), [buyerId, enquiry])

  const update = <K extends keyof PriceQuotationFormValues>(key: K, value: PriceQuotationFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  function updateLine(key: string, patch: (line: PriceQuotationLineValues) => Partial<PriceQuotationLineValues>) {
    onValuesChange((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch(line) } : line)) }))
  }

  // The quoted price follows cost x (1 + margin %); a typed price works the margin out instead.
  const withPrice = (line: PriceQuotationLineValues, costPrice: string, marginPercent: string): Partial<PriceQuotationLineValues> => {
    const price = priceFromMargin(costPrice, marginPercent)
    return { costPrice, marginPercent, ...(price != null ? { quotedPrice: String(price) } : { quotedPrice: line.quotedPrice }) }
  }

  // Another buyer's styles and enquiry do not belong to the quotation: they are cleared.
  function setBuyer(buyer: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.buyer?.value === buyer?.value
        ? { ...current, buyer }
        : { ...current, buyer, enquiry: null, lines: current.lines.map((line) => ({ ...line, style: null, costing: null, buyerEnquiryDetailId: "", enquiryStyleRef: "" })) },
    )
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
    locked?: string
  }) {
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required={props.required}>{props.label}</FieldLabel>
          <AppListPageLink href={props.href} label={props.noun} className={LINK_CLASS} />
        </div>
        {readOnly || props.locked ? (
          <p className={READ_ONLY_FIELD_CLASS} title={props.locked ?? props.value?.label}>{props.value?.label || "-"}</p>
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

  function headerButton(label: string, icon: ReactNode, onClick: (() => void) | undefined, tone?: "good" | "bad" | "main") {
    if (!onClick) return null
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(
          APP_FORM_SECTION_BUTTON_CLASS,
          tone === "main" && "border-sky-200 text-sky-700 dark:border-sky-400/30 dark:text-sky-200",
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

  function numberCell(line: PriceQuotationLineValues, value: string, label: string, column: number, onChange: (value: string) => void) {
    return (
      <td className="px-1 py-1">
        <Input
          value={value}
          inputMode="decimal"
          aria-label={label}
          {...appGridCell(LINES_GRID_ID, values.lines.indexOf(line), column)}
          onChange={(event) => onChange(event.target.value)}
          className={cn(CELL_INPUT_CLASS, "text-right")}
        />
      </td>
    )
  }

  const currency = values.currency?.label ?? ""
  const totals = quotationTotals(values.lines)
  const decided = status === "ACCEPTED" || status === "REJECTED"
  const rounds = info?.rounds ?? []
  const latestRound = rounds[0]
  const lineColumns: AppGridColumn[] = linesReadOnly ? LINE_COLUMNS : [...LINE_COLUMNS, { id: "actions", width: 40, resizable: false }]

  const title = !isEdit ? "New price quotation" : readOnly ? `Price quotation ${info?.quotationNo ?? ""}` : `Edit price quotation ${info?.quotationNo ?? ""}`
  const description = !isEdit
    ? "বায়ারকে দাম দিন: বায়ার, মুদ্রা, (থাকলে) এনকোয়ারি, আর প্রতি স্টাইলে পরিমাণ, কস্টিং (Cost), Margin % ও Quoted Price। Cost ও Margin দিলে দাম নিজে থেকেই হিসাব হয়। সেভের পর Send দিয়ে বায়ারকে পাঠান (Round 1)।"
    : readOnly
      ? status === "ACCEPTED"
        ? "বায়ার এই কোটেশন গ্রহণ করেছে; Agreed দাম ঠিক হয়েছে। Create job দিয়ে এর থেকে Job তৈরি করুন; বদলাতে হলে Reopen করুন।"
        : status === "REJECTED"
          ? "বায়ার এই কোটেশন নেয়নি (Rejected), তাই বদলানো যাবে না; দরকার হলে Reopen করুন।"
          : "এই কোটেশন শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : sent
        ? "কোটেশন বায়ারের কাছে পাঠানো হয়েছে: এখন শুধু উপরের তথ্য (মেয়াদ, শর্ত, রেফারেন্স, মন্তব্য) বদলানো যায়। দাম বদলাতে New offer, বায়ারের পাল্টা দাম লিখতে Record counter, আর সিদ্ধান্ত হলে Accept বা Reject দিন।"
        : "খসড়া (Draft): সব তথ্য ও স্টাইল লাইন বদলানো যাবে। প্রতি লাইনে দাম দিয়ে Send দিন।"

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
        configurationCtx ? { ctx: configurationCtx, pageName: "Price Quotation", title: "Price Quotation", defaultFormat: "QT-{{GrossSerial}}" } : undefined
      }
      footerNote={
        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
          {formatQty(totals.quantity)} pcs · Quoted {moneyIn(currency, totals.value)}
          {totals.agreed != null ? ` · Agreed ${moneyIn(currency, totals.agreed)}` : ""}
        </Badge>
      }
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Quotation</CardTitle>
            {isEdit && info ? <QuotationStatusBadge status={info.status} /> : null}
            {isEdit && info?.isExpired ? <ExpiredBadge /> : null}
            {isEdit && info?.roundCount ? (
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                Round {info.roundCount}
              </Badge>
            ) : null}
          </div>
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {headerButton("Send", <Send className="size-3" />, actions.onSend, "main")}
              {headerButton(status === "COUNTERED" ? "Correct counter" : "Record counter", <MessageSquareReply className="size-3" />, actions.onCounter)}
              {headerButton("New offer", <Tags className="size-3" />, actions.onOffer, "main")}
              {headerButton("Accept", <Check className="size-3" />, actions.onAccept, "good")}
              {headerButton("Reject", <ThumbsDown className="size-3" />, actions.onReject, "bad")}
              {headerButton("Create job", <FileSignature className="size-3" />, actions.onCreateJob, "good")}
              {headerButton("Reopen", <RotateCcw className="size-3" />, actions.onReopen)}
              {headerButton("Delete", <Trash2 className="size-3" />, actions.onDelete, "bad")}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          {isEdit ? <ReadOnlyField label="Quotation No" value={info?.quotationNo ?? ""} /> : null}
          <div className={FIELD_CLASS}>
            <FieldLabel required>Quotation Date</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.quotationDate)}</p>
            ) : (
              <AppDatePicker value={values.quotationDate} required max={todayValue()} onValueChange={(value) => update("quotationDate", value)} className={FIELD_INPUT_CLASS} />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel>Valid Until</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.validUntil)}</p>
            ) : (
              <AppDatePicker value={values.validUntil} min={values.quotationDate || undefined} onValueChange={(value) => update("validUntil", value)} className={FIELD_INPUT_CLASS} />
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
            locked: sent ? "The quotation has been sent, so the buyer stays." : undefined,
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
            locked: sent ? "The quotation has been sent, so the currency stays." : undefined,
          })}
          {lookupField({
            label: "Buyer Enquiry",
            href: "/merchandising/production/orders/enquiries",
            noun: "buyer enquiry",
            value: values.enquiry,
            onChange: (picked) => update("enquiry", picked),
            loadItems: enquiryLoader,
            placeholder: buyerId ? "Search enquiry" : "Pick the buyer first",
            locked: sent ? "The quotation has been sent, so its enquiry stays." : undefined,
          })}
          {lookupField({
            label: "Payment Term",
            href: "/merchandising/masters/payment-terms",
            noun: "payment term",
            value: values.paymentTerm,
            onChange: (picked) => update("paymentTerm", picked),
            loadItems: lookups.paymentTerm,
            placeholder: "Search payment term",
          })}
          {lookupField({
            label: "Delivery Term",
            href: "/merchandising/masters/delivery-terms",
            noun: "delivery term",
            value: values.deliveryTerm,
            onChange: (picked) => update("deliveryTerm", picked),
            loadItems: lookups.deliveryTerm,
            placeholder: "Search Incoterm",
          })}
          <div className={FIELD_CLASS}>
            <FieldLabel>Buyer Reference</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS} title={values.buyerReference}>{values.buyerReference || "-"}</p>
            ) : (
              <Input value={values.buyerReference} maxLength={100} onChange={(event) => update("buyerReference", event.target.value)} className={FIELD_INPUT_CLASS} />
            )}
          </div>
          {isEdit && info?.jobNos ? <ReadOnlyField label="Jobs" value={info.jobNos} /> : null}
          {decided && info ? (
            <>
              <ReadOnlyField label={status === "ACCEPTED" ? "Accepted On" : "Rejected On"} value={formatDay(info.decisionDate)} />
              <ReadOnlyField label={status === "ACCEPTED" ? "Note" : "Reason"} value={info.decisionNote} className="sm:col-span-2" />
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Style Lines</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.lines.length} {values.lines.length === 1 ? "line" : "lines"}
            </Badge>
          </div>
          {linesReadOnly ? null : (
            <div className="flex flex-wrap items-center gap-1.5">
              {values.enquiry && actions.onFillFromEnquiry
                ? headerButton("Lines from enquiry", <ListPlus className="size-3" />, actions.onFillFromEnquiry)
                : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={APP_FORM_SECTION_BUTTON_CLASS}
                onClick={() => onValuesChange((current) => ({ ...current, lines: [...current.lines, emptyLine()] }))}
              >
                <Plus className="size-3" />
                Add line
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.lines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {linesReadOnly ? "No style lines." : "Use Add line for each style you quote, or Lines from enquiry."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="style" className="px-2 py-2">
                      <span className="inline-flex items-center gap-1">
                        Style
                        <AppListPageLink href="/merchandising/masters/styles" label="style" className={LINK_CLASS} />
                      </span>
                    </AppGridTh>
                    <AppGridTh column="enquiryRef" className="px-2 py-2" title="The buyer's style reference on the enquiry">Enquiry Ref</AppGridTh>
                    <AppGridTh column="description" className="px-2 py-2">Description</AppGridTh>
                    <AppGridTh column="quantity" className="px-2 py-2 text-right">Qty</AppGridTh>
                    <AppGridTh column="costing" className="px-2 py-2">
                      <span className="inline-flex items-center gap-1">
                        Costing
                        <AppListPageLink href="/merchandising/production/costing-budget/gmt-costing" label="GMT costing" className={LINK_CLASS} />
                      </span>
                    </AppGridTh>
                    <AppGridTh column="costPrice" className="px-2 py-2 text-right" title="Cost per piece (the costing's FOB)">Cost</AppGridTh>
                    <AppGridTh column="marginPercent" className="px-2 py-2 text-right">Margin %</AppGridTh>
                    <AppGridTh column="targetPrice" className="px-2 py-2 text-right" title="The buyer's target price">Target</AppGridTh>
                    <AppGridTh column="quotedPrice" className="px-2 py-2 text-right" title="The price on offer">Quoted</AppGridTh>
                    <AppGridTh column="counterPrice" className="px-2 py-2 text-right" title="The buyer's latest counter">Counter</AppGridTh>
                    <AppGridTh column="agreedPrice" className="px-2 py-2 text-right">Agreed</AppGridTh>
                    <AppGridTh column="value" className="px-2 py-2 text-right" title="Qty x Quoted">Value</AppGridTh>
                    <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                    {linesReadOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.lines.map((line, index) => {
                    const qty = known(line.quantity) ?? 0
                    const quoted = known(line.quotedPrice)
                    return (
                      <tr key={line.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        {linesReadOnly ? (
                          <>
                            <td className={TEXT_CELL_CLASS} title={line.style?.label}>{line.style?.label || "-"}</td>
                            <td className={TEXT_CELL_CLASS} title={line.enquiryStyleRef}>{line.enquiryStyleRef || "-"}</td>
                            <td className={TEXT_CELL_CLASS} title={line.description}>{line.description || "-"}</td>
                            <td className={NUM_CELL_CLASS}>{formatQty(qty)}</td>
                            <td className={TEXT_CELL_CLASS} title={line.costing?.label}>{line.costing?.label || "-"}</td>
                            <td className={NUM_CELL_CLASS}>{formatPrice(known(line.costPrice))}</td>
                            <td className={NUM_CELL_CLASS}>{line.marginPercent || "-"}</td>
                            <td className={NUM_CELL_CLASS}>{formatPrice(known(line.targetPrice))}</td>
                            <td className={cn(NUM_CELL_CLASS, "font-medium")}>{formatPrice(quoted)}</td>
                          </>
                        ) : (
                          <>
                            <td className="px-1 py-1">
                              <AppCombobox
                                value={line.style}
                                onValueChange={(picked) =>
                                  updateLine(line.key, (current) => (current.style?.value === picked?.value ? { style: picked } : { style: picked, costing: null }))
                                }
                                loadItems={styleLoader}
                                initialLimit={20}
                                searchLimit={20}
                                placeholder={buyerId ? "Search style" : "Pick the buyer first"}
                                showClear={Boolean(line.style)}
                                inputProps={{ "aria-label": "Style", ...appGridCell(LINES_GRID_ID, index, 0) }}
                                inputClassName={CELL_INPUT_CLASS}
                              />
                            </td>
                            <td className={TEXT_CELL_CLASS} title={line.enquiryStyleRef}>{line.enquiryStyleRef || "-"}</td>
                            <td className="px-1 py-1">
                              <Input
                                value={line.description}
                                maxLength={500}
                                aria-label="Description"
                                {...appGridCell(LINES_GRID_ID, index, 1)}
                                onChange={(event) => updateLine(line.key, () => ({ description: event.target.value }))}
                                className={CELL_INPUT_CLASS}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <Input
                                value={line.quantity}
                                inputMode="numeric"
                                aria-label="Quantity"
                                {...appGridCell(LINES_GRID_ID, index, 2)}
                                onChange={(event) => updateLine(line.key, () => ({ quantity: event.target.value }))}
                                className={cn(CELL_INPUT_CLASS, "text-right")}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <CostingCell
                                styleId={line.style?.value ?? ""}
                                value={line.costing}
                                gridRow={index}
                                loadCostings={lookups.costing}
                                onPick={(picked) =>
                                  updateLine(line.key, (current) =>
                                    picked
                                      ? { costing: picked, ...withPrice(current, picked.costPrice != null ? String(picked.costPrice) : current.costPrice, current.marginPercent) }
                                      : { costing: null },
                                  )
                                }
                              />
                            </td>
                            {numberCell(line, line.costPrice, "Cost", 4, (costPrice) => updateLine(line.key, (current) => withPrice(current, costPrice, current.marginPercent)))}
                            {numberCell(line, line.marginPercent, "Margin percent", 5, (marginPercent) =>
                              updateLine(line.key, (current) => withPrice(current, current.costPrice, marginPercent)),
                            )}
                            {numberCell(line, line.targetPrice, "Target price", 6, (targetPrice) => updateLine(line.key, () => ({ targetPrice })))}
                            {numberCell(line, line.quotedPrice, "Quoted price", 7, (quotedPrice) =>
                              updateLine(line.key, (current) => {
                                const margin = marginFromPrice(current.costPrice, quotedPrice)
                                return { quotedPrice, ...(margin != null ? { marginPercent: String(margin) } : {}) }
                              }),
                            )}
                          </>
                        )}
                        <td className={cn(NUM_CELL_CLASS, "text-amber-700 dark:text-amber-300")}>{formatPrice(line.lastCounterPrice)}</td>
                        <td className={cn(NUM_CELL_CLASS, "font-medium text-emerald-700 dark:text-emerald-300")}>{formatPrice(line.agreedPrice)}</td>
                        <td className={NUM_CELL_CLASS}>{quoted != null ? formatMoney(qty * quoted) : "-"}</td>
                        {linesReadOnly ? (
                          <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                        ) : (
                          <>
                            <td className="px-1 py-1">
                              <Input
                                value={line.remarks}
                                maxLength={500}
                                aria-label="Remarks"
                                {...appGridCell(LINES_GRID_ID, index, 8)}
                                onChange={(event) => updateLine(line.key, () => ({ remarks: event.target.value }))}
                                className={CELL_INPUT_CLASS}
                              />
                            </td>
                            <td className={PINNED_CELL_CLASS}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="size-6 rounded-full text-slate-500 hover:text-red-600"
                                aria-label="Remove line"
                                title="Remove line"
                                onClick={() => onValuesChange((current) => ({ ...current, lines: current.lines.filter((item) => item.key !== line.key) }))}
                              >
                                <Trash2 className="size-3" />
                              </Button>
                            </td>
                          </>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </AppGridTable>
            </div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {linesReadOnly
              ? "Counter = বায়ারের সর্বশেষ পাল্টা দাম, Agreed = গ্রহণের সময় ঠিক হওয়া দাম।"
              : "কস্টিং বাছলে তার FOB প্রতি পিস Cost হয়। Cost ও Margin % দিলে Quoted = Cost x (1 + Margin %); Quoted লিখলে Margin % হিসাব হয়। এনকোয়ারির যে লাইনে শুধু বায়ারের রেফারেন্স আছে, তার স্টাইল আগে Style পেজে তৈরি করে এখানে বাছুন।"}
          </p>
        </CardContent>
      </Card>

      {isEdit && rounds.length ? (
        <Card className={APP_FORM_SECTION_CARD_CLASS}>
          <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-sm">Negotiation Rounds</CardTitle>
              <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                {rounds.length} {rounds.length === 1 ? "round" : "rounds"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-1 px-3 py-3 sm:px-4">
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={ROUNDS_GRID_ID} columns={ROUND_COLUMNS} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="round" className="px-2 py-2">Round</AppGridTh>
                    <AppGridTh column="offer" className="px-2 py-2">Our Offer</AppGridTh>
                    <AppGridTh column="counter" className="px-2 py-2">Buyer&apos;s Counter</AppGridTh>
                    <AppGridTh column="prices" className="px-2 py-2" title="Per style: our offer / the buyer's counter">Prices (Offer / Counter)</AppGridTh>
                    <AppGridTh column="by" className="px-2 py-2">Recorded By</AppGridTh>
                    <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                      <span className="sr-only">Actions</span>
                    </AppGridTh>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {rounds.map((round) => {
                    const latest = round === latestRound
                    return (
                      <tr key={round.id ?? round.roundNo} className="bg-white align-top dark:bg-transparent">
                        <td className={cn(TD_CLASS, "font-medium")}>#{round.roundNo}</td>
                        <td className={TD_CLASS}>
                          <p>{formatDay(round.offerDate)}</p>
                          {round.offerNote ? <p className="text-[11px] wrap-break-word text-slate-500 dark:text-slate-400">{round.offerNote}</p> : null}
                        </td>
                        <td className={TD_CLASS}>
                          {round.counterDate ? (
                            <>
                              <p>
                                {formatDay(round.counterDate)}
                                {round.counterReference ? ` · ${round.counterReference}` : ""}
                              </p>
                              {round.counterNote ? <p className="text-[11px] wrap-break-word text-slate-500 dark:text-slate-400">{round.counterNote}</p> : null}
                            </>
                          ) : (
                            <span className="text-slate-400">{latest && !decided ? "Waiting for the buyer" : "-"}</span>
                          )}
                        </td>
                        <td className={cn(TD_CLASS, "wrap-break-word")}>{roundPrices(round) || "-"}</td>
                        <td className={TD_CLASS}>
                          <p className="truncate">{round.createdByName || "-"}</p>
                        </td>
                        <td className={cn(PINNED_CELL_CLASS, "px-1")}>
                          {latest && round.counterDate && actions.onTakeBackCounter ? (
                            <Button type="button" variant="ghost" size="sm" className="h-6 rounded-lg px-1.5 text-[11px]" onClick={() => actions.onTakeBackCounter?.(round)}>
                              <Undo2 className="size-3" />
                              Take back counter
                            </Button>
                          ) : latest && !round.counterDate && actions.onTakeBackRound ? (
                            <Button type="button" variant="ghost" size="sm" className="h-6 rounded-lg px-1.5 text-[11px]" onClick={() => actions.onTakeBackRound?.(round)}>
                              <Undo2 className="size-3" />
                              Take back offer
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </AppGridTable>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              সবচেয়ে নতুন রাউন্ড উপরে। শুধু শেষ রাউন্ড ফেরত নেওয়া যায়: বায়ার পাল্টা দাম দিলে আগে Counter, তারপর Offer। Round 1 ফেরত নিলে কোটেশন আবার Draft হয়।
            </p>
          </CardContent>
        </Card>
      ) : null}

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
