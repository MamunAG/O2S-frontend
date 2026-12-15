// Commission (backlog M-17): the Commission Statement (a row per job + PO + style + currency: the rate in force now, what the
// issued commercial invoices invoiced, the commission earned, received and the balance) and the Commission Receipts that
// collect it, as the O2S routes under /merchandising/commission answer and take them (CommissionStatementRowDto,
// CommissionStatementTotalDto, CommissionReceiptDto, CommissionReceiptDetailsDto). Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, formatMoney, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatMoney, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type CommissionType = "PERCENT" | "PER_PIECE" | "NONE"
export type CommissionPayer = "BUYER" | "FACTORY"

export const COMMISSION_TYPE_LABELS: Record<CommissionType, string> = {
  PERCENT: "Percent of value",
  PER_PIECE: "Per piece",
  NONE: "No commission",
}

export const PAYER_LABELS: Record<CommissionPayer, string> = { BUYER: "Buyer", FACTORY: "Factory" }
export const PAYERS = Object.keys(PAYER_LABELS) as CommissionPayer[]

export const payerLabel = (payer?: string | null) => PAYER_LABELS[payer as CommissionPayer] ?? payer ?? "-"

/** "5 %" or "0.25 / pc" (with the currency code), "-" when none. */
export function rateText(type?: string | null, rate?: number | null, currencyCode?: string | null) {
  if (type === "PERCENT") return `${rate ?? 0} %`
  if (type === "PER_PIECE") return `${currencyCode ? `${currencyCode} ` : ""}${formatMoney(rate)} / pc`
  return "-"
}

export type CommissionStatementRow = {
  jobId: string
  jobNo?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  buyerId?: string | null
  buyerName?: string | null
  currencyId: string
  currencyCode?: string | null
  commissionType?: string | null
  commissionRate: number
  paidBy?: string | null
  rateFromJob: boolean
  invoiceCount: number
  invoiceNos?: string | null
  lastInvoiceDate?: string | null
  invoicedQuantity: number
  invoicedAmount: number
  earnedAmount: number
  receivedAmount: number
  balanceAmount: number
}

/** The statement's totals per currency (the page's metaData). */
export type CommissionStatementTotal = {
  currencyId: string
  currencyCode?: string | null
  rowCount: number
  invoicedAmount: number
  earnedAmount: number
  receivedAmount: number
  balanceAmount: number
}

/** CommissionStatementParams (the "to" day is inclusive). `outstandingOnly` is "true" or "" (all). */
export type CommissionStatementFilterValues = {
  buyerId: string
  jobNo: string
  poNo: string
  currencyId: string
  paidBy: string
  fromInvoiceDate: string
  toInvoiceDate: string
  outstandingOnly: string
}

export const EMPTY_STATEMENT_FILTERS: CommissionStatementFilterValues = {
  buyerId: "",
  jobNo: "",
  poNo: "",
  currencyId: "",
  paidBy: "",
  fromInvoiceDate: "",
  toInvoiceDate: "",
  outstandingOnly: "",
}

export const statementRowKey = (row: Pick<CommissionStatementRow, "jobId" | "poId" | "styleId">) => `${row.jobId}|${row.poId}|${row.styleId}`

// ---------- receipts ----------

export type CommissionReceiptLine = {
  id?: string | null
  jobId: string
  poId: string
  styleId: string
  amount: number
  remarks?: string | null
  jobNo?: string | null
  poNo?: string | null
  styleNo?: string | null
  buyerName?: string | null
  commissionType?: string | null
  commissionRate: number
  invoicedAmount: number
  earnedAmount: number
  otherReceivedAmount: number
  balanceAmount: number
}

export type CommissionReceiptRecord = {
  id: string
  receiptSerial?: number | null
  receiptNo?: string | null
  receiptDate: string
  payerType: string
  buyerId?: string | null
  buyerName?: string | null
  supplierId?: string | null
  supplierName?: string | null
  payerName?: string | null
  currencyId: string
  currencyCode?: string | null
  currencyName?: string | null
  /** A bank of the Bank screen; bankName is display only. */
  bankId?: string | null
  bankName?: string | null
  reference?: string | null
  remarks?: string | null
  totalAmount: number
  jobNos?: string | null
  poNos?: string | null
  details: CommissionReceiptLine[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** CommissionReceiptParams (the "to" day is inclusive). */
export type CommissionReceiptFilterValues = {
  receiptNo: string
  payerType: string
  buyerId: string
  supplierId: string
  currencyId: string
  poNo: string
  fromReceiptDate: string
  toReceiptDate: string
}

export const EMPTY_RECEIPT_FILTERS: CommissionReceiptFilterValues = {
  receiptNo: "",
  payerType: "",
  buyerId: "",
  supplierId: "",
  currencyId: "",
  poNo: "",
  fromReceiptDate: "",
  toReceiptDate: "",
}

export type CommissionLineValues = {
  key: string
  jobId: string
  poId: string
  styleId: string
  jobNo: string
  poNo: string
  styleNo: string
  buyerName: string
  commissionType: string
  commissionRate: number
  invoicedAmount: number
  earnedAmount: number
  otherReceivedAmount: number
  amount: string
  remarks: string
}

export type CommissionReceiptFormValues = {
  receiptDate: string
  payerType: CommissionPayer
  buyer: AppComboboxOption | null
  supplier: AppComboboxOption | null
  currency: AppComboboxOption | null
  bank: AppComboboxOption | null
  reference: string
  remarks: string
  lines: CommissionLineValues[]
}

export type CommissionReceiptFormInfo = { id: string; receiptNo: string; currencyCode: string }

const amountOf = (text: string) => {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? 0 : value
}

/** What is still to be received on the row for this receipt: earned less the other live receipts. */
export const lineBalance = (line: Pick<CommissionLineValues, "earnedAmount" | "otherReceivedAmount">) =>
  round2(line.earnedAmount - line.otherReceivedAmount)

export const lineAmountOf = (line: Pick<CommissionLineValues, "amount">) => amountOf(line.amount)

export const receiptTotal = (values: Pick<CommissionReceiptFormValues, "lines">) =>
  round2(values.lines.reduce((sum, line) => sum + amountOf(line.amount), 0))

export function emptyReceiptValues(): CommissionReceiptFormValues {
  return {
    receiptDate: todayValue(),
    payerType: "BUYER",
    buyer: null,
    supplier: null,
    currency: null,
    bank: null,
    reference: "",
    remarks: "",
    lines: [],
  }
}

/** A picked statement row as a line: amount = its balance. `receivedAmount` there is every other receipt's. */
export function statementRowToLine(row: CommissionStatementRow): CommissionLineValues {
  return {
    key: statementRowKey(row),
    jobId: row.jobId,
    poId: row.poId,
    styleId: row.styleId,
    jobNo: row.jobNo ?? "",
    poNo: row.poNo ?? "",
    styleNo: row.styleNo ?? "",
    buyerName: row.buyerName ?? "",
    commissionType: row.commissionType ?? "",
    commissionRate: row.commissionRate ?? 0,
    invoicedAmount: row.invoicedAmount ?? 0,
    earnedAmount: row.earnedAmount ?? 0,
    otherReceivedAmount: row.receivedAmount ?? 0,
    amount: row.balanceAmount > 0 ? String(round2(row.balanceAmount)) : "",
    remarks: "",
  }
}

export function recordToReceiptValues(record: CommissionReceiptRecord): CommissionReceiptFormValues {
  return {
    receiptDate: dayOf(record.receiptDate),
    payerType: record.payerType === "FACTORY" ? "FACTORY" : "BUYER",
    buyer: option(record.buyerId, record.buyerName),
    supplier: option(record.supplierId, record.supplierName),
    currency: option(record.currencyId, record.currencyCode || record.currencyName),
    bank: option(record.bankId, record.bankName),
    reference: record.reference ?? "",
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((line) => ({
      key: statementRowKey(line),
      jobId: line.jobId,
      poId: line.poId,
      styleId: line.styleId,
      jobNo: line.jobNo ?? "",
      poNo: line.poNo ?? "",
      styleNo: line.styleNo ?? "",
      buyerName: line.buyerName ?? "",
      commissionType: line.commissionType ?? "",
      commissionRate: line.commissionRate ?? 0,
      invoicedAmount: line.invoicedAmount ?? 0,
      earnedAmount: line.earnedAmount ?? 0,
      otherReceivedAmount: line.otherReceivedAmount ?? 0,
      amount: line.amount ? String(line.amount) : "",
      remarks: line.remarks ?? "",
    })),
  }
}

export const recordToReceiptInfo = (record: CommissionReceiptRecord): CommissionReceiptFormInfo => ({
  id: record.id,
  receiptNo: record.receiptNo ?? "",
  currencyCode: record.currencyCode ?? "",
})

/** The checks CommissionReceiptValidator makes that the form can make first. */
export function receiptErrors(values: CommissionReceiptFormValues) {
  const errors: string[] = []
  if (!values.receiptDate) errors.push("Receipt date is required.")
  else if (values.receiptDate > todayValue()) errors.push("Receipt date cannot be in the future.")
  if (values.payerType === "BUYER" && !values.buyer) errors.push("Buyer is required.")
  if (values.payerType === "FACTORY" && !values.supplier) errors.push("The paying factory (supplier) is required.")
  if (!values.currency) errors.push("Currency is required.")
  if (values.lines.length === 0) errors.push("Add at least one commission line.")
  values.lines.forEach((line, index) => {
    const label = `Line ${index + 1} (${[line.jobNo, line.poNo, line.styleNo].filter(Boolean).join(" / ")})`
    const amount = parseNumber(line.amount)
    if (amount == null || Number.isNaN(amount) || amount <= 0) errors.push(`${label}: the amount must be more than 0.`)
    else if (amount > lineBalance(line)) errors.push(`${label}: the amount is more than the commission still due (${lineBalance(line)}).`)
  })
  return errors
}

export function buildReceiptPayload(values: CommissionReceiptFormValues) {
  return {
    receiptDate: values.receiptDate,
    payerType: values.payerType,
    buyerId: values.payerType === "BUYER" ? (values.buyer?.value ?? null) : null,
    supplierId: values.payerType === "FACTORY" ? (values.supplier?.value ?? null) : null,
    currencyId: values.currency?.value ?? null,
    bankId: values.bank?.value ?? null,
    reference: values.reference.trim() || null,
    remarks: values.remarks.trim() || null,
    details: values.lines.map((line) => ({
      jobId: line.jobId,
      poId: line.poId,
      styleId: line.styleId,
      amount: amountOf(line.amount),
      remarks: line.remarks.trim() || null,
    })),
  }
}

export const receiptLabel = (record?: Pick<CommissionReceiptRecord, "receiptNo" | "payerName" | "buyerName" | "supplierName"> | null) =>
  [record?.receiptNo, record?.payerName || record?.buyerName || record?.supplierName].filter(Boolean).join(" · ") || "This commission receipt"
