// Claims & discounts (backlog M-18): a buyer's claim, chargeback or discount, as the O2S routes under /merchandising/claim
// answer and take them (ClaimDto, ClaimRecoveryDto, ClaimDecisionDto). OPEN -> agreed (an amount accepted, part of it on the
// factory) or rejected; the buyer settles an agreed claim by a deduction on a Buyer Receipt line, the factory's share is
// recovered from the supplier. Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { round2 } from "@/features/merchandising/export-lcs/export-lc.types"
export { dayOf, formatDay, formatMoney, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type ClaimStatus = "OPEN" | "AGREED" | "REJECTED"

export const CLAIM_TYPES: { value: string; label: string }[] = [
  { value: "QUALITY", label: "Quality claim" },
  { value: "LATE_SHIPMENT", label: "Late shipment" },
  { value: "SHORT_SHIPMENT", label: "Short shipment" },
  { value: "AIR_FREIGHT", label: "Air freight" },
  { value: "DISCOUNT", label: "Discount" },
  { value: "OTHER", label: "Other" },
]

export const CLAIM_STATUSES: { value: ClaimStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "AGREED", label: "Agreed" },
  { value: "REJECTED", label: "Rejected" },
]

export const RECOVERY_METHODS: { value: string; label: string }[] = [
  { value: "DEBIT_NOTE", label: "Debit note" },
  { value: "PAYMENT_DEDUCTION", label: "Payment deduction" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "CASH", label: "Cash" },
]

const labelOf = (list: { value: string; label: string }[], value?: string | null) =>
  list.find((item) => item.value === value)?.label ?? (value || "-")

export const claimTypeLabel = (type?: string | null) => labelOf(CLAIM_TYPES, type)
export const claimStatusLabel = (status?: string | null) => labelOf(CLAIM_STATUSES, status)
export const recoveryMethodLabel = (method?: string | null) => labelOf(RECOVERY_METHODS, method)

export type ClaimRecovery = {
  id: string
  recoveryDate: string
  method: string
  reference?: string | null
  amount: number
  remarks?: string | null
  createdByName?: string | null
  createdDate?: string | null
}

export type ClaimRecord = {
  id: string
  claimSerial?: number | null
  claimNo?: string | null
  claimDate: string
  claimType: string
  buyerId: string
  buyerName?: string | null
  currencyId: string
  currencyCode?: string | null
  commercialInvoiceId?: string | null
  invoiceNo?: string | null
  shipmentId?: string | null
  shipmentNo?: string | null
  qualityInspectionId?: string | null
  inspectionNo?: string | null
  supplierId?: string | null
  supplierName?: string | null
  description: string
  buyerReference?: string | null
  claimedAmount: number
  remarks?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  status?: string | null
  agreedAmount: number
  factoryShareAmount: number
  decidedDate?: string | null
  decidedByName?: string | null
  decisionNote?: string | null
  settledAmount: number
  balanceAmount: number
  receiptNos?: string | null
  recoveredAmount: number
  recoveryBalanceAmount: number
  recoveries: ClaimRecovery[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** ClaimParams (the "to" day is inclusive; outstandingOnly "true" or ""). */
export type ClaimFilterValues = {
  claimNo: string
  claimType: string
  status: string
  buyerId: string
  supplierId: string
  outstandingOnly: string
  fromClaimDate: string
  toClaimDate: string
}

export const EMPTY_FILTERS: ClaimFilterValues = {
  claimNo: "",
  claimType: "",
  status: "",
  buyerId: "",
  supplierId: "",
  outstandingOnly: "",
  fromClaimDate: "",
  toClaimDate: "",
}

export type AttachedFile = { id: string; name: string }

export type ClaimFormValues = {
  claimDate: string
  claimType: string
  buyer: AppComboboxOption | null
  currency: AppComboboxOption | null
  invoice: AppComboboxOption | null
  shipment: AppComboboxOption | null
  inspection: AppComboboxOption | null
  supplier: AppComboboxOption | null
  description: string
  buyerReference: string
  claimedAmount: string
  remarks: string
  file: AttachedFile | null
}

/** What the form shows of the stored claim (read only): the decision and what was settled / recovered. */
export type ClaimFormInfo = {
  id: string
  claimNo: string
  status: string
  currencyCode: string
  claimedAmount: number
  agreedAmount: number
  factoryShareAmount: number
  supplierId: string
  supplierName: string
  decidedDate: string
  decidedByName: string
  decisionNote: string
  settledAmount: number
  balanceAmount: number
  receiptNos: string
  recoveredAmount: number
  recoveryBalanceAmount: number
  recoveries: ClaimRecovery[]
}

export const MAX_AMOUNT = 10_000_000_000

export function emptyFormValues(): ClaimFormValues {
  return {
    claimDate: todayValue(),
    claimType: "QUALITY",
    buyer: null,
    currency: null,
    invoice: null,
    shipment: null,
    inspection: null,
    supplier: null,
    description: "",
    buyerReference: "",
    claimedAmount: "",
    remarks: "",
    file: null,
  }
}

export function recordToFormValues(record: ClaimRecord): ClaimFormValues {
  return {
    claimDate: dayOf(record.claimDate),
    claimType: record.claimType || "QUALITY",
    buyer: option(record.buyerId, record.buyerName),
    currency: option(record.currencyId, record.currencyCode),
    invoice: option(record.commercialInvoiceId, record.invoiceNo),
    shipment: option(record.shipmentId, record.shipmentNo),
    inspection: option(record.qualityInspectionId, record.inspectionNo),
    supplier: option(record.supplierId, record.supplierName),
    description: record.description ?? "",
    buyerReference: record.buyerReference ?? "",
    claimedAmount: record.claimedAmount ? String(record.claimedAmount) : "",
    remarks: record.remarks ?? "",
    file: record.fileAttachmentId ? { id: record.fileAttachmentId, name: record.fileName || "attachment" } : null,
  }
}

export const recordToFormInfo = (record: ClaimRecord): ClaimFormInfo => ({
  id: record.id,
  claimNo: record.claimNo ?? "",
  status: record.status ?? "OPEN",
  currencyCode: record.currencyCode ?? "",
  claimedAmount: record.claimedAmount ?? 0,
  agreedAmount: record.agreedAmount ?? 0,
  factoryShareAmount: record.factoryShareAmount ?? 0,
  supplierId: record.supplierId ?? "",
  supplierName: record.supplierName ?? "",
  decidedDate: dayOf(record.decidedDate),
  decidedByName: record.decidedByName ?? "",
  decisionNote: record.decisionNote ?? "",
  settledAmount: record.settledAmount ?? 0,
  balanceAmount: record.balanceAmount ?? 0,
  receiptNos: record.receiptNos ?? "",
  recoveredAmount: record.recoveredAmount ?? 0,
  recoveryBalanceAmount: record.recoveryBalanceAmount ?? 0,
  recoveries: record.recoveries ?? [],
})

/** An amount typed in: null when blank, NaN when it is not a number. */
export function amountOf(text: string) {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? value : round2(value)
}

/** The checks ClaimValidator makes that the form can make first. */
export function formErrors(values: ClaimFormValues) {
  const errors: string[] = []
  if (!values.claimDate) errors.push("Claim date is required.")
  else if (values.claimDate > todayValue()) errors.push("The claim date cannot be in the future.")
  if (!CLAIM_TYPES.some((type) => type.value === values.claimType)) errors.push("Pick the claim type.")
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.currency) errors.push("Currency is required.")
  if (!values.description.trim()) errors.push("Say what the buyer claims for.")
  const claimed = amountOf(values.claimedAmount)
  if (claimed == null) errors.push("Claimed amount is required.")
  else if (Number.isNaN(claimed) || claimed <= 0 || claimed > MAX_AMOUNT) errors.push("Claimed amount must be more than 0.")
  return errors
}

export function buildClaimPayload(values: ClaimFormValues) {
  return {
    claimDate: values.claimDate,
    claimType: values.claimType,
    buyerId: values.buyer?.value ?? null,
    currencyId: values.currency?.value ?? null,
    commercialInvoiceId: values.invoice?.value ?? null,
    shipmentId: values.shipment?.value ?? null,
    qualityInspectionId: values.inspection?.value ?? null,
    supplierId: values.supplier?.value ?? null,
    description: values.description.trim(),
    buyerReference: values.buyerReference.trim() || null,
    claimedAmount: amountOf(values.claimedAmount) ?? 0,
    remarks: values.remarks.trim() || null,
    fileAttachmentId: values.file?.id ?? null,
  }
}

export const claimLabel = (record?: Pick<ClaimRecord, "claimNo" | "buyerName"> | null) =>
  [record?.claimNo, record?.buyerName].filter(Boolean).join(" · ") || "This claim"

/** A link picker row: an invoice also names its shipment (filled in with it). */
export type ClaimLinkOption = { id: string; name: string; description?: string | null; shipmentId?: string | null; shipmentNo?: string | null }

/** The agree / reject / factory-share step's body. */
export type ClaimDecisionBody = {
  agreedAmount?: number | null
  factoryShareAmount?: number | null
  supplierId?: string | null
  date?: string | null
  note?: string | null
}

export type ClaimRecoveryBody = {
  recoveryDate: string
  method: string
  reference: string | null
  amount: number
  remarks: string | null
}
