// Back to Back LCs (backlog M-16): an L/C opened to a supplier against an export L/C for some of the supplier's PIs, as
// the O2S routes under /merchandising/back-to-back-lc answer and take them (BackToBackLcDto, BackToBackLcDetailsDto,
// BackToBackLcPiOptionDto). Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import {
  amendmentFormError,
  amendmentPayload,
  emptyAmendmentFields,
  option,
  parseNumber,
  round2,
  type LcAmendment,
  type LcAmendmentFormFields,
} from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatMoney, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"
export type { LcAmendment } from "@/features/merchandising/export-lcs/export-lc.types"

export type BackToBackLcStatus = "DRAFT" | "OPENED" | "CLOSED" | "CANCELLED"

export const BTB_STATUS_LABELS: Record<BackToBackLcStatus, string> = {
  DRAFT: "Draft",
  OPENED: "Opened",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
}

export type BackToBackLcPi = {
  id?: string | null
  proformaInvoiceId: string
  amount: number
  piNo?: string | null
  supplierPiNo?: string | null
  piDate?: string | null
  totalQuantity: number
  woNos?: string | null
  jobNos?: string | null
}

export type BackToBackLcRecord = {
  id: string
  btbSerial?: number | null
  btbNo?: string | null
  exportLcId: string
  supplierId: string
  exportLcNo?: string | null
  exportElcNo?: string | null
  exportLcStatus?: string | null
  buyerId?: string | null
  buyerName?: string | null
  supplierName?: string | null
  lcNo?: string | null
  lcDate?: string | null
  applicationDate: string
  currencyId?: string | null
  currencyCode?: string | null
  currencyName?: string | null
  lcValue: number
  tolerancePercent: number
  tenorDays: number
  expiryDate?: string | null
  lastShipmentDate?: string | null
  /** A bank of the Bank screen; the name is display only. */
  issuingBankId?: string | null
  issuingBankName?: string | null
  /** A bank of the Bank screen; the name is display only. */
  advisingBankId?: string | null
  advisingBankName?: string | null
  remarks?: string | null
  status?: BackToBackLcStatus | null
  openedDate?: string | null
  closedDate?: string | null
  cancelledDate?: string | null
  cancelReason?: string | null
  amendmentNo: number
  lastAmendmentDate?: string | null
  exportLcValue: number
  btbLimitAmount: number
  otherBtbAmount: number
  availableAmount: number
  /** Supplier payments on its PIs (BTB_LC_MATURITY and others). */
  paidAmount?: number | null
  piNos?: string | null
  details: BackToBackLcPi[]
  amendments: LcAmendment[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** A row of the Add PIs picker (GET /pi-options): a PI of the supplier in the export L/C's currency, on no other live L/C. */
export type BackToBackLcPiOption = {
  id: string
  piNo?: string | null
  supplierPiNo?: string | null
  piDate?: string | null
  currencyCode?: string | null
  totalQuantity: number
  totalAmount: number
  woNos?: string | null
  jobNos?: string | null
}

/** BackToBackLcParams (the "to" days are inclusive). */
export type BackToBackLcFilterValues = {
  lcNo: string
  exportLcNo: string
  supplierId: string
  buyerId: string
  piNo: string
  status: string
  fromApplicationDate: string
  toApplicationDate: string
  fromExpiryDate: string
  toExpiryDate: string
}

export const EMPTY_FILTERS: BackToBackLcFilterValues = {
  lcNo: "",
  exportLcNo: "",
  supplierId: "",
  buyerId: "",
  piNo: "",
  status: "",
  fromApplicationDate: "",
  toApplicationDate: "",
  fromExpiryDate: "",
  toExpiryDate: "",
}

export type BtbPiValues = {
  key: string
  piNo: string
  supplierPiNo: string
  piDate: string
  totalQuantity: number
  amount: number
  woNos: string
  jobNos: string
}

export type BackToBackLcFormValues = {
  exportLc: AppComboboxOption | null
  supplier: AppComboboxOption | null
  applicationDate: string
  lcNo: string
  lcDate: string
  tolerancePercent: string
  tenorDays: string
  expiryDate: string
  lastShipmentDate: string
  issuingBank: AppComboboxOption | null
  advisingBank: AppComboboxOption | null
  remarks: string
  pis: BtbPiValues[]
} & LcAmendmentFormFields

/** The export L/C's figures the limit card shows: from the stored L/C, or read when a new one picks its export L/C. */
export type BtbLimit = {
  exportLcValue: number
  btbLimitAmount: number
  otherBtbAmount: number
  currencyCode: string
  buyerName: string
  exportLcStatus: string
}

/** What the form shows of the stored L/C (read only). */
export type BackToBackLcFormInfo = {
  id: string
  btbNo: string
  status: BackToBackLcStatus
  openedDate: string
  closedDate: string
  cancelledDate: string
  cancelReason: string
  amendmentNo: number
  amendments: LcAmendment[]
  paidAmount: number
}

export type BackToBackLcAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

const known = (value: number | null) => (value == null || Number.isNaN(value) ? null : value)

/** The L/C's value: its PIs' total. */
export const btbValue = (values: Pick<BackToBackLcFormValues, "pis">) => round2(values.pis.reduce((sum, pi) => sum + pi.amount, 0))

export function emptyFormValues(): BackToBackLcFormValues {
  return {
    exportLc: null,
    supplier: null,
    applicationDate: todayValue(),
    lcNo: "",
    lcDate: "",
    tolerancePercent: "",
    tenorDays: "",
    expiryDate: "",
    lastShipmentDate: "",
    issuingBank: null,
    advisingBank: null,
    remarks: "",
    ...emptyAmendmentFields(),
    pis: [],
  }
}

export function piOptionToValues(pi: BackToBackLcPiOption): BtbPiValues {
  return {
    key: pi.id,
    piNo: pi.piNo ?? "",
    supplierPiNo: pi.supplierPiNo ?? "",
    piDate: dayOf(pi.piDate),
    totalQuantity: pi.totalQuantity ?? 0,
    amount: pi.totalAmount ?? 0,
    woNos: pi.woNos ?? "",
    jobNos: pi.jobNos ?? "",
  }
}

export function recordToFormValues(record: BackToBackLcRecord): BackToBackLcFormValues {
  return {
    exportLc: option(record.exportLcId, record.exportLcNo || record.exportElcNo),
    supplier: option(record.supplierId, record.supplierName),
    applicationDate: dayOf(record.applicationDate) || todayValue(),
    lcNo: record.lcNo ?? "",
    lcDate: dayOf(record.lcDate),
    tolerancePercent: record.tolerancePercent != null ? String(record.tolerancePercent) : "",
    tenorDays: record.tenorDays ? String(record.tenorDays) : "",
    expiryDate: dayOf(record.expiryDate),
    lastShipmentDate: dayOf(record.lastShipmentDate),
    issuingBank: option(record.issuingBankId, record.issuingBankName),
    advisingBank: option(record.advisingBankId, record.advisingBankName),
    remarks: record.remarks ?? "",
    ...emptyAmendmentFields(),
    pis: (record.details ?? []).map((pi) => ({
      key: pi.proformaInvoiceId,
      piNo: pi.piNo ?? "",
      supplierPiNo: pi.supplierPiNo ?? "",
      piDate: dayOf(pi.piDate),
      totalQuantity: pi.totalQuantity ?? 0,
      amount: pi.amount ?? 0,
      woNos: pi.woNos ?? "",
      jobNos: pi.jobNos ?? "",
    })),
  }
}

export function recordToFormInfo(record: BackToBackLcRecord): BackToBackLcFormInfo {
  return {
    id: record.id,
    btbNo: record.btbNo ?? "",
    status: (record.status as BackToBackLcStatus) || "DRAFT",
    openedDate: dayOf(record.openedDate),
    closedDate: dayOf(record.closedDate),
    cancelledDate: dayOf(record.cancelledDate),
    cancelReason: record.cancelReason ?? "",
    amendmentNo: record.amendmentNo ?? 0,
    amendments: record.amendments ?? [],
    paidAmount: record.paidAmount ?? 0,
  }
}

export function recordToLimit(record: BackToBackLcRecord): BtbLimit {
  return {
    exportLcValue: record.exportLcValue ?? 0,
    btbLimitAmount: record.btbLimitAmount ?? 0,
    otherBtbAmount: record.otherBtbAmount ?? 0,
    currencyCode: record.currencyCode ?? "",
    buyerName: record.buyerName ?? "",
    exportLcStatus: record.exportLcStatus ?? "",
  }
}

function wholeNumber(value: string, label: string, max: number, errors: string[]) {
  const parsed = parseNumber(value)
  if (parsed != null && (Number.isNaN(parsed) || parsed < 0 || parsed > max || !Number.isInteger(parsed))) {
    errors.push(`${label} must be a whole number from 0 to ${max}.`)
  }
}

/** What the form must have before it is sent; the API checks it all again (the limit too). */
export function formErrors(values: BackToBackLcFormValues, amending: boolean, limit: BtbLimit | null) {
  const errors: string[] = []
  if (!values.exportLc) errors.push("Export L/C is required.")
  if (!values.supplier) errors.push("Supplier is required.")
  if (!values.applicationDate) errors.push("Application date is required.")
  if (values.lcDate && values.lcDate < values.applicationDate) errors.push("The L/C date cannot be before the application date.")
  const tolerance = parseNumber(values.tolerancePercent)
  if (tolerance != null && (Number.isNaN(tolerance) || tolerance < 0 || tolerance > 100)) errors.push("Tolerance % must be from 0 to 100.")
  wholeNumber(values.tenorDays, "Tenor (days)", 720, errors)
  const from = values.lcDate || values.applicationDate
  if (values.expiryDate && values.expiryDate < from) errors.push("The expiry date cannot be before the L/C date.")
  if (values.lastShipmentDate && values.expiryDate && values.lastShipmentDate > values.expiryDate) {
    errors.push("The last shipment date cannot be after the expiry date.")
  }
  if (values.pis.length === 0) errors.push("Add the proforma invoices the L/C is opened for.")
  if (limit && btbValue(values) > round2(limit.btbLimitAmount - limit.otherBtbAmount)) {
    errors.push(`The PIs come to more than the export L/C's back to back limit allows (${round2(limit.btbLimitAmount - limit.otherBtbAmount).toFixed(2)} left).`)
  }
  const amendmentError = amendmentFormError(values, amending, "opened")
  if (amendmentError) errors.push(amendmentError)
  return errors
}

/** The body of POST / and PUT /{id} (BackToBackLcDto); the number, value, currency and status are the server's. */
export function buildBackToBackLcPayload(values: BackToBackLcFormValues, amending: boolean) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  return {
    exportLcId: values.exportLc?.value ?? null,
    supplierId: values.supplier?.value ?? null,
    applicationDate: values.applicationDate,
    lcNo: optional(values.lcNo),
    lcDate: values.lcDate || null,
    tolerancePercent: known(parseNumber(values.tolerancePercent)) ?? 0,
    tenorDays: known(parseNumber(values.tenorDays)) ?? 0,
    expiryDate: values.expiryDate || null,
    lastShipmentDate: values.lastShipmentDate || null,
    issuingBankId: values.issuingBank?.value ?? null,
    advisingBankId: values.advisingBank?.value ?? null,
    remarks: optional(values.remarks),
    ...amendmentPayload(values, amending),
    details: values.pis.map((pi) => ({ proformaInvoiceId: pi.key })),
  }
}

export function btbLabel(record?: Pick<BackToBackLcRecord, "lcNo" | "btbNo"> | null) {
  return record?.lcNo?.trim() || record?.btbNo?.trim() || "this back to back L/C"
}
