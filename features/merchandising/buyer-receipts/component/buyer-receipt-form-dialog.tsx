"use client"

import { useMemo, type Dispatch, type SetStateAction } from "react"
import { Plus, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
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
  formatDay,
  formatMoney,
  lineBalance,
  lineSettled,
  receiptTotals,
  todayValue,
  type BuyerReceiptFormInfo,
  type BuyerReceiptFormValues,
  type ReceiptLineValues,
} from "../buyer-receipt.types"
import { BankPickerField } from "@/features/merchandising/banks/component/bank-picker-field"
import type { BuyerReceiptOptionLoader } from "./buyer-receipt-filters"

const LINES_GRID_ID = "buyer-receipt-lines"
const NO_ITEMS: BuyerReceiptOptionLoader = async () => ({ items: [], hasNextPage: false })

export function BuyerReceiptFormDialog({
  open,
  mode,
  bankLoader,
  readOnly: lockedByRecord,
  onAddNew,
  onEdit,
  loading,
  submitting,
  values,
  info,
  errors,
  loaders,
  claimLoader,
  configurationCtx,
  onValuesChange,
  onAddInvoices,
  onDelete,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  /** "view": the stored record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** The bank pickers: the organization's active banks. */
  bankLoader: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  readOnly: boolean
  loading: boolean
  submitting: boolean
  values: BuyerReceiptFormValues
  info: BuyerReceiptFormInfo | null
  errors: string[]
  loaders: { buyer: BuyerReceiptOptionLoader; currency: BuyerReceiptOptionLoader }
  /** The buyer's agreed claims in the currency, for a line's Claim. */
  claimLoader: (params: AppComboboxLoadParams, buyerId: string, currencyId: string) => ReturnType<BuyerReceiptOptionLoader>
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<BuyerReceiptFormValues>>
  onAddInvoices: () => void
  onDelete?: () => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const totals = receiptTotals(values)
  const code = values.currency?.label ?? info?.currencyCode ?? ""

  const buyerId = values.buyer?.value ?? ""
  const currencyId = values.currency?.value ?? ""
  const claims = useMemo<BuyerReceiptOptionLoader>(
    () => (buyerId && currencyId ? (params) => claimLoader(params, buyerId, currencyId) : NO_ITEMS),
    [buyerId, claimLoader, currencyId],
  )

  const update = <K extends keyof BuyerReceiptFormValues>(key: K, value: BuyerReceiptFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  const updateLine = (key: string, patch: Partial<ReceiptLineValues>) =>
    onValuesChange((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))

  function partyField(key: "buyer" | "currency", label: string, href: string, loader: BuyerReceiptOptionLoader) {
    const value = values[key]
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required>{label}</FieldLabel>
          <AppListPageLink href={href} label={label.toLowerCase()} className={LINK_CLASS} />
        </div>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={value?.label}>{value?.label || "-"}</p>
        ) : (
          <AppCombobox
            value={value}
            // The lines are this buyer's invoices in this currency: another buyer or currency starts them again.
            onValueChange={(option) =>
              onValuesChange((current) => ({
                ...current,
                [key]: option,
                lines: option?.value === current[key]?.value ? current.lines : [],
              }))
            }
            loadItems={loader}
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

  function textField(key: "reference", label: string, maxLength: number) {
    return (
      <div className={FIELD_CLASS}>
        <FieldLabel>{label}</FieldLabel>
        {readOnly ? (
          <p className={READ_ONLY_FIELD_CLASS} title={values[key]}>{values[key] || "-"}</p>
        ) : (
          <Input value={values[key]} maxLength={maxLength} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  const title = !isEdit ? "New buyer receipt" : readOnly ? `Buyer receipt ${info?.receiptNo ?? ""}` : `Edit buyer receipt ${info?.receiptNo ?? ""}`
  const description = !isEdit
    ? "বায়ারের পাঠানো টাকা লিখুন: বায়ার, কারেন্সি ও তারিখ, তারপর Add invoices দিয়ে তার Issued কমার্শিয়াল ইনভয়েস যোগ করে প্রতিটিতে কত পাওয়া গেল ও কত ছাড় (deduction) হলো লিখুন; ছাড়টি কোনো Agreed ক্লেইমের হলে Claim কলামে সেটি বাছুন। একটি ইনভয়েসে received + deduction তার বাকি (outstanding) ছাড়াতে পারবে না।"
    : readOnly
      ? "এই রিসিট শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "রিসিট বদলানো যাবে; লাইনগুলো পুরো তালিকা হিসেবে আবার সেভ হয়। একটি ইনভয়েসে received + deduction তার বাকি ছাড়াতে পারবে না।"

  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "invoice", width: 150 },
    { id: "shipment", width: 150 },
    { id: "amount", width: 110 },
    { id: "other", width: 110 },
    { id: "balance", width: 110 },
    { id: "received", width: 120 },
    { id: "deduction", width: 110 },
    { id: "claim", width: 150 },
    { id: "left", width: 110 },
    { id: "remarks", width: 180 },
    ...(readOnly ? [] : [{ id: "actions", width: 36, resizable: false }]),
  ]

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
      configuration={configurationCtx ? { ctx: configurationCtx, pageName: "Buyer Receipt", title: "Buyer Receipt", defaultFormat: "RCV-{{GrossSerial}}" } : undefined}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Buyer Receipt</CardTitle>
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
          {isEdit ? <ReadOnlyField label="Receipt No" value={info?.receiptNo ?? ""} /> : null}
          <div className={FIELD_CLASS}>
            <FieldLabel required>Receipt Date</FieldLabel>
            <AppDatePicker
              value={values.receiptDate}
              max={todayValue()}
              required
              readOnly={readOnly}
              onValueChange={(value) => update("receiptDate", value)}
              className={FIELD_INPUT_CLASS}
            />
          </div>
          {partyField("buyer", "Buyer", "/merchandising/masters/buyers", loaders.buyer)}
          {partyField("currency", "Currency", "/app-config/data/currencies", loaders.currency)}
          <BankPickerField label="Bank" value={values.bank} onValueChange={(option) => update("bank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
          {textField("reference", "Reference", 100)}
          <div className={FIELD_CLASS}>
            <FieldLabel>Bank Charges</FieldLabel>
            {readOnly ? (
              <p className={cn(READ_ONLY_FIELD_CLASS, "justify-end tabular-nums")}>{formatMoney(totals.charges)}</p>
            ) : (
              <Input
                value={values.bankCharges}
                inputMode="decimal"
                placeholder="0.00"
                onChange={(event) => update("bankCharges", event.target.value)}
                className={cn(FIELD_INPUT_CLASS, "text-right")}
              />
            )}
          </div>
          <ReadOnlyField label="Net Credited" value={moneyIn(code, totals.net)} />
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Invoices</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.lines.length} {values.lines.length === 1 ? "invoice" : "invoices"}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">
              Received {moneyIn(code, totals.received)}
            </Badge>
            {totals.deduction ? (
              <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
                Deducted {moneyIn(code, totals.deduction)}
              </Badge>
            ) : null}
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              disabled={!values.buyer || !values.currency}
              title={values.buyer && values.currency ? undefined : "Pick the buyer and the currency first"}
              onClick={onAddInvoices}
            >
              <Plus className="size-3" />
              Add invoices
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2 px-3 py-3 sm:px-4">
          {values.lines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly
                ? "No invoices."
                : values.buyer && values.currency
                  ? "Use Add invoices to pick the buyer's issued commercial invoices in this currency."
                  : "Pick the buyer and the currency, then use Add invoices."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="invoice" className="px-2 py-2">Invoice</AppGridTh>
                    <AppGridTh column="shipment" className="px-2 py-2">Shipment / L/C</AppGridTh>
                    <AppGridTh column="amount" className="px-2 py-2 text-right">Invoice Amt</AppGridTh>
                    <AppGridTh column="other" className="px-2 py-2 text-right" title="Settled by the other live receipts">Other Receipts</AppGridTh>
                    <AppGridTh column="balance" className="px-2 py-2 text-right" title="Outstanding = Invoice Amt - Other Receipts">Outstanding</AppGridTh>
                    <AppGridTh column="received" className="px-2 py-2 text-right">Received</AppGridTh>
                    <AppGridTh column="deduction" className="px-2 py-2 text-right" title="Discount or short payment written off">Deduction</AppGridTh>
                    <AppGridTh column="claim" className="px-2 py-2" title="The agreed claim the deduction settles (optional)">Claim</AppGridTh>
                    <AppGridTh column="left" className="px-2 py-2 text-right" title="Outstanding after this receipt">Left</AppGridTh>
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
                    const balance = lineBalance(line)
                    const left = Math.round((balance - lineSettled(line)) * 100) / 100
                    const over = left < 0
                    const shipmentText = [line.shipmentNo, line.lcNo].filter(Boolean).join(" / ")
                    return (
                      <tr key={line.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        <td className={TEXT_CELL_CLASS} title={line.invoiceNo}>
                          <p className="truncate">{line.invoiceNo || "-"}</p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{formatDay(line.invoiceDate)}</p>
                        </td>
                        <td className={TEXT_CELL_CLASS} title={shipmentText}>{shipmentText || "-"}</td>
                        <td className={NUM_CELL_CLASS}>{formatMoney(line.invoiceAmount)}</td>
                        <td className={cn(NUM_CELL_CLASS, "text-slate-500")}>{formatMoney(line.otherSettledAmount)}</td>
                        <td className={NUM_CELL_CLASS}>{formatMoney(balance)}</td>
                        {readOnly ? (
                          <>
                            <td className={NUM_CELL_CLASS}>{formatMoney(Number(line.receivedAmount) || 0)}</td>
                            <td className={NUM_CELL_CLASS}>{formatMoney(Number(line.deductionAmount) || 0)}</td>
                            <td className={TEXT_CELL_CLASS} title={line.claim?.label}>{line.claim?.label || "-"}</td>
                          </>
                        ) : (
                          <>
                            <td className="px-1 py-1">
                              <Input
                                value={line.receivedAmount}
                                inputMode="decimal"
                                aria-label="Received"
                                {...appGridCell(LINES_GRID_ID, index, 0)}
                                onChange={(event) => updateLine(line.key, { receivedAmount: event.target.value })}
                                className={cn(CELL_INPUT_CLASS, "text-right", over && "border-red-300 dark:border-red-400/40")}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <Input
                                value={line.deductionAmount}
                                inputMode="decimal"
                                aria-label="Deduction"
                                {...appGridCell(LINES_GRID_ID, index, 1)}
                                onChange={(event) => updateLine(line.key, { deductionAmount: event.target.value })}
                                className={cn(CELL_INPUT_CLASS, "text-right", over && "border-red-300 dark:border-red-400/40")}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <AppCombobox
                                value={line.claim}
                                onValueChange={(claim) => updateLine(line.key, { claim })}
                                loadItems={claims}
                                initialLimit={20}
                                searchLimit={20}
                                placeholder="None"
                                showClear={Boolean(line.claim)}
                                inputProps={{ "aria-label": "Claim", ...appGridCell(LINES_GRID_ID, index, 2) }}
                                inputClassName={CELL_INPUT_CLASS}
                              />
                            </td>
                          </>
                        )}
                        <td className={cn(NUM_CELL_CLASS, "font-semibold", over && "text-red-600 dark:text-red-300")}>{formatMoney(left)}</td>
                        {readOnly ? (
                          <td className={TEXT_CELL_CLASS} title={line.remarks}>{line.remarks || "-"}</td>
                        ) : (
                          <>
                            <td className="px-1 py-1">
                              <Input
                                value={line.remarks}
                                maxLength={500}
                                aria-label="Remarks"
                                {...appGridCell(LINES_GRID_ID, index, 3)}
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
                                aria-label="Remove invoice"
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
