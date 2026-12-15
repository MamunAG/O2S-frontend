// Supplier Payments (backlog M-17): a payment to a supplier in one currency, split across the supplier's proforma invoices
// in that currency, as the O2S routes under /merchandising/supplier-payment answer and take them (SupplierPaymentDto,
// SupplierPaymentDetailsDto, SupplierPaymentPiDto, SupplierPaymentBtbOptionDto). A BTB L/C maturity payment names the
// back-to-back L/C and takes only its PIs. Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatMoney, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type PaymentMethod = "BANK_TRANSFER" | "BTB_LC_MATURITY" | "CHEQUE" | "CASH"

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "Bank transfer",
  BTB_LC_MATURITY: "BTB L/C maturity",
  CHEQUE: "Cheque",
  CASH: "Cash",
}

export const PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]

export const methodLabel = (method?: string | null) => PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method ?? "-"

export type SupplierPaymentLine = {
  id?: string | null
  proformaInvoiceId: string
  amount: number
  remarks?: string | null
  piNo?: string | null
  supplierPiNo?: string | null
  piDate?: string | null
  woNos?: string | null
  backToBackLcNo?: string | null
  piAmount: number
  otherPaidAmount: number
  balanceAmount: number
}

export type SupplierPaymentRecord = {
  id: string
  paymentSerial?: number | null
  paymentNo?: string | null
  paymentDate: string
  supplierId: string
  supplierName?: string | null
  currencyId: string
  currencyCode?: string | null
  currencyName?: string | null
  paymentMethod: string
  backToBackLcId?: string | null
  backToBackLcNo?: string | null
  backToBackLcBankNo?: string | null
  /** A bank of the Bank screen; bankName is display only. */
  bankId?: string | null
  bankName?: string | null
  reference?: string | null
  remarks?: string | null
  totalAmount: number
  piNos?: string | null
  supplierPiNos?: string | null
  details: SupplierPaymentLine[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** A row of the Add PIs picker (GET /pi-options). */
export type SupplierPaymentPiOption = {
  proformaInvoiceId: string
  piNo: string
  supplierPiNo: string
  piDate?: string | null
  currencyId: string
  currencyCode?: string | null
  woNos?: string | null
  backToBackLcId?: string | null
  backToBackLcNo?: string | null
  piAmount: number
  paidAmount: number
  balanceAmount: number
}

/** A back-to-back L/C of the supplier that can be paid at maturity (GET /btb-options). */
export type SupplierPaymentBtbOption = {
  id: string
  btbNo: string
  lcNo?: string | null
  lcDate?: string | null
  tenorDays: number
  currencyId: string
  currencyCode?: string | null
  status: string
  lcValue: number
  paidAmount: number
}

/** SupplierPaymentParams (the "to" day is inclusive). */
export type SupplierPaymentFilterValues = {
  paymentNo: string
  supplierId: string
  currencyId: string
  paymentMethod: string
  piNo: string
  fromPaymentDate: string
  toPaymentDate: string
}

export const EMPTY_FILTERS: SupplierPaymentFilterValues = {
  paymentNo: "",
  supplierId: "",
  currencyId: "",
  paymentMethod: "",
  piNo: "",
  fromPaymentDate: "",
  toPaymentDate: "",
}

export type PaymentLineValues = {
  key: string
  proformaInvoiceId: string
  piNo: string
  supplierPiNo: string
  piDate: string
  woNos: string
  backToBackLcNo: string
  piAmount: number
  otherPaidAmount: number
  amount: string
  remarks: string
}

export type SupplierPaymentFormValues = {
  paymentDate: string
  supplier: AppComboboxOption | null
  currency: AppComboboxOption | null
  paymentMethod: PaymentMethod
  backToBackLc: AppComboboxOption | null
  bank: AppComboboxOption | null
  reference: string
  remarks: string
  lines: PaymentLineValues[]
}

/** What the form shows of the stored payment (read only). */
export type SupplierPaymentFormInfo = { id: string; paymentNo: string; currencyCode: string }

const amountOf = (text: string) => {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? 0 : value
}

/** What is left to pay on the PI for this payment: its amount less the other live payments. */
export const lineBalance = (line: Pick<PaymentLineValues, "piAmount" | "otherPaidAmount">) => round2(line.piAmount - line.otherPaidAmount)

export const paymentTotal = (values: Pick<SupplierPaymentFormValues, "lines">) =>
  round2(values.lines.reduce((sum, line) => sum + amountOf(line.amount), 0))

export const lineAmountOf = (line: Pick<PaymentLineValues, "amount">) => amountOf(line.amount)

export function emptyFormValues(): SupplierPaymentFormValues {
  return {
    paymentDate: todayValue(),
    supplier: null,
    currency: null,
    paymentMethod: "BANK_TRANSFER",
    backToBackLc: null,
    bank: null,
    reference: "",
    remarks: "",
    lines: [],
  }
}

/** A picked PI as a line: amount = what is left to pay on it. */
export function piToLine(row: SupplierPaymentPiOption): PaymentLineValues {
  return {
    key: row.proformaInvoiceId,
    proformaInvoiceId: row.proformaInvoiceId,
    piNo: row.piNo ?? "",
    supplierPiNo: row.supplierPiNo ?? "",
    piDate: dayOf(row.piDate),
    woNos: row.woNos ?? "",
    backToBackLcNo: row.backToBackLcNo ?? "",
    piAmount: row.piAmount ?? 0,
    otherPaidAmount: row.paidAmount ?? 0,
    amount: row.balanceAmount > 0 ? String(round2(row.balanceAmount)) : "",
    remarks: "",
  }
}

/** "BTB-0004 · 0012BB2600123" for a back-to-back L/C. */
export const btbLabel = (btbNo?: string | null, lcNo?: string | null) => [btbNo, lcNo].filter(Boolean).join(" · ")

export function recordToFormValues(record: SupplierPaymentRecord): SupplierPaymentFormValues {
  return {
    paymentDate: dayOf(record.paymentDate),
    supplier: option(record.supplierId, record.supplierName),
    currency: option(record.currencyId, record.currencyCode || record.currencyName),
    paymentMethod: (PAYMENT_METHODS.includes(record.paymentMethod as PaymentMethod) ? record.paymentMethod : "BANK_TRANSFER") as PaymentMethod,
    backToBackLc: option(record.backToBackLcId, btbLabel(record.backToBackLcNo, record.backToBackLcBankNo)),
    bank: option(record.bankId, record.bankName),
    reference: record.reference ?? "",
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((line) => ({
      key: line.proformaInvoiceId,
      proformaInvoiceId: line.proformaInvoiceId,
      piNo: line.piNo ?? "",
      supplierPiNo: line.supplierPiNo ?? "",
      piDate: dayOf(line.piDate),
      woNos: line.woNos ?? "",
      backToBackLcNo: line.backToBackLcNo ?? "",
      piAmount: line.piAmount ?? 0,
      otherPaidAmount: line.otherPaidAmount ?? 0,
      amount: line.amount ? String(line.amount) : "",
      remarks: line.remarks ?? "",
    })),
  }
}

export const recordToFormInfo = (record: SupplierPaymentRecord): SupplierPaymentFormInfo => ({
  id: record.id,
  paymentNo: record.paymentNo ?? "",
  currencyCode: record.currencyCode ?? "",
})

/** The checks SupplierPaymentValidator makes that the form can make first. */
export function formErrors(values: SupplierPaymentFormValues) {
  const errors: string[] = []
  if (!values.paymentDate) errors.push("Payment date is required.")
  else if (values.paymentDate > todayValue()) errors.push("Payment date cannot be in the future.")
  if (!values.supplier) errors.push("Supplier is required.")
  if (!values.currency) errors.push("Currency is required.")
  if (values.paymentMethod === "BTB_LC_MATURITY" && !values.backToBackLc) errors.push("Pick the back-to-back L/C paid at maturity.")
  if (values.lines.length === 0) errors.push("Add at least one proforma invoice.")
  values.lines.forEach((line, index) => {
    const label = `Line ${index + 1} (${line.supplierPiNo || line.piNo || "PI"})`
    const amount = parseNumber(line.amount)
    if (amount == null || Number.isNaN(amount) || amount <= 0) errors.push(`${label}: the amount must be more than 0.`)
    else if (amount > lineBalance(line)) errors.push(`${label}: the amount is more than the PI's payable (${lineBalance(line)}).`)
  })
  return errors
}

export function buildSupplierPaymentPayload(values: SupplierPaymentFormValues) {
  return {
    paymentDate: values.paymentDate,
    supplierId: values.supplier?.value ?? null,
    currencyId: values.currency?.value ?? null,
    paymentMethod: values.paymentMethod,
    backToBackLcId: values.paymentMethod === "BTB_LC_MATURITY" ? (values.backToBackLc?.value ?? null) : null,
    bankId: values.bank?.value ?? null,
    reference: values.reference.trim() || null,
    remarks: values.remarks.trim() || null,
    details: values.lines.map((line) => ({
      proformaInvoiceId: line.proformaInvoiceId,
      amount: amountOf(line.amount),
      remarks: line.remarks.trim() || null,
    })),
  }
}

export const paymentLabel = (record?: Pick<SupplierPaymentRecord, "paymentNo" | "supplierName"> | null) =>
  [record?.paymentNo, record?.supplierName].filter(Boolean).join(" · ") || "This supplier payment"
