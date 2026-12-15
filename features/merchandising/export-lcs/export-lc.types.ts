// Export LCs (backlog M-16): what the O2S routes under /merchandising/export-lc answer and take. Names are the API's DTO
// names (ExportLcDto, ExportLcDetailsDto, ExportLcAmendmentDto, ExportLcPoLineDto); days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatMoney, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type ExportLcStatus = "DRAFT" | "OPEN" | "CLOSED" | "CANCELLED"
export type ContractType = "LC" | "SALES_CONTRACT"

export const EXPORT_LC_STATUS_LABELS: Record<ExportLcStatus, string> = {
  DRAFT: "Draft",
  OPEN: "Open",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
}

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = { LC: "Export L/C", SALES_CONTRACT: "Sales Contract" }

/**
 * A row of an L/C's history: an AMENDMENT (the bank changed the terms; numbered, may carry the bank's notice) or a
 * CORRECTION (an entry mistake put right; not numbered, `amendmentNo` = the amendment in force, dated the day it was made).
 */
export type LcEntryType = "AMENDMENT" | "CORRECTION"

/** An uploaded file (/support/file) as the form keeps it. */
export type LcFile = { id: string; name: string }

/** One amendment or correction of an L/C (export or back-to-back): the reason and what changed. */
export type LcAmendment = {
  id: string
  entryType?: LcEntryType | null
  amendmentNo: number
  amendmentDate?: string | null
  reason: string
  /** The bank's amendment notice (amendments only). */
  fileAttachmentId?: string | null
  fileName?: string | null
  changes?: string | null
  previousValue: number
  newValue: number
  previousExpiryDate?: string | null
  newExpiryDate?: string | null
  previousLastShipmentDate?: string | null
  newLastShipmentDate?: string | null
  createdByName?: string | null
  createdDate?: string | null
  updatedByName?: string | null
  updatedDate?: string | null
}

export const isCorrectionEntry = (row: Pick<LcAmendment, "entryType">) => row.entryType === "CORRECTION"

/** The amendment / correction part of an L/C form while the L/C is open (export and back-to-back alike). */
export type LcAmendmentFormFields = {
  /** What a save of the open L/C is: an amendment from the bank, or a correction of an entry mistake. */
  entryType: LcEntryType
  amendmentReason: string
  amendmentDate: string
  /** The bank's amendment notice (amendments only). */
  amendmentFile: LcFile | null
}

export const emptyAmendmentFields = (): LcAmendmentFormFields => ({
  entryType: "AMENDMENT",
  amendmentReason: "",
  amendmentDate: "",
  amendmentFile: null,
})

/** The form's check of its amendment / correction part (`openWord`: "open" / "opened"). */
export function amendmentFormError(values: LcAmendmentFormFields, amending: boolean, openWord: string) {
  if (!amending || values.amendmentReason.trim()) return null
  return values.entryType === "CORRECTION"
    ? `This L/C is ${openWord}: say what was entered wrongly.`
    : `This L/C is ${openWord}: give the reason for the amendment.`
}

/** The amendment / correction fields of the PUT body: a correction takes no date and no notice. */
export function amendmentPayload(values: LcAmendmentFormFields, amending: boolean) {
  const correcting = amending && values.entryType === "CORRECTION"
  return {
    isCorrection: correcting,
    amendmentReason: amending ? values.amendmentReason.trim() : null,
    amendmentDate: amending && !correcting ? values.amendmentDate || null : null,
    amendmentFileAttachmentId: amending && !correcting ? (values.amendmentFile?.id ?? null) : null,
  }
}

/** The fields of PUT /{id}/amendments/{amendmentId}: the reason, and an amendment's date and notice. */
export type LcAmendmentEditValues = { reason: string; date: string; file: LcFile | null }

export function amendmentToEditValues(row: LcAmendment): LcAmendmentEditValues {
  return {
    reason: row.reason ?? "",
    date: dayOf(row.amendmentDate),
    file: row.fileAttachmentId ? { id: row.fileAttachmentId, name: row.fileName || "Bank notice" } : null,
  }
}

export function amendmentEditErrors(row: LcAmendment, values: LcAmendmentEditValues) {
  const errors: string[] = []
  if (!values.reason.trim()) errors.push(isCorrectionEntry(row) ? "Say what was entered wrongly." : "Give the reason for the amendment.")
  if (!isCorrectionEntry(row) && values.date && values.date > todayValue()) errors.push("The amendment date cannot be in the future.")
  return errors
}

/** The body of PUT /{id}/amendments/{amendmentId} (the whole row: a notice left out is removed). */
export function amendmentEditBody(row: LcAmendment, values: LcAmendmentEditValues) {
  const correction = isCorrectionEntry(row)
  return {
    reason: values.reason.trim(),
    amendmentDate: correction ? null : values.date || null,
    fileAttachmentId: correction ? null : (values.file?.id ?? null),
  }
}

export type ExportLcLine = {
  id?: string | null
  jobId: string
  jobNo?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  quantity: number
  unitPrice: number
  amount: number
  remarks?: string | null
  orderQty?: number
  defaultUnitPrice?: number
  deliveryDate?: string | null
  invoicedQty?: number
  invoicedAmount?: number
}

export type ExportLcRecord = {
  id: string
  elcSerial?: number | null
  elcNo?: string | null
  contractType: ContractType
  lcNo: string
  lcDate: string
  buyerId: string
  buyerName?: string | null
  currencyId: string
  currencyCode?: string | null
  currencyName?: string | null
  lcValue: number
  tolerancePercent: number
  expiryDate?: string | null
  expiryPlace?: string | null
  lastShipmentDate?: string | null
  /** A bank of the Bank screen; the name is display only. */
  issuingBankId?: string | null
  issuingBankName?: string | null
  /** A bank of the Bank screen; the name is display only. */
  advisingBankId?: string | null
  advisingBankName?: string | null
  /** A bank of the Bank screen; the name is display only. */
  lienBankId?: string | null
  lienBankName?: string | null
  paymentTermId?: string | null
  paymentTermName?: string | null
  deliveryTermId?: string | null
  deliveryTermName?: string | null
  shipModeId?: string | null
  shipModeName?: string | null
  portOfLoadingId?: string | null
  portOfLoadingName?: string | null
  portOfDischargeId?: string | null
  portOfDischargeName?: string | null
  partialShipmentAllowed: boolean
  transshipmentAllowed: boolean
  btbLimitPercent: number
  remarks?: string | null
  status?: ExportLcStatus | null
  openedDate?: string | null
  closedDate?: string | null
  cancelledDate?: string | null
  cancelReason?: string | null
  amendmentNo: number
  lastAmendmentDate?: string | null
  totalQuantity: number
  linesAmount: number
  maxAmount: number
  btbLimitAmount: number
  btbUsedAmount: number
  btbBalanceAmount: number
  btbLcCount: number
  invoicedAmount: number
  invoicedQuantity: number
  balanceAmount: number
  invoiceCount: number
  /** Realised: buyer receipts on the commercial invoices that picked this L/C. */
  receivedAmount?: number | null
  jobNos?: string | null
  poNos?: string | null
  styleNos?: string | null
  details: ExportLcLine[]
  amendments: LcAmendment[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** A row of the Add PO lines picker (GET /po-lines): a job + PO + style with its order and the L/C that holds it. */
export type ExportLcPoLine = {
  jobId: string
  jobNo?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  orderQty: number
  unitPrice: number
  orderAmount: number
  deliveryDate?: string | null
  otherExportLcId?: string | null
  otherLcNo?: string | null
}

/** ExportLcParams (the "to" days are inclusive). */
export type ExportLcFilterValues = {
  lcNo: string
  contractType: string
  buyerId: string
  poNo: string
  styleId: string
  status: string
  fromLcDate: string
  toLcDate: string
  fromExpiryDate: string
  toExpiryDate: string
}

export const EMPTY_FILTERS: ExportLcFilterValues = {
  lcNo: "",
  contractType: "",
  buyerId: "",
  poNo: "",
  styleId: "",
  status: "",
  fromLcDate: "",
  toLcDate: "",
  fromExpiryDate: "",
  toExpiryDate: "",
}

export type ExportLcLineValues = {
  key: string
  jobId: string
  jobNo: string
  poId: string
  poNo: string
  styleId: string
  styleNo: string
  orderQty: number
  defaultUnitPrice: number
  deliveryDate: string
  invoicedQty: number
  quantity: string
  unitPrice: string
  remarks: string
}

export type ExportLcFormValues = {
  contractType: ContractType
  lcNo: string
  lcDate: string
  buyer: AppComboboxOption | null
  currency: AppComboboxOption | null
  lcValue: string
  tolerancePercent: string
  expiryDate: string
  expiryPlace: string
  lastShipmentDate: string
  btbLimitPercent: string
  issuingBank: AppComboboxOption | null
  advisingBank: AppComboboxOption | null
  lienBank: AppComboboxOption | null
  paymentTerm: AppComboboxOption | null
  deliveryTerm: AppComboboxOption | null
  shipMode: AppComboboxOption | null
  portOfLoading: AppComboboxOption | null
  portOfDischarge: AppComboboxOption | null
  partialShipmentAllowed: boolean
  transshipmentAllowed: boolean
  remarks: string
  lines: ExportLcLineValues[]
} & LcAmendmentFormFields

/** What the form shows of the stored L/C (read only). */
export type ExportLcFormInfo = {
  id: string
  elcNo: string
  status: ExportLcStatus
  openedDate: string
  closedDate: string
  cancelledDate: string
  cancelReason: string
  amendmentNo: number
  btbUsedAmount: number
  btbLcCount: number
  invoicedAmount: number
  invoicedQuantity: number
  invoiceCount: number
  receivedAmount: number
  amendments: LcAmendment[]
}

export type ExportLcAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export function lineKey(line: Pick<ExportLcLine, "jobId" | "poId" | "styleId">) {
  return [line.jobId, line.poId, line.styleId].join("|")
}

export function parseNumber(value: string) {
  const text = value.trim()
  if (!text) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

const known = (value: number | null) => (value == null || Number.isNaN(value) ? null : value)
export const round2 = (value: number) => Math.round(value * 100) / 100

/** quantity x unit price, two decimals (as the API works it out). */
export function lineAmount(line: Pick<ExportLcLineValues, "quantity" | "unitPrice">) {
  return round2((known(parseNumber(line.quantity)) ?? 0) * (known(parseNumber(line.unitPrice)) ?? 0))
}

export function lcTotals(values: Pick<ExportLcFormValues, "lines" | "lcValue" | "tolerancePercent" | "btbLimitPercent">) {
  const quantity = values.lines.reduce((sum, line) => sum + (known(parseNumber(line.quantity)) ?? 0), 0)
  const amount = round2(values.lines.reduce((sum, line) => sum + lineAmount(line), 0))
  const value = known(parseNumber(values.lcValue)) ?? 0
  const tolerance = known(parseNumber(values.tolerancePercent)) ?? 0
  const btbPercent = known(parseNumber(values.btbLimitPercent)) ?? 0
  return {
    quantity,
    amount,
    value,
    max: round2(value * (1 + tolerance / 100)),
    btbLimit: round2((value * btbPercent) / 100),
  }
}

export function formatPrice(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "-"
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })
}

let rowCounter = 0
export function newKey(prefix: string) {
  rowCounter += 1
  return `${prefix}-${rowCounter}`
}

export function emptyFormValues(): ExportLcFormValues {
  return {
    contractType: "LC",
    lcNo: "",
    lcDate: todayValue(),
    buyer: null,
    currency: null,
    lcValue: "",
    tolerancePercent: "",
    expiryDate: "",
    expiryPlace: "",
    lastShipmentDate: "",
    btbLimitPercent: "75",
    issuingBank: null,
    advisingBank: null,
    lienBank: null,
    paymentTerm: null,
    deliveryTerm: null,
    shipMode: null,
    portOfLoading: null,
    portOfDischarge: null,
    partialShipmentAllowed: true,
    transshipmentAllowed: false,
    remarks: "",
    ...emptyAmendmentFields(),
    lines: [],
  }
}

export const option = (id?: string | null, label?: string | null) => (id ? { value: id, label: label || id } : null)
const numberText = (value?: number | null) => (value == null ? "" : String(value))

export function poLineToValues(line: ExportLcPoLine): ExportLcLineValues {
  return {
    key: lineKey(line),
    jobId: line.jobId,
    jobNo: line.jobNo ?? "",
    poId: line.poId,
    poNo: line.poNo ?? "",
    styleId: line.styleId,
    styleNo: line.styleNo ?? "",
    orderQty: line.orderQty ?? 0,
    defaultUnitPrice: line.unitPrice ?? 0,
    deliveryDate: dayOf(line.deliveryDate),
    invoicedQty: 0,
    quantity: numberText(line.orderQty),
    unitPrice: numberText(line.unitPrice),
    remarks: "",
  }
}

export function recordToFormValues(record: ExportLcRecord): ExportLcFormValues {
  return {
    contractType: record.contractType === "SALES_CONTRACT" ? "SALES_CONTRACT" : "LC",
    lcNo: record.lcNo ?? "",
    lcDate: dayOf(record.lcDate) || todayValue(),
    buyer: option(record.buyerId, record.buyerName),
    currency: option(record.currencyId, record.currencyName || record.currencyCode),
    lcValue: numberText(record.lcValue),
    tolerancePercent: record.tolerancePercent != null ? String(record.tolerancePercent) : "",
    expiryDate: dayOf(record.expiryDate),
    expiryPlace: record.expiryPlace ?? "",
    lastShipmentDate: dayOf(record.lastShipmentDate),
    btbLimitPercent: numberText(record.btbLimitPercent),
    issuingBank: option(record.issuingBankId, record.issuingBankName),
    advisingBank: option(record.advisingBankId, record.advisingBankName),
    lienBank: option(record.lienBankId, record.lienBankName),
    paymentTerm: option(record.paymentTermId, record.paymentTermName),
    deliveryTerm: option(record.deliveryTermId, record.deliveryTermName),
    shipMode: option(record.shipModeId, record.shipModeName),
    portOfLoading: option(record.portOfLoadingId, record.portOfLoadingName),
    portOfDischarge: option(record.portOfDischargeId, record.portOfDischargeName),
    partialShipmentAllowed: record.partialShipmentAllowed !== false,
    transshipmentAllowed: Boolean(record.transshipmentAllowed),
    remarks: record.remarks ?? "",
    ...emptyAmendmentFields(),
    lines: (record.details ?? []).map((line) => ({
      key: lineKey(line),
      jobId: line.jobId,
      jobNo: line.jobNo ?? "",
      poId: line.poId,
      poNo: line.poNo ?? "",
      styleId: line.styleId,
      styleNo: line.styleNo ?? "",
      orderQty: line.orderQty ?? 0,
      defaultUnitPrice: line.defaultUnitPrice ?? 0,
      deliveryDate: dayOf(line.deliveryDate),
      invoicedQty: line.invoicedQty ?? 0,
      quantity: numberText(line.quantity),
      unitPrice: numberText(line.unitPrice),
      remarks: line.remarks ?? "",
    })),
  }
}

export function recordToFormInfo(record: ExportLcRecord): ExportLcFormInfo {
  return {
    id: record.id,
    elcNo: record.elcNo ?? "",
    status: (record.status as ExportLcStatus) || "DRAFT",
    openedDate: dayOf(record.openedDate),
    closedDate: dayOf(record.closedDate),
    cancelledDate: dayOf(record.cancelledDate),
    cancelReason: record.cancelReason ?? "",
    amendmentNo: record.amendmentNo ?? 0,
    btbUsedAmount: record.btbUsedAmount ?? 0,
    btbLcCount: record.btbLcCount ?? 0,
    invoicedAmount: record.invoicedAmount ?? 0,
    invoicedQuantity: record.invoicedQuantity ?? 0,
    invoiceCount: record.invoiceCount ?? 0,
    receivedAmount: record.receivedAmount ?? 0,
    amendments: record.amendments ?? [],
  }
}

function percentProblem(value: string, label: string, errors: string[]) {
  const parsed = parseNumber(value)
  if (parsed != null && (Number.isNaN(parsed) || parsed < 0 || parsed > 100)) errors.push(`${label} must be from 0 to 100.`)
}

/** What the form must have before it is sent; the API checks it all again. */
export function formErrors(values: ExportLcFormValues, amending: boolean) {
  const errors: string[] = []
  if (!values.lcNo.trim()) errors.push("L/C / contract no. is required.")
  if (!values.lcDate) errors.push("L/C date is required.")
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.currency) errors.push("Currency is required.")
  const value = parseNumber(values.lcValue)
  if (value == null || Number.isNaN(value) || value <= 0) errors.push("L/C value must be more than 0.")
  percentProblem(values.tolerancePercent, "Tolerance %", errors)
  percentProblem(values.btbLimitPercent, "BTB limit %", errors)
  if (values.expiryDate && values.expiryDate < values.lcDate) errors.push("The expiry date cannot be before the L/C date.")
  if (values.lastShipmentDate && values.expiryDate && values.lastShipmentDate > values.expiryDate) {
    errors.push("The last shipment date cannot be after the expiry date.")
  }
  values.lines.forEach((line) => {
    const label = [line.jobNo, line.poNo, line.styleNo].filter(Boolean).join(" / ")
    const quantity = parseNumber(line.quantity)
    if (quantity == null || Number.isNaN(quantity) || quantity <= 0) errors.push(`${label}: the quantity must be more than 0.`)
    const price = parseNumber(line.unitPrice)
    if (price == null || Number.isNaN(price) || price < 0) errors.push(`${label}: the unit price must be a number from 0.`)
  })
  const totals = lcTotals(values)
  if (totals.amount > totals.max) errors.push(`The PO lines come to more than the L/C value with its tolerance (${totals.max.toFixed(2)}).`)
  const amendmentError = amendmentFormError(values, amending, "open")
  if (amendmentError) errors.push(amendmentError)
  return errors
}

/** The body of POST / and PUT /{id} (ExportLcDto); the number, status and totals are the server's. */
export function buildExportLcPayload(values: ExportLcFormValues, amending: boolean) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  return {
    contractType: values.contractType,
    lcNo: values.lcNo.trim(),
    lcDate: values.lcDate,
    buyerId: values.buyer?.value ?? null,
    currencyId: values.currency?.value ?? null,
    lcValue: known(parseNumber(values.lcValue)) ?? 0,
    tolerancePercent: known(parseNumber(values.tolerancePercent)) ?? 0,
    expiryDate: values.expiryDate || null,
    expiryPlace: optional(values.expiryPlace),
    lastShipmentDate: values.lastShipmentDate || null,
    btbLimitPercent: known(parseNumber(values.btbLimitPercent)) ?? 0,
    issuingBankId: values.issuingBank?.value ?? null,
    advisingBankId: values.advisingBank?.value ?? null,
    lienBankId: values.lienBank?.value ?? null,
    paymentTermId: values.paymentTerm?.value ?? null,
    deliveryTermId: values.deliveryTerm?.value ?? null,
    shipModeId: values.shipMode?.value ?? null,
    portOfLoadingId: values.portOfLoading?.value ?? null,
    portOfDischargeId: values.portOfDischarge?.value ?? null,
    partialShipmentAllowed: values.partialShipmentAllowed,
    transshipmentAllowed: values.transshipmentAllowed,
    remarks: optional(values.remarks),
    ...amendmentPayload(values, amending),
    details: values.lines.map((line) => ({
      jobId: line.jobId,
      poId: line.poId,
      styleId: line.styleId,
      quantity: known(parseNumber(line.quantity)) ?? 0,
      unitPrice: known(parseNumber(line.unitPrice)) ?? 0,
      remarks: optional(line.remarks),
    })),
  }
}

export function lcLabel(record?: Pick<ExportLcRecord, "lcNo" | "elcNo"> | null) {
  return record?.lcNo?.trim() || record?.elcNo?.trim() || "this export L/C"
}
