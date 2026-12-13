// Buyer Enquiry (backlog M-03): a buyer's request for prices, as the O2S routes under /merchandising/buyer-enquiry answer
// and take them (BuyerEnquiryDto, BuyerEnquiryDetailsDto, BuyerEnquiryCloseDto). Style lines name a style of the buyer or
// the buyer's own reference while the style is not set up. OPEN / QUOTED / WON follow its price quotations; LOST and
// CANCELLED are set by hand. Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { newKey, option, parseNumber, round2 } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { formatPrice } from "@/features/merchandising/export-lcs/export-lc.types"
export { dayOf, formatDay, formatMoney, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type BuyerEnquiryStatus = "OPEN" | "QUOTED" | "WON" | "LOST" | "CANCELLED"

export const ENQUIRY_STATUSES: { value: BuyerEnquiryStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "QUOTED", label: "Quoted" },
  { value: "WON", label: "Won" },
  { value: "LOST", label: "Lost" },
  { value: "CANCELLED", label: "Cancelled" },
]

export const enquiryStatusLabel = (status?: string | null) =>
  ENQUIRY_STATUSES.find((item) => item.value === status)?.label ?? (status || "Open")

/** OPEN and QUOTED are live: they are edited, lost or cancelled, and get quotations. */
export const isLiveEnquiry = (status?: string | null) => !status || status === "OPEN" || status === "QUOTED"

export type BuyerEnquiryLine = {
  id: string
  styleId?: string | null
  styleNo?: string | null
  styleName?: string | null
  styleRef?: string | null
  description?: string | null
  quantity: number
  targetPrice?: number | null
  deliveryDate?: string | null
  remarks?: string | null
  /** Read only: "QT-12 @ 4.5, QT-14 @ 4.2". */
  quotedNos?: string | null
}

export type BuyerEnquiryRecord = {
  id: string
  enquirySerial?: number | null
  enquiryNo?: string | null
  enquiryDate: string
  quoteByDate?: string | null
  buyerId: string
  buyerName?: string | null
  seasonId?: string | null
  seasonName?: string | null
  currencyId: string
  currencyCode?: string | null
  buyerReference?: string | null
  buyerContactName?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  remarks?: string | null
  status?: string | null
  closedDate?: string | null
  closeReason?: string | null
  isOverdue?: boolean
  lineCount: number
  totalQuantity: number
  targetValue: number
  styleNos?: string | null
  quotationCount: number
  quotationNos?: string | null
  details: BuyerEnquiryLine[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** BuyerEnquiryParams (the "to" days are inclusive; isOverdue "true" or ""). */
export type BuyerEnquiryFilterValues = {
  enquiryNo: string
  buyerId: string
  seasonId: string
  status: string
  isOverdue: string
  fromEnquiryDate: string
  toEnquiryDate: string
  fromQuoteByDate: string
  toQuoteByDate: string
}

export const EMPTY_FILTERS: BuyerEnquiryFilterValues = {
  enquiryNo: "",
  buyerId: "",
  seasonId: "",
  status: "",
  isOverdue: "",
  fromEnquiryDate: "",
  toEnquiryDate: "",
  fromQuoteByDate: "",
  toQuoteByDate: "",
}

export type AttachedFile = { id: string; name: string }

export type BuyerEnquiryLineValues = {
  key: string
  id: string
  style: AppComboboxOption | null
  styleRef: string
  description: string
  quantity: string
  targetPrice: string
  deliveryDate: string
  remarks: string
  quotedNos: string
}

export type BuyerEnquiryFormValues = {
  enquiryDate: string
  quoteByDate: string
  buyer: AppComboboxOption | null
  currency: AppComboboxOption | null
  season: AppComboboxOption | null
  buyerReference: string
  buyerContactName: string
  file: AttachedFile | null
  remarks: string
  lines: BuyerEnquiryLineValues[]
}

/** What the form shows of the stored enquiry (read only). */
export type BuyerEnquiryFormInfo = {
  id: string
  enquiryNo: string
  status: string
  closedDate: string
  closeReason: string
  isOverdue: boolean
  quotationCount: number
  quotationNos: string
}

export function emptyLine(from?: Pick<BuyerEnquiryLineValues, "deliveryDate">): BuyerEnquiryLineValues {
  return {
    key: newKey("enquiry-line"),
    id: "",
    style: null,
    styleRef: "",
    description: "",
    quantity: "",
    targetPrice: "",
    deliveryDate: from?.deliveryDate ?? "",
    remarks: "",
    quotedNos: "",
  }
}

export function emptyFormValues(): BuyerEnquiryFormValues {
  return {
    enquiryDate: todayValue(),
    quoteByDate: "",
    buyer: null,
    currency: null,
    season: null,
    buyerReference: "",
    buyerContactName: "",
    file: null,
    remarks: "",
    lines: [emptyLine()],
  }
}

const numberText = (value?: number | null) => (value == null ? "" : String(value))

export function recordToFormValues(record: BuyerEnquiryRecord): BuyerEnquiryFormValues {
  return {
    enquiryDate: dayOf(record.enquiryDate),
    quoteByDate: dayOf(record.quoteByDate),
    buyer: option(record.buyerId, record.buyerName),
    currency: option(record.currencyId, record.currencyCode),
    season: option(record.seasonId, record.seasonName),
    buyerReference: record.buyerReference ?? "",
    buyerContactName: record.buyerContactName ?? "",
    file: record.fileAttachmentId ? { id: record.fileAttachmentId, name: record.fileName || "attachment" } : null,
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((line) => ({
      key: newKey("enquiry-line"),
      id: line.id,
      style: option(line.styleId, line.styleNo),
      styleRef: line.styleRef ?? "",
      description: line.description ?? "",
      quantity: line.quantity ? String(line.quantity) : "",
      targetPrice: numberText(line.targetPrice),
      deliveryDate: dayOf(line.deliveryDate),
      remarks: line.remarks ?? "",
      quotedNos: line.quotedNos ?? "",
    })),
  }
}

export const recordToFormInfo = (record: BuyerEnquiryRecord): BuyerEnquiryFormInfo => ({
  id: record.id,
  enquiryNo: record.enquiryNo ?? "",
  status: record.status ?? "OPEN",
  closedDate: dayOf(record.closedDate),
  closeReason: record.closeReason ?? "",
  isOverdue: Boolean(record.isOverdue),
  quotationCount: record.quotationCount ?? 0,
  quotationNos: record.quotationNos ?? "",
})

const known = (text: string) => {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? null : value
}

/** A line nobody typed anything into (left out of the save). */
export const isBlankLine = (line: BuyerEnquiryLineValues) =>
  !line.id && !line.style && !line.styleRef.trim() && !line.description.trim() && !line.quantity.trim() && !line.targetPrice.trim()

export function enquiryTotals(lines: BuyerEnquiryLineValues[]) {
  let quantity = 0
  let value = 0
  for (const line of lines) {
    const qty = known(line.quantity) ?? 0
    quantity += qty
    const price = known(line.targetPrice)
    if (price != null) value += qty * price
  }
  return { quantity, value: round2(value) }
}

/** The checks BuyerEnquiryValidator makes that the form can make first. */
export function formErrors(values: BuyerEnquiryFormValues) {
  const errors: string[] = []
  if (!values.enquiryDate) errors.push("Enquiry date is required.")
  else if (values.enquiryDate > todayValue()) errors.push("The enquiry date cannot be in the future.")
  if (values.quoteByDate && values.enquiryDate && values.quoteByDate < values.enquiryDate) errors.push("The quote-by date cannot be before the enquiry date.")
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.currency) errors.push("Currency is required.")
  const lines = values.lines.filter((line) => !isBlankLine(line))
  if (lines.length === 0) errors.push("Add at least one style line.")
  const styles = new Set<string>()
  const refs = new Set<string>()
  lines.forEach((line, index) => {
    const at = `Line ${index + 1}`
    if (!line.style && !line.styleRef.trim()) errors.push(`${at}: pick a style, or type the buyer's style reference.`)
    const qty = parseNumber(line.quantity)
    if (qty == null || Number.isNaN(qty) || qty <= 0 || !Number.isInteger(qty)) errors.push(`${at}: quantity must be a whole number more than 0.`)
    const price = parseNumber(line.targetPrice)
    if (price != null && (Number.isNaN(price) || price < 0)) errors.push(`${at}: target price cannot be negative.`)
    if (line.style) {
      if (styles.has(line.style.value)) errors.push(`${at}: style ${line.style.label} is on another line already.`)
      styles.add(line.style.value)
    } else if (line.styleRef.trim()) {
      const ref = line.styleRef.trim().toUpperCase()
      if (refs.has(ref)) errors.push(`${at}: style reference ${line.styleRef.trim()} is on another line already.`)
      refs.add(ref)
    }
  })
  return errors
}

export function buildBuyerEnquiryPayload(values: BuyerEnquiryFormValues) {
  return {
    enquiryDate: values.enquiryDate,
    quoteByDate: values.quoteByDate || null,
    buyerId: values.buyer?.value ?? null,
    currencyId: values.currency?.value ?? null,
    seasonId: values.season?.value ?? null,
    buyerReference: values.buyerReference.trim() || null,
    buyerContactName: values.buyerContactName.trim() || null,
    fileAttachmentId: values.file?.id ?? null,
    remarks: values.remarks.trim() || null,
    details: values.lines
      .filter((line) => !isBlankLine(line))
      .map((line) => ({
        id: line.id || null,
        styleId: line.style?.value ?? null,
        // The buyer's reference stays beside a picked style (how the buyer named it).
        styleRef: line.styleRef.trim() || null,
        description: line.description.trim() || null,
        quantity: known(line.quantity) ?? 0,
        targetPrice: known(line.targetPrice),
        deliveryDate: line.deliveryDate || null,
        remarks: line.remarks.trim() || null,
      })),
  }
}

export const enquiryLabel = (record?: Pick<BuyerEnquiryRecord, "enquiryNo" | "buyerName"> | null) =>
  [record?.enquiryNo, record?.buyerName].filter(Boolean).join(" · ") || "This enquiry"

/** The body of PUT /{id}/lost and /{id}/cancel. */
export type BuyerEnquiryCloseBody = { reason: string; date: string | null }
