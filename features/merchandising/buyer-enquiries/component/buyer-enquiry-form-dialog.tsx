"use client"

import { useMemo, type Dispatch, type ReactNode, type SetStateAction } from "react"
import { Ban, FileSignature, Plus, RotateCcw, ThumbsDown, Trash2 } from "lucide-react"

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
  enquiryTotals,
  formatDay,
  formatMoney,
  formatPrice,
  formatQty,
  todayValue,
  type BuyerEnquiryFormInfo,
  type BuyerEnquiryFormValues,
  type BuyerEnquiryLineValues,
} from "../buyer-enquiry.types"
import { EnquiryStatusBadge, OverdueBadge } from "./active-buyer-enquiries-section"
import type { EnquiryOptionLoader } from "./buyer-enquiry-filters"

const LINES_GRID_ID = "buyer-enquiry-lines"
const NO_ITEMS: EnquiryOptionLoader = async () => ({ items: [], hasNextPage: false })

const LINE_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 40 },
  { id: "style", width: 170 },
  { id: "styleRef", width: 140 },
  { id: "description", width: 200 },
  { id: "quantity", width: 90 },
  { id: "targetPrice", width: 100 },
  { id: "deliveryDate", width: 130 },
  { id: "value", width: 110 },
  { id: "quoted", width: 170 },
  { id: "remarks", width: 180 },
]

/** The dialog's pickers; the style list depends on the buyer. */
export type BuyerEnquiryLookups = {
  buyer: EnquiryOptionLoader
  currency: EnquiryOptionLoader
  season: EnquiryOptionLoader
  style: (params: AppComboboxLoadParams, buyerId: string) => ReturnType<EnquiryOptionLoader>
}

/** The steps the editor offers; one left out is not shown. */
export type BuyerEnquiryActions = {
  onQuote?: () => void
  onLost?: () => void
  onCancel?: () => void
  onReopen?: () => void
  onDelete?: () => void
}

export function BuyerEnquiryFormDialog({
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
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  /** "view": the stored record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** A won, lost or cancelled enquiry, or a user without Update: everything is text, no Save. */
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: BuyerEnquiryFormValues
  info: BuyerEnquiryFormInfo | null
  errors: string[]
  lookups: BuyerEnquiryLookups
  actions: BuyerEnquiryActions
  files: LcFileHandlers
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<BuyerEnquiryFormValues>>
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const quoted = (info?.quotationCount ?? 0) > 0
  const buyerId = values.buyer?.value ?? ""
  const { style } = lookups
  // One loader per buyer: the style pickers reload only when it changes.
  const styleLoader = useMemo<EnquiryOptionLoader>(() => (buyerId ? (params) => style(params, buyerId) : NO_ITEMS), [buyerId, style])

  const update = <K extends keyof BuyerEnquiryFormValues>(key: K, value: BuyerEnquiryFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  function updateLine(key: string, patch: Partial<BuyerEnquiryLineValues>) {
    onValuesChange((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))
  }

  // Another buyer's styles do not belong to the lines: the picked styles are cleared (the references stay).
  function setBuyer(buyer: AppComboboxOption | null) {
    onValuesChange((current) =>
      current.buyer?.value === buyer?.value ? { ...current, buyer } : { ...current, buyer, lines: current.lines.map((line) => ({ ...line, style: null })) },
    )
  }

  function addLine() {
    onValuesChange((current) => ({ ...current, lines: [...current.lines, emptyLine(current.lines.at(-1))] }))
  }

  function lookupField(props: {
    label: string
    href: string
    noun: string
    value: AppComboboxOption | null
    onChange: (option: AppComboboxOption | null) => void
    loadItems: EnquiryOptionLoader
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

  function textField(label: string, value: string, onChange: (value: string) => void, maxLength: number) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={value}>{value || "-"}</p>
        ) : (
          <Input value={value} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  const currency = values.currency?.label ?? ""
  const totals = enquiryTotals(values.lines)
  const status = info?.status ?? "OPEN"
  const closed = status === "LOST" || status === "CANCELLED"
  const lineColumns: AppGridColumn[] = readOnly ? LINE_COLUMNS : [...LINE_COLUMNS, { id: "actions", width: 40, resizable: false }]

  const title = !isEdit ? "New buyer enquiry" : readOnly ? `Buyer enquiry ${info?.enquiryNo ?? ""}` : `Edit buyer enquiry ${info?.enquiryNo ?? ""}`
  const description = !isEdit
    ? "বায়ার কোন কোন স্টাইলের দাম চেয়েছে লিখুন: তারিখ, কবের মধ্যে দাম দিতে হবে (Quote By), বায়ার, মুদ্রা, সিজন, আর প্রতি স্টাইলের পরিমাণ ও বায়ারের Target Price। স্টাইল এখনো তৈরি না থাকলে Style Ref-এ বায়ারের রেফারেন্স লিখুন। সেভের পর Make quotation দিয়ে দাম পাঠানোর কোটেশন তৈরি করুন।"
    : readOnly
      ? status === "WON"
        ? "এই এনকোয়ারির একটি কোটেশন বায়ার গ্রহণ করেছে (Won), তাই এটি আর বদলানো যাবে না।"
        : closed
          ? "এনকোয়ারিটি বন্ধ (Lost বা Cancelled), তাই বদলানো যাবে না; দরকার হলে Reopen করুন।"
          : "এই এনকোয়ারি শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : quoted
        ? "এর কোটেশন আছে, তাই বায়ার বদলানো যাবে না, আর কোনো কোটেশনে থাকা স্টাইল লাইন সরানো যাবে না। স্ট্যাটাস (Open / Quoted / Won) কোটেশন থেকে নিজে থেকেই বদলায়।"
        : "এনকোয়ারির তথ্য ও স্টাইল লাইন বদলানো যাবে। স্ট্যাটাস (Open / Quoted / Won) এর কোটেশন থেকে নিজে থেকেই বদলায়; বায়ার দাম না নিলে Mark lost দিন।"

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
        configurationCtx ? { ctx: configurationCtx, pageName: "Buyer Enquiry", title: "Buyer Enquiry", defaultFormat: "ENQ-{{GrossSerial}}" } : undefined
      }
      footerNote={
        <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
          {formatQty(totals.quantity)} pcs{totals.value ? ` · Target ${moneyIn(currency, totals.value)}` : ""}
        </Badge>
      }
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Enquiry</CardTitle>
            {isEdit && info ? <EnquiryStatusBadge status={info.status} /> : null}
            {isEdit && info?.isOverdue ? <OverdueBadge /> : null}
          </div>
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {headerButton("Make quotation", <FileSignature className="size-3" />, actions.onQuote, "good")}
              {headerButton("Mark lost", <ThumbsDown className="size-3" />, actions.onLost)}
              {headerButton("Cancel", <Ban className="size-3" />, actions.onCancel, "bad")}
              {headerButton("Reopen", <RotateCcw className="size-3" />, actions.onReopen)}
              {headerButton("Delete", <Trash2 className="size-3" />, actions.onDelete, "bad")}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="grid max-w-full min-w-0 gap-x-3 gap-y-1.5 px-3 pb-2 sm:grid-cols-2 sm:px-4 xl:grid-cols-4">
          {isEdit ? <ReadOnlyField label="Enquiry No" value={info?.enquiryNo ?? ""} /> : null}
          <div className={FIELD_CLASS}>
            <FieldLabel required>Enquiry Date</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.enquiryDate)}</p>
            ) : (
              <AppDatePicker value={values.enquiryDate} required max={todayValue()} onValueChange={(value) => update("enquiryDate", value)} className={FIELD_INPUT_CLASS} />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel>Quote By</FieldLabel>
            {readOnly ? (
              <p className={READ_ONLY_FIELD_CLASS}>{formatDay(values.quoteByDate)}</p>
            ) : (
              <AppDatePicker value={values.quoteByDate} min={values.enquiryDate || undefined} onValueChange={(value) => update("quoteByDate", value)} className={FIELD_INPUT_CLASS} />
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
            locked: quoted ? "The enquiry has quotations, so the buyer stays." : undefined,
          })}
          {lookupField({
            label: "Currency",
            href: "/app-config/data/currencies",
            noun: "currency",
            value: values.currency,
            onChange: (currency) => update("currency", currency),
            loadItems: lookups.currency,
            placeholder: "Search currency",
            required: true,
          })}
          {lookupField({
            label: "Season",
            href: "/merchandising/masters/seasons",
            noun: "season",
            value: values.season,
            onChange: (season) => update("season", season),
            loadItems: lookups.season,
            placeholder: "Search season",
          })}
          {textField("Buyer Reference", values.buyerReference, (value) => update("buyerReference", value), 100)}
          {textField("Buyer Contact", values.buyerContactName, (value) => update("buyerContactName", value), 150)}
          <div className={cn(FIELD_CLASS, "sm:col-span-2")}>
            <FieldLabel>Buyer&apos;s File</FieldLabel>
            <LcFileField
              file={values.file}
              readOnly={readOnly}
              hint="বায়ারের পাঠানো এনকোয়ারি ফাইল (PDF, Excel, ছবি), সর্বোচ্চ ২০ MB। ঐচ্ছিক।"
              onChange={(file) => update("file", file)}
              onUploadFile={files.onUploadFile}
              onDownloadFile={files.onDownloadFile}
            />
          </div>
          {isEdit && info?.quotationNos ? <ReadOnlyField label="Quotations" value={info.quotationNos} className="sm:col-span-2" /> : null}
          {closed && info ? (
            <>
              <ReadOnlyField label={status === "LOST" ? "Lost On" : "Cancelled On"} value={formatDay(info.closedDate)} />
              <ReadOnlyField label="Reason" value={info.closeReason} className="sm:col-span-2 xl:col-span-3" />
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
          {readOnly ? null : (
            <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} onClick={addLine}>
              <Plus className="size-3" />
              Add line
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1 px-3 py-3 sm:px-4">
          {values.lines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly ? "No style lines." : "Use Add line for each style the buyer asks a price for."}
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
                    <AppGridTh column="styleRef" className="px-2 py-2" title="The buyer's own style reference (while the style is not set up)">Style Ref</AppGridTh>
                    <AppGridTh column="description" className="px-2 py-2">Description</AppGridTh>
                    <AppGridTh column="quantity" className="px-2 py-2 text-right">Qty</AppGridTh>
                    <AppGridTh column="targetPrice" className="px-2 py-2 text-right" title="The buyer's target price per piece">Target Price</AppGridTh>
                    <AppGridTh column="deliveryDate" className="px-2 py-2">Delivery</AppGridTh>
                    <AppGridTh column="value" className="px-2 py-2 text-right" title="Qty x Target Price">Target Value</AppGridTh>
                    <AppGridTh column="quoted" className="px-2 py-2" title="The quotations made for this line">Quoted</AppGridTh>
                    <AppGridTh column="remarks" className="px-2 py-2">Remarks</AppGridTh>
                    {readOnly ? null : (
                      <AppGridTh column="actions" className={PINNED_HEAD_CLASS}>
                        <span className="sr-only">Actions</span>
                      </AppGridTh>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {values.lines.map((line, index) => {
                    const qty = Number(line.quantity) || 0
                    const price = line.targetPrice.trim() ? Number(line.targetPrice) : null
                    const value = price != null && Number.isFinite(price) ? qty * price : null
                    const inQuotation = Boolean(line.quotedNos)
                    return (
                      <tr key={line.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        {readOnly ? (
                          <>
                            <td className={TEXT_CELL_CLASS} title={line.style?.label}>{line.style?.label || "-"}</td>
                            <td className={TEXT_CELL_CLASS} title={line.styleRef}>{line.styleRef || "-"}</td>
                            <td className={TEXT_CELL_CLASS} title={line.description}>{line.description || "-"}</td>
                            <td className={NUM_CELL_CLASS}>{formatQty(qty)}</td>
                            <td className={NUM_CELL_CLASS}>{formatPrice(price)}</td>
                            <td className={TEXT_CELL_CLASS}>{formatDay(line.deliveryDate)}</td>
                          </>
                        ) : (
                          <>
                            <td className="px-1 py-1">
                              <AppCombobox
                                value={line.style}
                                onValueChange={(picked) => updateLine(line.key, { style: picked })}
                                loadItems={styleLoader}
                                initialLimit={20}
                                searchLimit={20}
                                placeholder={buyerId ? "Search style" : "Pick the buyer first"}
                                showClear={Boolean(line.style)}
                                inputProps={{ "aria-label": "Style", ...appGridCell(LINES_GRID_ID, index, 0) }}
                                inputClassName={CELL_INPUT_CLASS}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <Input
                                value={line.styleRef}
                                maxLength={100}
                                aria-label="Style reference"
                                {...appGridCell(LINES_GRID_ID, index, 1)}
                                onChange={(event) => updateLine(line.key, { styleRef: event.target.value })}
                                className={CELL_INPUT_CLASS}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <Input
                                value={line.description}
                                maxLength={500}
                                aria-label="Description"
                                {...appGridCell(LINES_GRID_ID, index, 2)}
                                onChange={(event) => updateLine(line.key, { description: event.target.value })}
                                className={CELL_INPUT_CLASS}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <Input
                                value={line.quantity}
                                inputMode="numeric"
                                aria-label="Quantity"
                                {...appGridCell(LINES_GRID_ID, index, 3)}
                                onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                                className={cn(CELL_INPUT_CLASS, "text-right")}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <Input
                                value={line.targetPrice}
                                inputMode="decimal"
                                aria-label="Target price"
                                {...appGridCell(LINES_GRID_ID, index, 4)}
                                onChange={(event) => updateLine(line.key, { targetPrice: event.target.value })}
                                className={cn(CELL_INPUT_CLASS, "text-right")}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <AppDatePicker
                                value={line.deliveryDate}
                                aria-label="Delivery date"
                                {...appGridCell(LINES_GRID_ID, index, 5)}
                                onValueChange={(deliveryDate) => updateLine(line.key, { deliveryDate })}
                                className={CELL_INPUT_CLASS}
                              />
                            </td>
                          </>
                        )}
                        <td className={NUM_CELL_CLASS}>{value != null ? formatMoney(value) : "-"}</td>
                        <td className={TEXT_CELL_CLASS} title={line.quotedNos}>{line.quotedNos || "-"}</td>
                        {readOnly ? (
                          <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                        ) : (
                          <>
                            <td className="px-1 py-1">
                              <Input
                                value={line.remarks}
                                maxLength={500}
                                aria-label="Remarks"
                                {...appGridCell(LINES_GRID_ID, index, 6)}
                                onChange={(event) => updateLine(line.key, { remarks: event.target.value })}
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
                                disabled={inQuotation}
                                title={inQuotation ? "A quotation answers this line, so it stays." : "Remove line"}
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
          {readOnly ? null : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              প্রতি লাইনে বায়ারের একটি স্টাইল বাছুন, অথবা স্টাইল এখনো তৈরি না থাকলে Style Ref-এ বায়ারের রেফারেন্স লিখুন। একটি স্টাইল বা রেফারেন্স একবারই থাকবে।
            </p>
          )}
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
