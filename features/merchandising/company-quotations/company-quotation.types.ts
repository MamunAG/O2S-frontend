// Company Quotation (backlog M-09): one style sent to several companies for prices, as the O2S routes under
// /merchandising/company-quotation answer and take it (CompanyQuotationDto, CompanyQuotationOfferDto, ...SelectDto,
// ...CancelDto). Offers are reconciled by id, a supplier once. The comparison (rank, lowest, against the target, late,
// expired) is worked out by the API on every read and by the editor while typing. OPEN -> SELECTED (one offer chosen) or
// CANCELLED; reopened back to OPEN. A selected one feeds Order Placement. Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { newKey, option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { formatPrice } from "@/features/merchandising/export-lcs/export-lc.types"
export { dayOf, formatDay, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type CompanyQuotationStatus = "OPEN" | "SELECTED" | "CANCELLED"

export const QUOTATION_STATUSES: { value: CompanyQuotationStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "SELECTED", label: "Selected" },
  { value: "CANCELLED", label: "Cancelled" },
]

export const quotationStatusLabel = (status?: string | null) =>
  QUOTATION_STATUSES.find((item) => item.value === status)?.label ?? (status || "Open")

export type CompanyQuotationOffer = {
  id: string
  supplierId: string
  supplierName?: string | null
  supplierCode?: string | null
  offerDate: string
  fobPrice?: number | null
  cmPerDzn?: number | null
  leadTimeDays?: number | null
  offeredDeliveryDate?: string | null
  minOrderQty?: number | null
  validUntil?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  remarks?: string | null
  isSelected?: boolean
  vendorProfileId?: string | null
  vendorApprovalStatus?: string | null
  vendorRating?: number | null
  vendorComplianceStatus?: string | null
  vendorMonthlyCapacity?: number | null
  vendorProductCategories?: string | null
  vendorAuditSummary?: string | null
  isLowestFob?: boolean
  isLowestCm?: boolean
  fobVsTarget?: number | null
  cmVsTarget?: number | null
  rank?: number | null
  isLate?: boolean
  isExpired?: boolean
}

export type CompanyQuotationRecord = {
  id: string
  quotationSerial?: number | null
  quotationNo?: string | null
  requestDate: string
  responseDueDate?: string | null
  buyerId: string
  buyerName?: string | null
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  jobId?: string | null
  jobNo?: string | null
  currencyId: string
  currencyCode?: string | null
  quantity: number
  targetFob?: number | null
  targetCmPerDzn?: number | null
  deliveryDate?: string | null
  remarks?: string | null
  offers: CompanyQuotationOffer[]
  status?: string | null
  selectedDate?: string | null
  selectionNote?: string | null
  cancelledDate?: string | null
  cancelReason?: string | null
  offerCount: number
  lowestFob?: number | null
  lowestCmPerDzn?: number | null
  supplierNames?: string | null
  selectedOfferId?: string | null
  selectedSupplierId?: string | null
  selectedSupplierName?: string | null
  selectedFob?: number | null
  selectedCmPerDzn?: number | null
  isOverdue?: boolean
  orderPlacementCount: number
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** CompanyQuotationParams (the "to" day is inclusive; isOverdue "true" or ""). */
export type CompanyQuotationFilterValues = {
  quotationNo: string
  buyerId: string
  styleId: string
  supplierId: string
  status: string
  isOverdue: string
  fromRequestDate: string
  toRequestDate: string
}

export const EMPTY_FILTERS: CompanyQuotationFilterValues = {
  quotationNo: "",
  buyerId: "",
  styleId: "",
  supplierId: "",
  status: "",
  isOverdue: "",
  fromRequestDate: "",
  toRequestDate: "",
}

export type AttachedFile = { id: string; name: string }

/** What GET /vendor-summary answers (null when the company has no vendor profile). */
export type VendorSummary = {
  id: string
  supplierId: string
  approvalStatus?: string | null
  overallRating?: number | null
  complianceStatus?: string | null
  monthlyCapacity?: number | null
  leadTimeDays?: number | null
  productCategories?: string | null
  auditSummary?: string | null
  nextExpiryDate?: string | null
  nextExpiryItem?: string | null
}

/** The company's vendor profile as the offers grid shows it. */
export type OfferVendor = {
  profileId: string
  approvalStatus: string
  rating: number | null
  complianceStatus: string
  monthlyCapacity: number | null
  productCategories: string
  auditSummary: string
}

export const vendorFromSummary = (summary: VendorSummary | null): OfferVendor | null =>
  summary
    ? {
        profileId: summary.id,
        approvalStatus: summary.approvalStatus ?? "PENDING",
        rating: summary.overallRating ?? null,
        complianceStatus: summary.complianceStatus ?? "NONE",
        monthlyCapacity: summary.monthlyCapacity ?? null,
        productCategories: summary.productCategories ?? "",
        auditSummary: summary.auditSummary ?? "",
      }
    : null

export type OfferValues = {
  key: string
  id: string
  supplier: AppComboboxOption | null
  offerDate: string
  fobPrice: string
  cmPerDzn: string
  leadTimeDays: string
  offeredDeliveryDate: string
  minOrderQty: string
  validUntil: string
  file: AttachedFile | null
  remarks: string
  isSelected: boolean
  /** undefined = not looked up yet, null = no vendor profile. */
  vendor: OfferVendor | null | undefined
}

export type CompanyQuotationFormValues = {
  requestDate: string
  responseDueDate: string
  buyer: AppComboboxOption | null
  style: AppComboboxOption | null
  job: AppComboboxOption | null
  currency: AppComboboxOption | null
  quantity: string
  targetFob: string
  targetCmPerDzn: string
  deliveryDate: string
  remarks: string
  offers: OfferValues[]
}

/** What the form shows of the stored quotation (read only). */
export type CompanyQuotationFormInfo = {
  id: string
  quotationNo: string
  status: string
  selectedDate: string
  selectionNote: string
  cancelledDate: string
  cancelReason: string
  selectedSupplierName: string
  isOverdue: boolean
  orderPlacementCount: number
}

export function emptyOffer(): OfferValues {
  return {
    key: newKey("company-offer"),
    id: "",
    supplier: null,
    offerDate: todayValue(),
    fobPrice: "",
    cmPerDzn: "",
    leadTimeDays: "",
    offeredDeliveryDate: "",
    minOrderQty: "",
    validUntil: "",
    file: null,
    remarks: "",
    isSelected: false,
    vendor: undefined,
  }
}

export function emptyFormValues(): CompanyQuotationFormValues {
  return {
    requestDate: todayValue(),
    responseDueDate: "",
    buyer: null,
    style: null,
    job: null,
    currency: null,
    quantity: "",
    targetFob: "",
    targetCmPerDzn: "",
    deliveryDate: "",
    remarks: "",
    offers: [],
  }
}

const numberText = (value?: number | null) => (value == null ? "" : String(value))

function offerVendor(offer: CompanyQuotationOffer): OfferVendor | null {
  if (!offer.vendorProfileId) return null
  return {
    profileId: offer.vendorProfileId,
    approvalStatus: offer.vendorApprovalStatus ?? "PENDING",
    rating: offer.vendorRating ?? null,
    complianceStatus: offer.vendorComplianceStatus ?? "NONE",
    monthlyCapacity: offer.vendorMonthlyCapacity ?? null,
    productCategories: offer.vendorProductCategories ?? "",
    auditSummary: offer.vendorAuditSummary ?? "",
  }
}

export function recordToFormValues(record: CompanyQuotationRecord): CompanyQuotationFormValues {
  return {
    requestDate: dayOf(record.requestDate),
    responseDueDate: dayOf(record.responseDueDate),
    buyer: option(record.buyerId, record.buyerName),
    style: option(record.styleId, record.styleNo),
    job: option(record.jobId, record.jobNo),
    currency: option(record.currencyId, record.currencyCode),
    quantity: record.quantity ? String(record.quantity) : "",
    targetFob: numberText(record.targetFob),
    targetCmPerDzn: numberText(record.targetCmPerDzn),
    deliveryDate: dayOf(record.deliveryDate),
    remarks: record.remarks ?? "",
    offers: (record.offers ?? []).map((offer) => ({
      key: newKey("company-offer"),
      id: offer.id,
      supplier: option(offer.supplierId, offer.supplierName),
      offerDate: dayOf(offer.offerDate),
      fobPrice: numberText(offer.fobPrice),
      cmPerDzn: numberText(offer.cmPerDzn),
      leadTimeDays: numberText(offer.leadTimeDays),
      offeredDeliveryDate: dayOf(offer.offeredDeliveryDate),
      minOrderQty: numberText(offer.minOrderQty),
      validUntil: dayOf(offer.validUntil),
      file: offer.fileAttachmentId ? { id: offer.fileAttachmentId, name: offer.fileName || "attachment" } : null,
      remarks: offer.remarks ?? "",
      isSelected: Boolean(offer.isSelected),
      vendor: offerVendor(offer),
    })),
  }
}

export const recordToFormInfo = (record: CompanyQuotationRecord): CompanyQuotationFormInfo => ({
  id: record.id,
  quotationNo: record.quotationNo ?? "",
  status: record.status ?? "OPEN",
  selectedDate: dayOf(record.selectedDate),
  selectionNote: record.selectionNote ?? "",
  cancelledDate: dayOf(record.cancelledDate),
  cancelReason: record.cancelReason ?? "",
  selectedSupplierName: record.selectedSupplierName ?? "",
  isOverdue: Boolean(record.isOverdue),
  orderPlacementCount: record.orderPlacementCount ?? 0,
})

/** A number typed in, null when empty or not a number. */
export function known(text: string) {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? null : value
}

/** A row nobody typed anything into (left out of the save). */
export const isBlankOffer = (offer: OfferValues) =>
  !offer.id && !offer.supplier && !offer.fobPrice.trim() && !offer.cmPerDzn.trim() && !offer.remarks.trim() && !offer.file

export type OfferComparison = {
  rank: number | null
  isLowestFob: boolean
  isLowestCm: boolean
  fobVsTarget: number | null
  cmVsTarget: number | null
  isLate: boolean
  isExpired: boolean
}

/**
 * The comparison as CompanyQuotationRules.Fill works it out, from what is typed: rank by FOB when any offer gives one,
 * else by CM (ties share a rank); the lowest FOB / CM marked; offer minus target; a delivery after the wanted one; a
 * validity passed.
 */
export function compareOffers(values: Pick<CompanyQuotationFormValues, "offers" | "targetFob" | "targetCmPerDzn" | "deliveryDate">) {
  const today = todayValue()
  const fobs = values.offers.map((offer) => known(offer.fobPrice)).map((value) => (value != null && value > 0 ? value : null))
  const cms = values.offers.map((offer) => known(offer.cmPerDzn)).map((value) => (value != null && value > 0 ? value : null))
  const byFob = fobs.some((value) => value != null)
  const prices = byFob ? fobs : cms
  const lowestFob = Math.min(...fobs.filter((value): value is number => value != null))
  const lowestCm = Math.min(...cms.filter((value): value is number => value != null))
  const targetFob = known(values.targetFob)
  const targetCm = known(values.targetCmPerDzn)
  const result = new Map<string, OfferComparison>()
  values.offers.forEach((offer, index) => {
    const price = prices[index]
    const fob = fobs[index]
    const cm = cms[index]
    result.set(offer.key, {
      rank: price == null ? null : 1 + prices.filter((other) => other != null && other < price).length,
      isLowestFob: fob != null && fob === lowestFob,
      isLowestCm: cm != null && cm === lowestCm,
      fobVsTarget: fob != null && targetFob != null ? round2(fob - targetFob) : null,
      cmVsTarget: cm != null && targetCm != null ? round2(cm - targetCm) : null,
      isLate: Boolean(offer.offeredDeliveryDate && values.deliveryDate && offer.offeredDeliveryDate > values.deliveryDate),
      isExpired: Boolean(offer.validUntil && offer.validUntil < today),
    })
  })
  return result
}

/** The checks CompanyQuotationValidator makes that the form can make first. */
export function formErrors(values: CompanyQuotationFormValues) {
  const errors: string[] = []
  const today = todayValue()
  if (!values.requestDate) errors.push("Request date is required.")
  else if (values.requestDate > today) errors.push("The request date cannot be in the future.")
  if (values.responseDueDate && values.requestDate && values.responseDueDate < values.requestDate) errors.push("The response due date cannot be before the request date.")
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.style) errors.push("Style is required.")
  if (!values.currency) errors.push("Currency is required.")
  const quantity = parseNumber(values.quantity)
  if (quantity == null || Number.isNaN(quantity) || quantity <= 0 || !Number.isInteger(quantity)) errors.push("Quantity must be a whole number more than 0.")
  for (const [label, text] of [
    ["Target FOB", values.targetFob],
    ["Target CM / Dzn", values.targetCmPerDzn],
  ] as const) {
    const value = parseNumber(text)
    if (value != null && (Number.isNaN(value) || value < 0)) errors.push(`${label} cannot be negative.`)
  }
  const suppliers = new Set<string>()
  values.offers.filter((offer) => !isBlankOffer(offer)).forEach((offer, index) => {
    const at = `Offer ${index + 1}${offer.supplier ? ` (${offer.supplier.label})` : ""}`
    if (!offer.supplier) errors.push(`${at}: pick the company.`)
    else {
      if (suppliers.has(offer.supplier.value)) errors.push(`${at}: this company has another offer already.`)
      suppliers.add(offer.supplier.value)
    }
    if (!offer.offerDate) errors.push(`${at}: the offer date is required.`)
    else if (offer.offerDate > today) errors.push(`${at}: the offer date cannot be in the future.`)
    const fob = parseNumber(offer.fobPrice)
    const cm = parseNumber(offer.cmPerDzn)
    if ((fob != null && (Number.isNaN(fob) || fob < 0)) || (cm != null && (Number.isNaN(cm) || cm < 0))) errors.push(`${at}: prices cannot be negative.`)
    else if (!((fob ?? 0) > 0) && !((cm ?? 0) > 0)) errors.push(`${at}: give the FOB price, the CM per dozen, or both.`)
    for (const [label, text] of [
      ["lead time", offer.leadTimeDays],
      ["minimum order", offer.minOrderQty],
    ] as const) {
      const value = parseNumber(text)
      if (value != null && (Number.isNaN(value) || value < 0 || !Number.isInteger(value))) errors.push(`${at}: the ${label} must be a whole number, 0 or more.`)
    }
    if (offer.validUntil && offer.offerDate && offer.validUntil < offer.offerDate) errors.push(`${at}: valid until cannot be before the offer date.`)
  })
  return errors
}

const whole = (text: string) => {
  const value = known(text)
  return value == null ? null : Math.trunc(value)
}

export function buildCompanyQuotationPayload(values: CompanyQuotationFormValues) {
  return {
    requestDate: values.requestDate,
    responseDueDate: values.responseDueDate || null,
    buyerId: values.buyer?.value ?? null,
    styleId: values.style?.value ?? null,
    jobId: values.job?.value ?? null,
    currencyId: values.currency?.value ?? null,
    quantity: whole(values.quantity) ?? 0,
    targetFob: known(values.targetFob),
    targetCmPerDzn: known(values.targetCmPerDzn),
    deliveryDate: values.deliveryDate || null,
    remarks: values.remarks.trim() || null,
    offers: values.offers
      .filter((offer) => !isBlankOffer(offer))
      .map((offer) => ({
        id: offer.id || null,
        supplierId: offer.supplier?.value ?? null,
        offerDate: offer.offerDate,
        fobPrice: known(offer.fobPrice),
        cmPerDzn: known(offer.cmPerDzn),
        leadTimeDays: whole(offer.leadTimeDays),
        offeredDeliveryDate: offer.offeredDeliveryDate || null,
        minOrderQty: whole(offer.minOrderQty),
        validUntil: offer.validUntil || null,
        fileAttachmentId: offer.file?.id ?? null,
        remarks: offer.remarks.trim() || null,
      })),
  }
}

export const quotationLabel = (record?: Pick<CompanyQuotationRecord, "quotationNo" | "styleNo"> | null) =>
  [record?.quotationNo, record?.styleNo].filter(Boolean).join(" · ") || "This company quotation"

/** "Company - FOB 4.20 / CM 9.50" for a saved offer (the select dialog's options). */
export function offerLabel(offer: Pick<CompanyQuotationOffer, "supplierName" | "fobPrice" | "cmPerDzn">) {
  const prices = [offer.fobPrice ? `FOB ${offer.fobPrice}` : "", offer.cmPerDzn ? `CM ${offer.cmPerDzn}/dzn` : ""].filter(Boolean).join(" / ")
  return [offer.supplierName || "Company", prices].filter(Boolean).join(" - ")
}

/** The body of PUT /{id}/select. */
export type CompanyQuotationSelectBody = { offerId: string; date: string | null; note: string | null }
/** The body of PUT /{id}/cancel. */
export type CompanyQuotationCancelBody = { reason: string; date: string | null }
