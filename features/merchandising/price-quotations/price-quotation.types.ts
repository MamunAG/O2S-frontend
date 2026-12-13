// Price Quotation (backlog M-04): the prices offered to a buyer, as the O2S routes under /merchandising/price-quotation
// answer and take them (PriceQuotationDto, PriceQuotationDetailsDto, PriceQuotationRoundDto). A DRAFT is edited freely;
// sending it makes round 1, the buyer counters, a new offer makes the next round, and the buyer accepts (agreed prices,
// the enquiry WON) or rejects. Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { newKey, option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { formatPrice } from "@/features/merchandising/export-lcs/export-lc.types"
export { dayOf, formatDay, formatMoney, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type PriceQuotationStatus = "DRAFT" | "SENT" | "COUNTERED" | "ACCEPTED" | "REJECTED"

export const QUOTATION_STATUSES: { value: PriceQuotationStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft" },
  { value: "SENT", label: "Sent" },
  { value: "COUNTERED", label: "Countered" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "REJECTED", label: "Rejected" },
]

export const quotationStatusLabel = (status?: string | null) =>
  QUOTATION_STATUSES.find((item) => item.value === status)?.label ?? (status || "Draft")

/** SENT and COUNTERED: with the buyer, not decided yet. */
export const isOpenQuotation = (status?: string | null) => status === "SENT" || status === "COUNTERED"

export type PriceQuotationLine = {
  id: string
  buyerEnquiryDetailId?: string | null
  /** Read only: the enquiry line's style reference. */
  enquiryStyleRef?: string | null
  /** Empty on a line made from an enquiry line that has only a reference. */
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  description?: string | null
  quantity: number
  gmtCostingId?: string | null
  costingName?: string | null
  costPrice?: number | null
  marginPercent?: number | null
  targetPrice?: number | null
  quotedPrice: number
  agreedPrice?: number | null
  lastCounterPrice?: number | null
  remarks?: string | null
}

export type PriceQuotationRoundLine = {
  id?: string | null
  priceQuotationDetailId: string
  styleNo?: string | null
  offerPrice?: number | null
  counterPrice?: number | null
}

export type PriceQuotationRound = {
  id?: string | null
  roundNo: number
  offerDate?: string | null
  offerNote?: string | null
  counterDate?: string | null
  counterNote?: string | null
  counterReference?: string | null
  lines: PriceQuotationRoundLine[]
  createdByName?: string | null
  createdDate?: string | null
}

export type PriceQuotationRecord = {
  id: string
  quotationSerial?: number | null
  quotationNo?: string | null
  quotationDate: string
  buyerId: string
  buyerName?: string | null
  buyerEnquiryId?: string | null
  buyerEnquiryNo?: string | null
  currencyId: string
  currencyCode?: string | null
  validUntil?: string | null
  paymentTermId?: string | null
  paymentTermName?: string | null
  deliveryTermId?: string | null
  deliveryTermName?: string | null
  buyerReference?: string | null
  remarks?: string | null
  status?: string | null
  decisionDate?: string | null
  decisionNote?: string | null
  isExpired?: boolean
  roundCount: number
  lastOfferDate?: string | null
  lastCounterDate?: string | null
  lineCount: number
  totalQuantity: number
  quotedValue: number
  agreedValue?: number | null
  styleNos?: string | null
  jobNos?: string | null
  details: PriceQuotationLine[]
  rounds: PriceQuotationRound[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** PriceQuotationParams (the "to" day is inclusive; isExpired "true" or ""). */
export type PriceQuotationFilterValues = {
  quotationNo: string
  buyerId: string
  buyerEnquiryId: string
  status: string
  isExpired: string
  fromQuotationDate: string
  toQuotationDate: string
}

export const EMPTY_FILTERS: PriceQuotationFilterValues = {
  quotationNo: "",
  buyerId: "",
  buyerEnquiryId: "",
  status: "",
  isExpired: "",
  fromQuotationDate: "",
  toQuotationDate: "",
}

/** A costing of the style (costing-options), with its FOB per piece. */
export type CostingOption = AppComboboxOption & { costPrice?: number | null }

export type PriceQuotationLineValues = {
  key: string
  id: string
  buyerEnquiryDetailId: string
  enquiryStyleRef: string
  style: AppComboboxOption | null
  description: string
  quantity: string
  costing: CostingOption | null
  costPrice: string
  marginPercent: string
  targetPrice: string
  quotedPrice: string
  remarks: string
  /** Read only. */
  agreedPrice: number | null
  lastCounterPrice: number | null
}

export type PriceQuotationFormValues = {
  quotationDate: string
  buyer: AppComboboxOption | null
  currency: AppComboboxOption | null
  enquiry: AppComboboxOption | null
  validUntil: string
  paymentTerm: AppComboboxOption | null
  deliveryTerm: AppComboboxOption | null
  buyerReference: string
  remarks: string
  lines: PriceQuotationLineValues[]
}

/** What the form shows of the stored quotation (read only). */
export type PriceQuotationFormInfo = {
  id: string
  quotationNo: string
  quotationDate: string
  status: string
  decisionDate: string
  decisionNote: string
  isExpired: boolean
  roundCount: number
  lastOfferDate: string
  currencyCode: string
  quotedValue: number
  agreedValue: number | null
  jobNos: string
  buyerId: string
  buyerName: string
  details: PriceQuotationLine[]
  rounds: PriceQuotationRound[]
}

const numberText = (value?: number | null) => (value == null ? "" : String(value))

export function emptyLine(): PriceQuotationLineValues {
  return {
    key: newKey("quotation-line"),
    id: "",
    buyerEnquiryDetailId: "",
    enquiryStyleRef: "",
    style: null,
    description: "",
    quantity: "",
    costing: null,
    costPrice: "",
    marginPercent: "",
    targetPrice: "",
    quotedPrice: "",
    remarks: "",
    agreedPrice: null,
    lastCounterPrice: null,
  }
}

export function emptyFormValues(): PriceQuotationFormValues {
  return {
    quotationDate: todayValue(),
    buyer: null,
    currency: null,
    enquiry: null,
    validUntil: "",
    paymentTerm: null,
    deliveryTerm: null,
    buyerReference: "",
    remarks: "",
    lines: [emptyLine()],
  }
}

function lineValues(line: PriceQuotationLine): PriceQuotationLineValues {
  return {
    key: newKey("quotation-line"),
    id: line.id ?? "",
    buyerEnquiryDetailId: line.buyerEnquiryDetailId ?? "",
    enquiryStyleRef: line.enquiryStyleRef ?? "",
    style: option(line.styleId, line.styleNo),
    description: line.description ?? "",
    quantity: line.quantity ? String(line.quantity) : "",
    costing: line.gmtCostingId ? { value: line.gmtCostingId, label: line.costingName || "Costing", costPrice: line.costPrice } : null,
    costPrice: numberText(line.costPrice),
    marginPercent: numberText(line.marginPercent),
    targetPrice: numberText(line.targetPrice),
    // A new line (from an enquiry) has no price yet: 0 is shown as blank.
    quotedPrice: line.quotedPrice ? String(line.quotedPrice) : "",
    remarks: line.remarks ?? "",
    agreedPrice: line.agreedPrice ?? null,
    lastCounterPrice: line.lastCounterPrice ?? null,
  }
}

export function recordToFormValues(record: PriceQuotationRecord): PriceQuotationFormValues {
  return {
    quotationDate: dayOf(record.quotationDate) || todayValue(),
    buyer: option(record.buyerId, record.buyerName),
    currency: option(record.currencyId, record.currencyCode),
    enquiry: option(record.buyerEnquiryId, record.buyerEnquiryNo),
    validUntil: dayOf(record.validUntil),
    paymentTerm: option(record.paymentTermId, record.paymentTermName),
    deliveryTerm: option(record.deliveryTermId, record.deliveryTermName),
    buyerReference: record.buyerReference ?? "",
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map(lineValues),
  }
}

export const recordToFormInfo = (record: PriceQuotationRecord): PriceQuotationFormInfo => ({
  id: record.id,
  quotationNo: record.quotationNo ?? "",
  quotationDate: dayOf(record.quotationDate),
  status: record.status ?? "DRAFT",
  decisionDate: dayOf(record.decisionDate),
  decisionNote: record.decisionNote ?? "",
  isExpired: Boolean(record.isExpired),
  roundCount: record.roundCount ?? 0,
  lastOfferDate: dayOf(record.lastOfferDate),
  currencyCode: record.currencyCode ?? "",
  quotedValue: record.quotedValue ?? 0,
  agreedValue: record.agreedValue ?? null,
  jobNos: record.jobNos ?? "",
  buyerId: record.buyerId,
  buyerName: record.buyerName ?? "",
  details: record.details ?? [],
  rounds: record.rounds ?? [],
})

export const known = (text: string) => {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? null : value
}

/** The quoted price a cost and a margin give (cost x (1 + margin %)), or null. */
export function priceFromMargin(costPrice: string, marginPercent: string) {
  const cost = known(costPrice)
  const margin = known(marginPercent)
  return cost == null || margin == null || cost <= 0 ? null : round2(cost * (1 + margin / 100))
}

/** The margin a cost and a quoted price give, or null. */
export function marginFromPrice(costPrice: string, quotedPrice: string) {
  const cost = known(costPrice)
  const price = known(quotedPrice)
  return cost == null || price == null || cost <= 0 ? null : round2((price / cost - 1) * 100)
}

/** A line nobody typed anything into (left out of the save). */
export const isBlankLine = (line: PriceQuotationLineValues) =>
  !line.id && !line.buyerEnquiryDetailId && !line.style && !line.description.trim() && !line.quantity.trim() && !line.quotedPrice.trim()

export function quotationTotals(lines: PriceQuotationLineValues[]) {
  let quantity = 0
  let value = 0
  let agreed = 0
  let anyAgreed = false
  for (const line of lines) {
    const qty = known(line.quantity) ?? 0
    quantity += qty
    value += qty * (known(line.quotedPrice) ?? 0)
    if (line.agreedPrice != null) {
      agreed += qty * line.agreedPrice
      anyAgreed = true
    }
  }
  return { quantity, value: round2(value), agreed: anyAgreed ? round2(agreed) : null }
}

/** The checks PriceQuotationValidator makes that the form can make first. */
export function formErrors(values: PriceQuotationFormValues) {
  const errors: string[] = []
  if (!values.quotationDate) errors.push("Quotation date is required.")
  else if (values.quotationDate > todayValue()) errors.push("The quotation date cannot be in the future.")
  if (values.validUntil && values.quotationDate && values.validUntil < values.quotationDate) errors.push("Valid until cannot be before the quotation date.")
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.currency) errors.push("Currency is required.")
  const lines = values.lines.filter((line) => !isBlankLine(line))
  if (lines.length === 0) errors.push("Add at least one style line.")
  const styles = new Set<string>()
  lines.forEach((line, index) => {
    const at = `Line ${index + 1}`
    if (!line.style) {
      errors.push(line.enquiryStyleRef ? `${at}: pick the style for the buyer's reference ${line.enquiryStyleRef} (set it up on the Style page first).` : `${at}: pick a style.`)
    } else {
      if (styles.has(line.style.value)) errors.push(`${at}: style ${line.style.label} is on another line already.`)
      styles.add(line.style.value)
    }
    const qty = parseNumber(line.quantity)
    if (qty == null || Number.isNaN(qty) || qty <= 0 || !Number.isInteger(qty)) errors.push(`${at}: quantity must be a whole number more than 0.`)
    for (const [label, text] of [
      ["cost", line.costPrice],
      ["target price", line.targetPrice],
      ["quoted price", line.quotedPrice],
    ] as const) {
      const value = parseNumber(text)
      if (value != null && (Number.isNaN(value) || value < 0)) errors.push(`${at}: ${label} cannot be negative.`)
    }
    const margin = parseNumber(line.marginPercent)
    if (margin != null && (Number.isNaN(margin) || margin <= -100 || margin > 1000)) errors.push(`${at}: margin % must be between -100 and 1000.`)
  })
  return errors
}

export function buildPriceQuotationPayload(values: PriceQuotationFormValues) {
  return {
    quotationDate: values.quotationDate,
    buyerId: values.buyer?.value ?? null,
    currencyId: values.currency?.value ?? null,
    buyerEnquiryId: values.enquiry?.value ?? null,
    validUntil: values.validUntil || null,
    paymentTermId: values.paymentTerm?.value ?? null,
    deliveryTermId: values.deliveryTerm?.value ?? null,
    buyerReference: values.buyerReference.trim() || null,
    remarks: values.remarks.trim() || null,
    details: values.lines
      .filter((line) => !isBlankLine(line))
      .map((line) => ({
        id: line.id || null,
        buyerEnquiryDetailId: line.buyerEnquiryDetailId || null,
        styleId: line.style?.value ?? null,
        description: line.description.trim() || null,
        quantity: known(line.quantity) ?? 0,
        gmtCostingId: line.costing?.value ?? null,
        costPrice: known(line.costPrice),
        marginPercent: known(line.marginPercent),
        targetPrice: known(line.targetPrice),
        quotedPrice: known(line.quotedPrice) ?? 0,
        remarks: line.remarks.trim() || null,
      })),
  }
}

export const quotationLabel = (record?: Pick<PriceQuotationRecord, "quotationNo" | "buyerName"> | null) =>
  [record?.quotationNo, record?.buyerName].filter(Boolean).join(" · ") || "This quotation"

/** The body of PUT /{id}/send, /{id}/reject and /{id}/accept (lines on accept only). */
export type QuotationDecisionBody = { date: string | null; note: string | null; lines?: { id: string; agreedPrice: number }[] }

/** The body of PUT /{id}/counter. */
export type QuotationCounterBody = {
  counterDate: string | null
  counterNote: string | null
  counterReference: string | null
  lines: { priceQuotationDetailId: string; counterPrice: number }[]
}

/** The body of POST /{id}/rounds. */
export type QuotationOfferBody = { offerDate: string | null; offerNote: string | null; lines: { priceQuotationDetailId: string; offerPrice: number }[] }
