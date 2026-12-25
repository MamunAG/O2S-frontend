"use client"

import type { Dispatch, SetStateAction } from "react"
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
import { AppSelect } from "@/components/app-select"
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
  formatMoney,
  lineAmountOf,
  lineBalance,
  PAYER_LABELS,
  payerLabel,
  PAYERS,
  rateText,
  receiptTotal,
  todayValue,
  type CommissionLineValues,
  type CommissionPayer,
  type CommissionReceiptFormInfo,
  type CommissionReceiptFormValues,
} from "../commission.types"
import { BankPickerField } from "@/features/merchandising/banks/component/bank-picker-field"
import type { CommissionReceiptFilterLoaders } from "./commission-receipt-filters"

const LINES_GRID_ID = "commission-receipt-lines"

export function CommissionReceiptFormDialog({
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
  configurationCtx,
  onValuesChange,
  onAddLines,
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
  values: CommissionReceiptFormValues
  info: CommissionReceiptFormInfo | null
  errors: string[]
  loaders: CommissionReceiptFilterLoaders
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<CommissionReceiptFormValues>>
  onAddLines: () => void
  onDelete?: () => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const byBuyer = values.payerType === "BUYER"
  const total = receiptTotal(values)
  const code = values.currency?.label ?? info?.currencyCode ?? ""
  const canAdd = Boolean(values.currency && (byBuyer ? values.buyer : values.supplier))

  const update = <K extends keyof CommissionReceiptFormValues>(key: K, value: CommissionReceiptFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  const updateLine = (key: string, patch: Partial<CommissionLineValues>) =>
    onValuesChange((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))

  function readOnlyValue(value: string | undefined) {
    return <p className={READ_ONLY_FIELD_CLASS} title={value}>{value || "-"}</p>
  }

  function partyField(key: "buyer" | "supplier" | "currency", label: string, href: string, loader: CommissionReceiptFilterLoaders["buyer"]) {
    const value = values[key]
    return (
      <div className={FIELD_CLASS}>
        <div className="flex items-center gap-1">
          <FieldLabel required>{label}</FieldLabel>
          <AppListPageLink href={href} label={label.toLowerCase()} className={LINK_CLASS} />
        </div>
        {readOnly ? (
          readOnlyValue(value?.label)
        ) : (
          <AppCombobox
            value={value}
            // The lines are the payer's rows in the currency: another payer or currency starts them again.
            onValueChange={(option) =>
              onValuesChange((current) => (option?.value === current[key]?.value ? current : { ...current, [key]: option, lines: [] }))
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
          readOnlyValue(values[key])
        ) : (
          <Input value={values[key]} maxLength={maxLength} onChange={(event) => update(key, event.target.value)} className={FIELD_INPUT_CLASS} />
        )}
      </div>
    )
  }

  const title = !isEdit ? "New commission receipt" : readOnly ? `Commission receipt ${info?.receiptNo ?? ""}` : `Edit commission receipt ${info?.receiptNo ?? ""}`
  const description = !isEdit
    ? "পাওয়া কমিশন লিখুন: কে দিল (বায়ার নিজে, নাকি কোম্পানি — সাপ্লায়ার হিসেবে রাখা), কারেন্সি ও তারিখ, তারপর Add commission lines দিয়ে স্টেটমেন্টের বাকি থাকা সারিগুলো যোগ করুন। একটি সারিতে পাওয়া টাকা তার বাকি কমিশন ছাড়াতে পারবে না।"
    : readOnly
      ? "এই রিসিট শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "রিসিট বদলানো যাবে; লাইনগুলো পুরো তালিকা হিসেবে আবার সেভ হয়। একটি সারিতে পাওয়া টাকা তার বাকি কমিশন ছাড়াতে পারবে না।"

  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "job", width: 180 },
    { id: "buyer", width: 140 },
    { id: "rate", width: 110 },
    { id: "invoiced", width: 110 },
    { id: "earned", width: 100 },
    { id: "other", width: 100 },
    { id: "due", width: 100 },
    { id: "amount", width: 120 },
    { id: "left", width: 100 },
    { id: "remarks", width: 170 },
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
      configuration={configurationCtx ? { ctx: configurationCtx, pageName: "Commission", title: "Commission", defaultFormat: "CMR-{{GrossSerial}}" } : undefined}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Commission Receipt</CardTitle>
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
          <div className={FIELD_CLASS}>
            <FieldLabel required>Paid By</FieldLabel>
            {readOnly ? (
              readOnlyValue(payerLabel(values.payerType))
            ) : (
              <AppSelect
                value={values.payerType}
                // The rows are the payer's: switching starts the lines again.
                onValueChange={(value) =>
                  onValuesChange((current) => (value === current.payerType ? current : { ...current, payerType: value as CommissionPayer, lines: [] }))
                }
                options={PAYERS.map((payer) => ({ value: payer, label: PAYER_LABELS[payer] }))}
                triggerClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          {byBuyer
            ? partyField("buyer", "Buyer", "/merchandising/masters/buyers", loaders.buyer)
            : partyField("supplier", "Company (Supplier)", "/app-config/data/suppliers", loaders.supplier)}
          {partyField("currency", "Currency", "/app-config/data/currencies", loaders.currency)}
          <BankPickerField label="Bank" value={values.bank} onValueChange={(option) => update("bank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
          {textField("reference", "Reference", 100)}
          <ReadOnlyField label="Total Received" value={moneyIn(code, total)} />
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Commission Lines</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.lines.length} {values.lines.length === 1 ? "row" : "rows"}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">
              Received {moneyIn(code, total)}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              disabled={!canAdd}
              title={canAdd ? undefined : byBuyer ? "Pick the buyer and the currency first" : "Pick the company and the currency first"}
              onClick={onAddLines}
            >
              <Plus className="size-3" />
              Add commission lines
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2 px-3 py-3 sm:px-4">
          {values.lines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly
                ? "No lines."
                : canAdd
                  ? "Use Add commission lines to pick the statement's rows still due from this payer."
                  : byBuyer
                    ? "Pick the buyer and the currency, then use Add commission lines."
                    : "Pick the company and the currency, then use Add commission lines."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="job" className="px-2 py-2">Job / PO / Style</AppGridTh>
                    <AppGridTh column="buyer" className="px-2 py-2">Buyer</AppGridTh>
                    <AppGridTh column="rate" className="px-2 py-2">Rate</AppGridTh>
                    <AppGridTh column="invoiced" className="px-2 py-2 text-right">Invoiced</AppGridTh>
                    <AppGridTh column="earned" className="px-2 py-2 text-right">Earned</AppGridTh>
                    <AppGridTh column="other" className="px-2 py-2 text-right" title="Received on the other live receipts">Other Rcvd</AppGridTh>
                    <AppGridTh column="due" className="px-2 py-2 text-right" title="Due = Earned - Other Rcvd">Due</AppGridTh>
                    <AppGridTh column="amount" className="px-2 py-2 text-right">Amount *</AppGridTh>
                    <AppGridTh column="left" className="px-2 py-2 text-right" title="Due after this receipt">Left</AppGridTh>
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
                    const due = lineBalance(line)
                    const left = Math.round((due - lineAmountOf(line)) * 100) / 100
                    const over = left < 0
                    const jobText = [line.jobNo, line.poNo, line.styleNo].filter(Boolean).join(" / ")
                    return (
                      <tr key={line.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        <td className={TEXT_CELL_CLASS} title={jobText}>{jobText || "-"}</td>
                        <td className={TEXT_CELL_CLASS} title={line.buyerName}>{line.buyerName || "-"}</td>
                        <td className={TEXT_CELL_CLASS}>{rateText(line.commissionType, line.commissionRate, code)}</td>
                        <td className={NUM_CELL_CLASS}>{formatMoney(line.invoicedAmount)}</td>
                        <td className={NUM_CELL_CLASS}>{formatMoney(line.earnedAmount)}</td>
                        <td className={cn(NUM_CELL_CLASS, "text-slate-500")}>{formatMoney(line.otherReceivedAmount)}</td>
                        <td className={NUM_CELL_CLASS}>{formatMoney(due)}</td>
                        {readOnly ? (
                          <td className={NUM_CELL_CLASS}>{formatMoney(lineAmountOf(line))}</td>
                        ) : (
                          <td className="px-1 py-1">
                            <Input
                              value={line.amount}
                              inputMode="decimal"
                              aria-label="Amount"
                              {...appGridCell(LINES_GRID_ID, index, 0)}
                              onChange={(event) => updateLine(line.key, { amount: event.target.value })}
                              className={cn(CELL_INPUT_CLASS, "text-right", over && "border-red-300 dark:border-red-400/40")}
                            />
                          </td>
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
                                {...appGridCell(LINES_GRID_ID, index, 1)}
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
