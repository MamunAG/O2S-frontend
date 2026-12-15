// Buyer Receipts (backlog M-17): a buyer's remittance in one currency, split across the buyer's ISSUED commercial invoices
// in that currency, as the O2S routes under /merchandising/buyer-receipt answer and take them (BuyerReceiptDto,
// BuyerReceiptDetailsDto, BuyerReceiptInvoiceDto). Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatMoney, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type BuyerReceiptLine = {
  id?: string | null
  commercialInvoiceId: string
  receivedAmount: number
  deductionAmount: number
  remarks?: string | null
  /** An agreed claim this line's deduction settles (all of it). */
  claimId?: string | null
  claimNo?: string | null
  claimBalanceAmount?: number | null
  invoiceNo?: string | null
  invoiceDate?: string | null
  shipmentNo?: string | null
  lcNo?: string | null
  status?: string | null
  invoiceAmount: number
  otherSettledAmount: number
  balanceAmount: number
}

export type BuyerReceiptRecord = {
  id: string
  receiptSerial?: number | null
  receiptNo?: string | null
  receiptDate: string
  buyerId: string
  buyerName?: string | null
  currencyId: string
  currencyCode?: string | null
  currencyName?: string | null
  /** A bank of the Bank screen; bankName is display only. */
  bankId?: string | null
  bankName?: string | null
  reference?: string | null
  bankCharges: number
  remarks?: string | null
  totalReceived: number
  totalDeduction: number
  netCredited: number
  invoiceNos?: string | null
  lcNos?: string | null
  details: BuyerReceiptLine[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** A row of the Add invoices picker (GET /invoice-options). */
export type BuyerReceiptInvoiceOption = {
  commercialInvoiceId: string
  invoiceNo?: string | null
  invoiceDate?: string | null
  shipmentNo?: string | null
  exportLcId?: string | null
  lcNo?: string | null
  currencyId?: string | null
  currencyCode?: string | null
  status?: string | null
  invoiceAmount: number
  settledAmount: number
  balanceAmount: number
}

/** A row of a line's Claim picker (GET /claim-options): an agreed claim of the buyer in the currency with a balance. */
export type BuyerReceiptClaimOption = {
  claimId: string
  claimNo: string
  claimDate?: string | null
  claimType?: string | null
  invoiceNo?: string | null
  buyerReference?: string | null
  agreedAmount: number
  settledAmount: number
  balanceAmount: number
}

/** BuyerReceiptParams (the "to" day is inclusive). */
export type BuyerReceiptFilterValues = {
  receiptNo: string
  buyerId: string
  currencyId: string
  invoiceNo: string
  fromReceiptDate: string
  toReceiptDate: string
}

export const EMPTY_FILTERS: BuyerReceiptFilterValues = {
  receiptNo: "",
  buyerId: "",
  currencyId: "",
  invoiceNo: "",
  fromReceiptDate: "",
  toReceiptDate: "",
}

export type ReceiptLineValues = {
  key: string
  commercialInvoiceId: string
  invoiceNo: string
  invoiceDate: string
  shipmentNo: string
  lcNo: string
  invoiceAmount: number
  otherSettledAmount: number
  receivedAmount: string
  deductionAmount: string
  /** The agreed claim the deduction settles (null = a plain discount / short payment). */
  claim: AppComboboxOption | null
  remarks: string
}

export type BuyerReceiptFormValues = {
  receiptDate: string
  buyer: AppComboboxOption | null
  currency: AppComboboxOption | null
  bank: AppComboboxOption | null
  reference: string
  bankCharges: string
  remarks: string
  lines: ReceiptLineValues[]
}

/** What the form shows of the stored receipt (read only). */
export type BuyerReceiptFormInfo = { id: string; receiptNo: string; currencyCode: string }

const amountOf = (text: string) => {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? 0 : value
}
const numberText = (value?: number | null) => (value == null || value === 0 ? "" : String(value))

/** What is left of the invoice for this receipt: its amount less what other live receipts settled. */
export const lineBalance = (line: Pick<ReceiptLineValues, "invoiceAmount" | "otherSettledAmount">) =>
  round2(line.invoiceAmount - line.otherSettledAmount)

/** What this line settles: received + written off. */
export const lineSettled = (line: Pick<ReceiptLineValues, "receivedAmount" | "deductionAmount">) =>
  round2(amountOf(line.receivedAmount) + amountOf(line.deductionAmount))

export function receiptTotals(values: Pick<BuyerReceiptFormValues, "lines" | "bankCharges">) {
  const received = round2(values.lines.reduce((sum, line) => sum + amountOf(line.receivedAmount), 0))
  const deduction = round2(values.lines.reduce((sum, line) => sum + amountOf(line.deductionAmount), 0))
  const charges = amountOf(values.bankCharges)
  return { received, deduction, charges, net: round2(received - charges) }
}

export function emptyFormValues(): BuyerReceiptFormValues {
  return {
    receiptDate: todayValue(),
    buyer: null,
    currency: null,
    bank: null,
    reference: "",
    bankCharges: "",
    remarks: "",
    lines: [],
  }
}

/** A picked invoice as a line: received = what is left on it. */
export function invoiceToLine(row: BuyerReceiptInvoiceOption): ReceiptLineValues {
  return {
    key: row.commercialInvoiceId,
    commercialInvoiceId: row.commercialInvoiceId,
    invoiceNo: row.invoiceNo ?? "",
    invoiceDate: dayOf(row.invoiceDate),
    shipmentNo: row.shipmentNo ?? "",
    lcNo: row.lcNo ?? "",
    invoiceAmount: row.invoiceAmount ?? 0,
    otherSettledAmount: row.settledAmount ?? 0,
    receivedAmount: row.balanceAmount > 0 ? String(round2(row.balanceAmount)) : "",
    deductionAmount: "",
    claim: null,
    remarks: "",
  }
}

export function recordToFormValues(record: BuyerReceiptRecord): BuyerReceiptFormValues {
  return {
    receiptDate: dayOf(record.receiptDate),
    buyer: option(record.buyerId, record.buyerName),
    currency: option(record.currencyId, record.currencyCode || record.currencyName),
    bank: option(record.bankId, record.bankName),
    reference: record.reference ?? "",
    bankCharges: numberText(record.bankCharges),
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((line) => ({
      key: line.commercialInvoiceId,
      commercialInvoiceId: line.commercialInvoiceId,
      invoiceNo: line.invoiceNo ?? "",
      invoiceDate: dayOf(line.invoiceDate),
      shipmentNo: line.shipmentNo ?? "",
      lcNo: line.lcNo ?? "",
      invoiceAmount: line.invoiceAmount ?? 0,
      otherSettledAmount: line.otherSettledAmount ?? 0,
      receivedAmount: numberText(line.receivedAmount),
      deductionAmount: numberText(line.deductionAmount),
      claim: option(line.claimId, line.claimNo),
      remarks: line.remarks ?? "",
    })),
  }
}

export const recordToFormInfo = (record: BuyerReceiptRecord): BuyerReceiptFormInfo => ({
  id: record.id,
  receiptNo: record.receiptNo ?? "",
  currencyCode: record.currencyCode ?? "",
})

/** The checks BuyerReceiptValidator makes that the form can make first. */
export function formErrors(values: BuyerReceiptFormValues) {
  const errors: string[] = []
  if (!values.receiptDate) errors.push("Receipt date is required.")
  else if (values.receiptDate > todayValue()) errors.push("Receipt date cannot be in the future.")
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.currency) errors.push("Currency is required.")
  const charges = parseNumber(values.bankCharges)
  if (charges != null && (Number.isNaN(charges) || charges < 0)) errors.push("Bank charges must be 0 or more.")
  if (values.lines.length === 0) errors.push("Add at least one invoice.")
  values.lines.forEach((line, index) => {
    const label = `Line ${index + 1} (${line.invoiceNo || "invoice"})`
    const received = parseNumber(line.receivedAmount)
    const deduction = parseNumber(line.deductionAmount)
    if ((received != null && (Number.isNaN(received) || received < 0)) || (deduction != null && (Number.isNaN(deduction) || deduction < 0)))
      errors.push(`${label}: amounts must be 0 or more.`)
    else if (lineSettled(line) <= 0) errors.push(`${label}: enter a received or deducted amount.`)
    else if (line.claim && amountOf(line.deductionAmount) <= 0) errors.push(`${label}: a line that settles a claim needs a deduction.`)
    else if (lineSettled(line) > lineBalance(line)) errors.push(`${label}: received + deduction is more than the invoice's outstanding (${lineBalance(line)}).`)
  })
  const totals = receiptTotals(values)
  if (totals.charges > totals.received) errors.push("Bank charges cannot be more than the amount received.")
  return errors
}

export function buildBuyerReceiptPayload(values: BuyerReceiptFormValues) {
  return {
    receiptDate: values.receiptDate,
    buyerId: values.buyer?.value ?? null,
    currencyId: values.currency?.value ?? null,
    bankId: values.bank?.value ?? null,
    reference: values.reference.trim() || null,
    bankCharges: amountOf(values.bankCharges),
    remarks: values.remarks.trim() || null,
    details: values.lines.map((line) => ({
      commercialInvoiceId: line.commercialInvoiceId,
      receivedAmount: amountOf(line.receivedAmount),
      deductionAmount: amountOf(line.deductionAmount),
      claimId: line.claim?.value ?? null,
      remarks: line.remarks.trim() || null,
    })),
  }
}

export const receiptLabel = (record?: Pick<BuyerReceiptRecord, "receiptNo" | "buyerName"> | null) =>
  [record?.receiptNo, record?.buyerName].filter(Boolean).join(" · ") || "This buyer receipt"
