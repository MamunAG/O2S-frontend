"use client"

import type { Dispatch, SetStateAction } from "react"
import { Plus, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxOption, type AppComboboxLoadParams, type AppComboboxLoadResult } from "@/components/app-combobox"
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
  formatDay,
  formatMoney,
  lineAmountOf,
  lineBalance,
  methodLabel,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  paymentTotal,
  todayValue,
  type PaymentLineValues,
  type PaymentMethod,
  type SupplierPaymentFormInfo,
  type SupplierPaymentFormValues,
} from "../supplier-payment.types"
import { BankPickerField } from "@/features/merchandising/banks/component/bank-picker-field"
import type { SupplierPaymentOptionLoader } from "./supplier-payment-filters"

const LINES_GRID_ID = "supplier-payment-lines"

/** A back-to-back L/C option carries its currency (loadPaymentBtbOptions). */
export type BtbComboboxOption = AppComboboxOption & { currencyId?: string; currencyCode?: string }

export function SupplierPaymentFormDialog({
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
  onAddPis,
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
  values: SupplierPaymentFormValues
  info: SupplierPaymentFormInfo | null
  errors: string[]
  loaders: { supplier: SupplierPaymentOptionLoader; currency: SupplierPaymentOptionLoader; btb: SupplierPaymentOptionLoader }
  configurationCtx?: ApiContext
  onValuesChange: Dispatch<SetStateAction<SupplierPaymentFormValues>>
  onAddPis: () => void
  onDelete?: () => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}) {
  const isEdit = mode !== "create"
  // R32: view mode shows the record as when it is locked; Edit opens it, unless it is locked (then its reason shows).
  const viewing = mode === "view"
  const readOnly = lockedByRecord || viewing
  const atMaturity = values.paymentMethod === "BTB_LC_MATURITY"
  const total = paymentTotal(values)
  const code = values.currency?.label ?? info?.currencyCode ?? ""
  const canAdd = Boolean(values.supplier && values.currency && (!atMaturity || values.backToBackLc))

  const update = <K extends keyof SupplierPaymentFormValues>(key: K, value: SupplierPaymentFormValues[K]) =>
    onValuesChange((current) => ({ ...current, [key]: value }))

  const updateLine = (key: string, patch: Partial<PaymentLineValues>) =>
    onValuesChange((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))

  function readOnlyValue(value: string | undefined) {
    return <p className={READ_ONLY_FIELD_CLASS} title={value}>{value || "-"}</p>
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

  const title = !isEdit ? "New supplier payment" : readOnly ? `Supplier payment ${info?.paymentNo ?? ""}` : `Edit supplier payment ${info?.paymentNo ?? ""}`
  const description = !isEdit
    ? "সাপ্লায়ারকে দেওয়া টাকা লিখুন: সাপ্লায়ার, কারেন্সি, তারিখ ও পদ্ধতি, তারপর Add PIs দিয়ে তার প্রোফর্মা ইনভয়েস যোগ করে প্রতিটিতে কত দেওয়া হলো লিখুন। BTB L/C maturity হলে আগে সেই ব্যাক-টু-ব্যাক L/C বেছে নিন; তখন শুধু ওই L/C-র PI নেওয়া যাবে।"
    : readOnly
      ? "এই পেমেন্ট শুধু দেখা যাবে; এখানে কিছু পরিবর্তন করা যাবে না।"
      : "পেমেন্ট বদলানো যাবে; লাইনগুলো পুরো তালিকা হিসেবে আবার সেভ হয়। একটি PI-তে দেওয়া টাকা তার payable ছাড়াতে পারবে না।"

  const lineColumns: AppGridColumn[] = [
    { id: "sl", width: 40 },
    { id: "pi", width: 160 },
    { id: "wo", width: 150 },
    { id: "btb", width: 130 },
    { id: "piAmount", width: 110 },
    { id: "other", width: 110 },
    { id: "payable", width: 110 },
    { id: "amount", width: 120 },
    { id: "left", width: 100 },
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
      configuration={configurationCtx ? { ctx: configurationCtx, pageName: "Supplier Payment", title: "Supplier Payment", defaultFormat: "PAY-{{GrossSerial}}" } : undefined}
      onOpenChange={onOpenChange}
      onSubmit={onSubmit}
      view={viewing && onEdit ? { onAddNew, onEdit, editBlockedReason: lockedByRecord ? description : "" } : undefined}
    >
      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
          <CardTitle className="text-sm">Supplier Payment</CardTitle>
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
          {isEdit ? <ReadOnlyField label="Payment No" value={info?.paymentNo ?? ""} /> : null}
          <div className={FIELD_CLASS}>
            <FieldLabel required>Payment Date</FieldLabel>
            <AppDatePicker
              value={values.paymentDate}
              max={todayValue()}
              required
              readOnly={readOnly}
              onValueChange={(value) => update("paymentDate", value)}
              className={FIELD_INPUT_CLASS}
            />
          </div>
          <div className={FIELD_CLASS}>
            <div className="flex items-center gap-1">
              <FieldLabel required>Supplier</FieldLabel>
              <AppListPageLink href="/app-config/data/suppliers" label="supplier" className={LINK_CLASS} />
            </div>
            {readOnly ? (
              readOnlyValue(values.supplier?.label)
            ) : (
              <AppCombobox
                value={values.supplier}
                // The lines and the L/C are this supplier's: another supplier starts them again.
                onValueChange={(option) =>
                  onValuesChange((current) =>
                    option?.value === current.supplier?.value ? current : { ...current, supplier: option, backToBackLc: null, lines: [] },
                  )
                }
                loadItems={loaders.supplier}
                initialLimit={20}
                searchLimit={20}
                placeholder="Pick supplier"
                showClear={Boolean(values.supplier)}
                inputClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <div className={FIELD_CLASS}>
            <FieldLabel required>Method</FieldLabel>
            {readOnly ? (
              readOnlyValue(methodLabel(values.paymentMethod))
            ) : (
              <AppSelect
                value={values.paymentMethod}
                // A maturity payment takes only its L/C's PIs: switching in or out of it starts the lines again.
                onValueChange={(value) =>
                  onValuesChange((current) => {
                    const method = value as PaymentMethod
                    const crossing = (method === "BTB_LC_MATURITY") !== (current.paymentMethod === "BTB_LC_MATURITY")
                    return { ...current, paymentMethod: method, backToBackLc: method === "BTB_LC_MATURITY" ? current.backToBackLc : null, lines: crossing ? [] : current.lines }
                  })
                }
                options={PAYMENT_METHODS.map((method) => ({ value: method, label: PAYMENT_METHOD_LABELS[method] }))}
                triggerClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          {atMaturity ? (
            <div className={FIELD_CLASS}>
              <div className="flex items-center gap-1">
                <FieldLabel required>Back to Back L/C</FieldLabel>
                <AppListPageLink href="/commercial/lc/back-to-back-lcs" label="back to back L/C" className={LINK_CLASS} />
              </div>
              {readOnly ? (
                readOnlyValue(values.backToBackLc?.label)
              ) : (
                <AppCombobox<BtbComboboxOption>
                  value={values.backToBackLc}
                  // The L/C fixes the currency and the PIs.
                  onValueChange={(option) =>
                    onValuesChange((current) =>
                      option?.value === current.backToBackLc?.value
                        ? current
                        : {
                            ...current,
                            backToBackLc: option,
                            currency: option?.currencyId ? { value: option.currencyId, label: option.currencyCode || option.currencyId } : current.currency,
                            lines: [],
                          },
                    )
                  }
                  loadItems={loaders.btb}
                  initialLimit={20}
                  searchLimit={20}
                  disabled={!values.supplier}
                  placeholder={values.supplier ? "Pick the L/C paid at maturity" : "Pick the supplier first"}
                  showClear={Boolean(values.backToBackLc)}
                  inputClassName={FIELD_INPUT_CLASS}
                />
              )}
            </div>
          ) : null}
          <div className={FIELD_CLASS}>
            <div className="flex items-center gap-1">
              <FieldLabel required>Currency</FieldLabel>
              <AppListPageLink href="/app-config/data/currencies" label="currency" className={LINK_CLASS} />
            </div>
            {readOnly || (atMaturity && values.backToBackLc) ? (
              readOnlyValue(values.currency?.label)
            ) : (
              <AppCombobox
                value={values.currency}
                onValueChange={(option) =>
                  onValuesChange((current) => (option?.value === current.currency?.value ? current : { ...current, currency: option, lines: [] }))
                }
                loadItems={loaders.currency}
                initialLimit={20}
                searchLimit={20}
                placeholder="Pick currency"
                showClear={Boolean(values.currency)}
                inputClassName={FIELD_INPUT_CLASS}
              />
            )}
          </div>
          <BankPickerField label="Bank" value={values.bank} onValueChange={(option) => update("bank", option)} loadItems={bankLoader} readOnly={readOnly} readOnlyClassName={READ_ONLY_FIELD_CLASS} />
          {textField("reference", "Reference", 100)}
          <ReadOnlyField label="Total Paid" value={moneyIn(code, total)} />
        </CardContent>
      </Card>

      <Card className={APP_FORM_SECTION_CARD_CLASS}>
        <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-sm">Proforma Invoices</CardTitle>
            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">
              {values.lines.length} {values.lines.length === 1 ? "PI" : "PIs"}
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">
              Paid {moneyIn(code, total)}
            </Badge>
          </div>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={APP_FORM_SECTION_BUTTON_CLASS}
              disabled={!canAdd}
              title={canAdd ? undefined : atMaturity ? "Pick the supplier and the back-to-back L/C first" : "Pick the supplier and the currency first"}
              onClick={onAddPis}
            >
              <Plus className="size-3" />
              Add PIs
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2 px-3 py-3 sm:px-4">
          {values.lines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {readOnly
                ? "No proforma invoices."
                : canAdd
                  ? atMaturity
                    ? "Use Add PIs to pick the PIs of this back-to-back L/C."
                    : "Use Add PIs to pick the supplier's proforma invoices in this currency."
                  : atMaturity
                    ? "Pick the supplier and the back-to-back L/C, then use Add PIs."
                    : "Pick the supplier and the currency, then use Add PIs."}
            </div>
          ) : (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
              <AppGridTable gridId={LINES_GRID_ID} columns={lineColumns} className="text-left text-xs">
                <thead className={HEAD_CLASS}>
                  <tr>
                    <AppGridTh column="sl" className="px-2 py-2 text-center">SL</AppGridTh>
                    <AppGridTh column="pi" className="px-2 py-2">Supplier PI</AppGridTh>
                    <AppGridTh column="wo" className="px-2 py-2">Work Orders</AppGridTh>
                    <AppGridTh column="btb" className="px-2 py-2">BTB L/C</AppGridTh>
                    <AppGridTh column="piAmount" className="px-2 py-2 text-right">PI Amount</AppGridTh>
                    <AppGridTh column="other" className="px-2 py-2 text-right" title="Paid by the other live payments">Other Paid</AppGridTh>
                    <AppGridTh column="payable" className="px-2 py-2 text-right" title="Payable = PI Amount - Other Paid">Payable</AppGridTh>
                    <AppGridTh column="amount" className="px-2 py-2 text-right">Amount *</AppGridTh>
                    <AppGridTh column="left" className="px-2 py-2 text-right" title="Payable after this payment">Left</AppGridTh>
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
                    const payable = lineBalance(line)
                    const left = Math.round((payable - lineAmountOf(line)) * 100) / 100
                    const over = left < 0
                    return (
                      <tr key={line.key} className="bg-white dark:bg-transparent">
                        <td className={cn(TD_CLASS, "text-center text-slate-500")}>{index + 1}</td>
                        <td className={TEXT_CELL_CLASS} title={line.supplierPiNo}>
                          <p className="truncate">{line.supplierPiNo || "-"}</p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{[line.piNo, formatDay(line.piDate)].filter(Boolean).join(" · ")}</p>
                        </td>
                        <td className={TEXT_CELL_CLASS} title={line.woNos}>{line.woNos || "-"}</td>
                        <td className={TEXT_CELL_CLASS} title={line.backToBackLcNo}>{line.backToBackLcNo || "-"}</td>
                        <td className={NUM_CELL_CLASS}>{formatMoney(line.piAmount)}</td>
                        <td className={cn(NUM_CELL_CLASS, "text-slate-500")}>{formatMoney(line.otherPaidAmount)}</td>
                        <td className={NUM_CELL_CLASS}>{formatMoney(payable)}</td>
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
                                aria-label="Remove PI"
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
