// Commercial Invoices (backlog M-15): what the O2S routes under /merchandising/commercial-invoice answer and take. Names
// are the API's DTO names (CommercialInvoiceDto, CommercialInvoiceDetailsDto, CommercialInvoiceAdjustmentDto); days come
// as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { routeText } from "@/features/merchandising/packing-lists/packing-list.types"
import { dayOf, formatQty, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type CommercialInvoiceStatus = "DRAFT" | "ISSUED"
export type AdjustmentType = "LESS" | "ADD"

export const INVOICE_STATUS_LABELS: Record<string, string> = { DRAFT: "Draft", ISSUED: "Issued" }

export type CommercialInvoiceLine = {
  id?: string | null
  jobId: string
  jobNo?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  colorId: string
  colorName?: string | null
  quantity: number
  sizes?: string | null
  unitPrice: number
  defaultUnitPrice: number
  amount: number
  description?: string | null
}

export type CommercialInvoiceAdjustment = {
  id?: string | null
  adjustmentType: AdjustmentType
  description: string
  amount: number
}

export type CommercialInvoiceRecord = {
  id: string
  factoryId?: string | null
  factoryName?: string | null
  shipmentId: string
  shipmentNo?: string | null
  shipmentStatus?: string | null
  buyerId?: string | null
  buyerName?: string | null
  buyerAddress?: string | null
  plannedExFactoryDate?: string | null
  actualExFactoryDate?: string | null
  shipModeName?: string | null
  deliveryTermName?: string | null
  portOfLoadingName?: string | null
  portOfDischargeName?: string | null
  finalDestination?: string | null
  vesselName?: string | null
  voyageNo?: string | null
  containerNo?: string | null
  blAwbNo?: string | null
  packingListId?: string | null
  packingListNo?: string | null
  totalCartons?: number | null
  netWeight?: number | null
  grossWeight?: number | null
  cbm?: number | null
  invoiceSerial?: number | null
  invoiceNo?: string | null
  invoiceDate: string
  status?: CommercialInvoiceStatus | null
  issuedDate?: string | null
  currencyId: string
  currencyCode?: string | null
  currencyName?: string | null
  paymentTermId?: string | null
  paymentTermName?: string | null
  /** The export L/C the invoice is under (its L/C no. and date are copied onto the invoice). */
  exportLcId?: string | null
  /** The export L/C's ELC number. */
  exportLcNo?: string | null
  lcNo?: string | null
  lcDate?: string | null
  expNo?: string | null
  expDate?: string | null
  hsCode?: string | null
  consignee?: string | null
  notifyParty?: string | null
  goodsDescription?: string | null
  marksAndNumbers?: string | null
  remarks?: string | null
  totalQuantity: number
  grossAmount: number
  adjustmentAmount: number
  netAmount: number
  amountInWords?: string | null
  /** Buyer receipts: received, received + deductions, what is still owed (ISSUED only), their numbers. */
  receivedAmount?: number | null
  settledAmount?: number | null
  outstandingAmount?: number | null
  receiptNos?: string | null
  poNos?: string | null
  styleNos?: string | null
  details: CommercialInvoiceLine[]
  adjustments: CommercialInvoiceAdjustment[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** CommercialInvoiceParams (the "to" day is inclusive). */
export type CommercialInvoiceFilterValues = {
  invoiceNo: string
  shipmentNo: string
  buyerId: string
  poNo: string
  styleId: string
  lcNo: string
  status: string
  fromInvoiceDate: string
  toInvoiceDate: string
  /** "true" = issued invoices with money still owed; "" = all. */
  outstandingOnly: string
}

export const EMPTY_FILTERS: CommercialInvoiceFilterValues = {
  invoiceNo: "",
  shipmentNo: "",
  buyerId: "",
  poNo: "",
  styleId: "",
  lcNo: "",
  status: "",
  fromInvoiceDate: "",
  toInvoiceDate: "",
  outstandingOnly: "",
}

/** A line of the form: the shipment's pieces (read only) with the price and description typed. */
export type InvoiceLineValues = {
  key: string
  jobId: string
  jobNo: string
  poId: string
  poNo: string
  styleId: string
  styleNo: string
  colorId: string
  colorName: string
  sizes: string
  quantity: number
  defaultUnitPrice: number
  unitPrice: string
  description: string
}

export type AdjustmentValues = {
  key: string
  adjustmentType: AdjustmentType
  description: string
  amount: string
}

export type CommercialInvoiceFormValues = {
  shipment: AppComboboxOption | null
  invoiceDate: string
  currency: AppComboboxOption | null
  paymentTerm: AppComboboxOption | null
  /** Picked: the L/C no. and date are the export L/C's (set by the API on save). */
  exportLc: AppComboboxOption | null
  lcNo: string
  lcDate: string
  expNo: string
  expDate: string
  hsCode: string
  consignee: string
  notifyParty: string
  goodsDescription: string
  marksAndNumbers: string
  remarks: string
  lines: InvoiceLineValues[]
  adjustments: AdjustmentValues[]
}

/** What the form shows of the shipment and the stored invoice (read only). */
export type CommercialInvoiceFormInfo = {
  id: string | null
  invoiceNo: string
  status: CommercialInvoiceStatus
  issuedDate: string
  factoryName: string
  shipmentNo: string
  shipmentStatus: string
  buyerId: string
  buyerName: string
  exFactory: string
  route: string
  deliveryTerm: string
  vessel: string
  packingListNo: string
  totalCartons: number | null
  netWeight: number | null
  grossWeight: number | null
  cbm: number | null
  amountInWords: string
  receivedAmount: number
  settledAmount: number
  outstandingAmount: number
  receiptNos: string
}

export type CommercialInvoiceAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export function lineKey(line: Pick<CommercialInvoiceLine, "jobId" | "poId" | "styleId" | "colorId">) {
  return [line.jobId, line.poId, line.styleId, line.colorId].join("|")
}

function parse(value: string) {
  const text = value.trim()
  if (!text) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

const known = (value: number | null) => (value == null || Number.isNaN(value) ? null : value)
const round2 = (value: number) => Math.round(value * 100) / 100

/** A line's amount as the API works it out (quantity x unit price, two decimals). */
export function lineAmount(line: Pick<InvoiceLineValues, "quantity" | "unitPrice">) {
  return round2(line.quantity * (known(parse(line.unitPrice)) ?? 0))
}

export function invoiceTotals(values: Pick<CommercialInvoiceFormValues, "lines" | "adjustments">) {
  const quantity = values.lines.reduce((sum, line) => sum + line.quantity, 0)
  const gross = round2(values.lines.reduce((sum, line) => sum + lineAmount(line), 0))
  const adjustment = round2(
    values.adjustments.reduce((sum, row) => {
      const amount = known(parse(row.amount)) ?? 0
      return sum + (row.adjustmentType === "LESS" ? -amount : amount)
    }, 0),
  )
  return { quantity, gross, adjustment, net: round2(gross + adjustment) }
}

export function formatMoney(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "-"
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function formatPrice(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "-"
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })
}

let rowCounter = 0
function newKey(prefix: string) {
  rowCounter += 1
  return `${prefix}-${rowCounter}`
}

export function emptyAdjustment(): AdjustmentValues {
  return { key: newKey("adj"), adjustmentType: "LESS", description: "", amount: "" }
}

export function emptyFormValues(): CommercialInvoiceFormValues {
  return {
    shipment: null,
    invoiceDate: todayValue(),
    currency: null,
    paymentTerm: null,
    exportLc: null,
    lcNo: "",
    lcDate: "",
    expNo: "",
    expDate: "",
    hsCode: "",
    consignee: "",
    notifyParty: "",
    goodsDescription: "",
    marksAndNumbers: "",
    remarks: "",
    lines: [],
    adjustments: [],
  }
}

const option = (id?: string | null, label?: string | null) => (id ? { value: id, label: label || id } : null)

/** The stored invoice, or a new one of the shipment (from-shipment: default prices, currency and consignee). */
export function recordToFormValues(record: CommercialInvoiceRecord): CommercialInvoiceFormValues {
  return {
    shipment: option(record.shipmentId, record.shipmentNo),
    invoiceDate: dayOf(record.invoiceDate) || todayValue(),
    currency: option(record.currencyId, record.currencyName || record.currencyCode),
    paymentTerm: option(record.paymentTermId, record.paymentTermName),
    exportLc: option(record.exportLcId, record.lcNo || record.exportLcNo),
    lcNo: record.lcNo ?? "",
    lcDate: dayOf(record.lcDate),
    expNo: record.expNo ?? "",
    expDate: dayOf(record.expDate),
    hsCode: record.hsCode ?? "",
    consignee: record.consignee ?? "",
    notifyParty: record.notifyParty ?? "",
    goodsDescription: record.goodsDescription ?? "",
    marksAndNumbers: record.marksAndNumbers ?? "",
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((line) => ({
      key: lineKey(line),
      jobId: line.jobId,
      jobNo: line.jobNo ?? "",
      poId: line.poId,
      poNo: line.poNo ?? "",
      styleId: line.styleId,
      styleNo: line.styleNo ?? "",
      colorId: line.colorId,
      colorName: line.colorName ?? "",
      sizes: line.sizes ?? "",
      quantity: line.quantity ?? 0,
      defaultUnitPrice: line.defaultUnitPrice ?? 0,
      unitPrice: line.unitPrice ? String(line.unitPrice) : "",
      description: line.description ?? "",
    })),
    adjustments: (record.adjustments ?? []).map((row) => ({
      key: row.id || newKey("adj"),
      adjustmentType: row.adjustmentType === "ADD" ? "ADD" : "LESS",
      description: row.description ?? "",
      amount: String(row.amount ?? ""),
    })),
  }
}

export function recordToFormInfo(record: CommercialInvoiceRecord): CommercialInvoiceFormInfo {
  return {
    id: record.id || null,
    invoiceNo: record.invoiceNo ?? "",
    status: record.status === "ISSUED" ? "ISSUED" : "DRAFT",
    issuedDate: dayOf(record.issuedDate),
    factoryName: record.factoryName ?? "",
    shipmentNo: record.shipmentNo ?? "",
    shipmentStatus: record.shipmentStatus ?? "",
    buyerId: record.buyerId ?? "",
    buyerName: record.buyerName ?? "",
    exFactory: dayOf(record.actualExFactoryDate ?? record.plannedExFactoryDate),
    route: routeText(record),
    deliveryTerm: record.deliveryTermName ?? "",
    vessel: [[record.vesselName, record.voyageNo].filter(Boolean).join(" / "), record.containerNo, record.blAwbNo].filter(Boolean).join(" · "),
    packingListNo: record.packingListNo ?? "",
    totalCartons: record.totalCartons ?? null,
    netWeight: record.netWeight ?? null,
    grossWeight: record.grossWeight ?? null,
    cbm: record.cbm ?? null,
    amountInWords: record.amountInWords ?? "",
    receivedAmount: record.receivedAmount ?? 0,
    settledAmount: record.settledAmount ?? 0,
    outstandingAmount: record.outstandingAmount ?? 0,
    receiptNos: record.receiptNos ?? "",
  }
}

/** What the form must have before it is sent; the API checks it all again. */
export function formErrors(values: CommercialInvoiceFormValues) {
  const errors: string[] = []
  if (!values.shipment) errors.push("Shipment is required.")
  if (!values.invoiceDate) errors.push("Invoice date is required.")
  if (!values.currency) errors.push("Currency is required.")
  if (values.lines.length === 0 && values.shipment) errors.push("The shipment has no lines to invoice.")
  values.lines.forEach((line) => {
    const price = parse(line.unitPrice)
    if (price != null && (Number.isNaN(price) || price < 0)) {
      errors.push(`${[line.poNo, line.styleNo, line.colorName].filter(Boolean).join(" / ")}: the unit price must be a number from 0.`)
    }
  })
  values.adjustments.forEach((row, index) => {
    const label = `Adjustment ${index + 1}`
    if (!row.description.trim()) errors.push(`${label}: the description is required.`)
    const amount = parse(row.amount)
    if (amount == null || Number.isNaN(amount) || amount <= 0) errors.push(`${label}: the amount must be more than 0.`)
  })
  if (invoiceTotals(values).net < 0) errors.push("The adjustments take the net amount below 0.")
  return errors
}

/** The lines that still have no price (an invoice is issued only when every line has one). */
export function unpricedLines(values: Pick<CommercialInvoiceFormValues, "lines">) {
  return values.lines.filter((line) => (known(parse(line.unitPrice)) ?? 0) <= 0)
}

/** The body of POST / and PUT /{id} (CommercialInvoiceDto); the number, totals, pieces and shipment details are the server's. */
export function buildCommercialInvoicePayload(values: CommercialInvoiceFormValues) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  return {
    shipmentId: values.shipment?.value ?? null,
    invoiceDate: values.invoiceDate,
    currencyId: values.currency?.value ?? null,
    paymentTermId: values.paymentTerm?.value ?? null,
    exportLcId: values.exportLc?.value ?? null,
    lcNo: optional(values.lcNo),
    lcDate: values.lcDate || null,
    expNo: optional(values.expNo),
    expDate: values.expDate || null,
    hsCode: optional(values.hsCode),
    consignee: optional(values.consignee),
    notifyParty: optional(values.notifyParty),
    goodsDescription: optional(values.goodsDescription),
    marksAndNumbers: optional(values.marksAndNumbers),
    remarks: optional(values.remarks),
    details: values.lines.map((line) => ({
      jobId: line.jobId,
      poId: line.poId,
      styleId: line.styleId,
      colorId: line.colorId,
      unitPrice: known(parse(line.unitPrice)) ?? 0,
      description: optional(line.description),
    })),
    adjustments: values.adjustments.map((row) => ({
      adjustmentType: row.adjustmentType,
      description: row.description.trim(),
      amount: known(parse(row.amount)) ?? 0,
    })),
  }
}

export function invoiceLabel(record?: Pick<CommercialInvoiceRecord, "invoiceNo"> | null) {
  return record?.invoiceNo?.trim() || "this commercial invoice"
}

export const weightText = (value: number | null | undefined) => (value == null ? "-" : formatQty(value))
