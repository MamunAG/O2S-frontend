// Proforma Invoices (backlog M-16): a supplier's PI against our work orders, as the O2S routes under
// /merchandising/proforma-invoice answer and take them (ProformaInvoiceDto, ProformaInvoiceDetailsDto,
// ProformaInvoiceWoLineDto). Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatMoney, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"
export { formatPrice, option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"

export type ProformaInvoiceLine = {
  id?: string | null
  workOrderDetailId: string
  quantity: number
  unitPrice: number
  amount: number
  remarks?: string | null
  workOrderId?: string | null
  woNo?: string | null
  woType?: string | null
  jobNo?: string | null
  poNo?: string | null
  styleNo?: string | null
  itemDescription?: string | null
  uomName?: string | null
  woQuantity: number
  woUnitPrice: number
  otherPiQuantity: number
  balanceQuantity: number
}

export type ProformaInvoiceRecord = {
  id: string
  piSerial?: number | null
  piNo?: string | null
  supplierPiNo: string
  piDate: string
  supplierId: string
  supplierName?: string | null
  currencyId?: string | null
  currencyCode?: string | null
  currencyName?: string | null
  validityDate?: string | null
  paymentTermId?: string | null
  paymentTermName?: string | null
  deliveryTermId?: string | null
  deliveryTermName?: string | null
  shipModeId?: string | null
  shipModeName?: string | null
  portOfLoadingId?: string | null
  portOfLoadingName?: string | null
  hsCode?: string | null
  /** A bank of the Bank screen; the name is display only. */
  beneficiaryBankId?: string | null
  beneficiaryBankName?: string | null
  remarks?: string | null
  totalQuantity: number
  totalAmount: number
  backToBackLcId?: string | null
  backToBackLcNo?: string | null
  backToBackLcStatus?: string | null
  /** Supplier payments: paid so far, what is left to pay, their numbers. */
  paidAmount?: number | null
  payableAmount?: number | null
  paymentNos?: string | null
  woNos?: string | null
  jobNos?: string | null
  details: ProformaInvoiceLine[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** A row of the Add work order lines picker (GET /work-order-lines). */
export type ProformaInvoiceWoLine = {
  workOrderDetailId: string
  workOrderId: string
  woNo?: string | null
  woType?: string | null
  currencyId?: string | null
  currencyCode?: string | null
  jobNo?: string | null
  poNo?: string | null
  styleNo?: string | null
  itemDescription?: string | null
  uomName?: string | null
  woQuantity: number
  unitPrice: number
  deliveryDate?: string | null
  otherPiQuantity: number
  balanceQuantity: number
}

/** ProformaInvoiceParams (the "to" day is inclusive). `onBackToBackLc` is "true" / "false" / "" = all. */
export type ProformaInvoiceFilterValues = {
  piNo: string
  supplierId: string
  woNo: string
  onBackToBackLc: string
  fromPiDate: string
  toPiDate: string
}

export const EMPTY_FILTERS: ProformaInvoiceFilterValues = { piNo: "", supplierId: "", woNo: "", onBackToBackLc: "", fromPiDate: "", toPiDate: "" }

export type PiLineValues = {
  key: string
  workOrderDetailId: string
  woNo: string
  woType: string
  jobNo: string
  poNo: string
  styleNo: string
  itemDescription: string
  uomName: string
  currencyCode: string
  woQuantity: number
  woUnitPrice: number
  otherPiQuantity: number
  quantity: string
  unitPrice: string
  remarks: string
}

export type ProformaInvoiceFormValues = {
  supplierPiNo: string
  piDate: string
  supplier: AppComboboxOption | null
  validityDate: string
  paymentTerm: AppComboboxOption | null
  deliveryTerm: AppComboboxOption | null
  shipMode: AppComboboxOption | null
  portOfLoading: AppComboboxOption | null
  hsCode: string
  beneficiaryBank: AppComboboxOption | null
  remarks: string
  lines: PiLineValues[]
}

/** What the form shows of the stored PI (read only). */
export type ProformaInvoiceFormInfo = {
  id: string
  piNo: string
  currencyCode: string
  backToBackLcId: string
  backToBackLcNo: string
  backToBackLcStatus: string
  paidAmount: number
  payableAmount: number
  paymentNos: string
}

export type ProformaInvoiceAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

const known = (value: number | null) => (value == null || Number.isNaN(value) ? null : value)
const numberText = (value?: number | null) => (value == null ? "" : String(value))

/** What is left of the work order line for this PI: its quantity less the other live PIs'. */
export const lineBalance = (line: Pick<PiLineValues, "woQuantity" | "otherPiQuantity">) => round2(line.woQuantity - line.otherPiQuantity)

export function lineAmount(line: Pick<PiLineValues, "quantity" | "unitPrice">) {
  return round2((known(parseNumber(line.quantity)) ?? 0) * (known(parseNumber(line.unitPrice)) ?? 0))
}

export function piTotals(values: Pick<ProformaInvoiceFormValues, "lines">) {
  return {
    quantity: values.lines.reduce((sum, line) => sum + (known(parseNumber(line.quantity)) ?? 0), 0),
    amount: round2(values.lines.reduce((sum, line) => sum + lineAmount(line), 0)),
  }
}

/** The currency of the lines (the work orders'); "" when none or several. */
export function linesCurrency(values: Pick<ProformaInvoiceFormValues, "lines">) {
  const codes = [...new Set(values.lines.map((line) => line.currencyCode).filter(Boolean))]
  return codes.length === 1 ? codes[0] : ""
}

export function emptyFormValues(): ProformaInvoiceFormValues {
  return {
    supplierPiNo: "",
    piDate: todayValue(),
    supplier: null,
    validityDate: "",
    paymentTerm: null,
    deliveryTerm: null,
    shipMode: null,
    portOfLoading: null,
    hsCode: "",
    beneficiaryBank: null,
    remarks: "",
    lines: [],
  }
}

export function woLineToValues(line: ProformaInvoiceWoLine): PiLineValues {
  return {
    key: line.workOrderDetailId,
    workOrderDetailId: line.workOrderDetailId,
    woNo: line.woNo ?? "",
    woType: line.woType ?? "",
    jobNo: line.jobNo ?? "",
    poNo: line.poNo ?? "",
    styleNo: line.styleNo ?? "",
    itemDescription: line.itemDescription ?? "",
    uomName: line.uomName ?? "",
    currencyCode: line.currencyCode ?? "",
    woQuantity: line.woQuantity ?? 0,
    woUnitPrice: line.unitPrice ?? 0,
    otherPiQuantity: line.otherPiQuantity ?? 0,
    quantity: numberText(Math.max(line.balanceQuantity ?? 0, 0)),
    unitPrice: numberText(line.unitPrice),
    remarks: "",
  }
}

export function recordToFormValues(record: ProformaInvoiceRecord): ProformaInvoiceFormValues {
  return {
    supplierPiNo: record.supplierPiNo ?? "",
    piDate: dayOf(record.piDate) || todayValue(),
    supplier: option(record.supplierId, record.supplierName),
    validityDate: dayOf(record.validityDate),
    paymentTerm: option(record.paymentTermId, record.paymentTermName),
    deliveryTerm: option(record.deliveryTermId, record.deliveryTermName),
    shipMode: option(record.shipModeId, record.shipModeName),
    portOfLoading: option(record.portOfLoadingId, record.portOfLoadingName),
    hsCode: record.hsCode ?? "",
    beneficiaryBank: option(record.beneficiaryBankId, record.beneficiaryBankName),
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((line) => ({
      key: line.workOrderDetailId,
      workOrderDetailId: line.workOrderDetailId,
      woNo: line.woNo ?? "",
      woType: line.woType ?? "",
      jobNo: line.jobNo ?? "",
      poNo: line.poNo ?? "",
      styleNo: line.styleNo ?? "",
      itemDescription: line.itemDescription ?? "",
      uomName: line.uomName ?? "",
      currencyCode: record.currencyCode ?? "",
      woQuantity: line.woQuantity ?? 0,
      woUnitPrice: line.woUnitPrice ?? 0,
      otherPiQuantity: line.otherPiQuantity ?? 0,
      quantity: numberText(line.quantity),
      unitPrice: numberText(line.unitPrice),
      remarks: line.remarks ?? "",
    })),
  }
}

export function recordToFormInfo(record: ProformaInvoiceRecord): ProformaInvoiceFormInfo {
  return {
    id: record.id,
    piNo: record.piNo ?? "",
    currencyCode: record.currencyCode ?? "",
    backToBackLcId: record.backToBackLcId ?? "",
    backToBackLcNo: record.backToBackLcNo ?? "",
    backToBackLcStatus: record.backToBackLcStatus ?? "",
    paidAmount: record.paidAmount ?? 0,
    payableAmount: record.payableAmount ?? 0,
    paymentNos: record.paymentNos ?? "",
  }
}

/** What the form must have before it is sent; the API checks it all again. */
export function formErrors(values: ProformaInvoiceFormValues) {
  const errors: string[] = []
  if (!values.supplierPiNo.trim()) errors.push("The supplier's PI no. is required.")
  if (!values.piDate) errors.push("PI date is required.")
  if (!values.supplier) errors.push("Supplier is required.")
  if (values.validityDate && values.validityDate < values.piDate) errors.push("The validity date cannot be before the PI date.")
  if (values.lines.length === 0) errors.push("Add at least one work order line.")
  const currencies = new Set(values.lines.map((line) => line.currencyCode).filter(Boolean))
  if (currencies.size > 1) errors.push("Every line must be in one currency: the work orders are in " + [...currencies].join(", ") + ".")
  values.lines.forEach((line) => {
    const label = [line.woNo, line.itemDescription].filter(Boolean).join(" / ")
    const quantity = parseNumber(line.quantity)
    if (quantity == null || Number.isNaN(quantity) || quantity <= 0) errors.push(`${label}: the quantity must be more than 0.`)
    else if (quantity > lineBalance(line)) errors.push(`${label}: the quantity cannot pass the work order's balance (${lineBalance(line)}).`)
    const price = parseNumber(line.unitPrice)
    if (price == null || Number.isNaN(price) || price < 0) errors.push(`${label}: the unit price must be a number from 0.`)
  })
  return errors
}

/** The body of POST / and PUT /{id} (ProformaInvoiceDto); the number, currency and totals are the server's. */
export function buildProformaInvoicePayload(values: ProformaInvoiceFormValues) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  return {
    supplierPiNo: values.supplierPiNo.trim(),
    piDate: values.piDate,
    supplierId: values.supplier?.value ?? null,
    validityDate: values.validityDate || null,
    paymentTermId: values.paymentTerm?.value ?? null,
    deliveryTermId: values.deliveryTerm?.value ?? null,
    shipModeId: values.shipMode?.value ?? null,
    portOfLoadingId: values.portOfLoading?.value ?? null,
    hsCode: optional(values.hsCode),
    beneficiaryBankId: values.beneficiaryBank?.value ?? null,
    remarks: optional(values.remarks),
    details: values.lines.map((line) => ({
      workOrderDetailId: line.workOrderDetailId,
      quantity: known(parseNumber(line.quantity)) ?? 0,
      unitPrice: known(parseNumber(line.unitPrice)) ?? 0,
      remarks: optional(line.remarks),
    })),
  }
}

export function piLabel(record?: Pick<ProformaInvoiceRecord, "supplierPiNo" | "piNo"> | null) {
  return record?.supplierPiNo?.trim() || record?.piNo?.trim() || "this proforma invoice"
}

/** A PI on a live back-to-back L/C, or that a supplier payment refers to, does not change (the API answers 409). */
export const isLocked = (record: Pick<ProformaInvoiceRecord, "backToBackLcId" | "paymentNos">) =>
  Boolean(record.backToBackLcId) || Boolean(record.paymentNos)
