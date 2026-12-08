// Sample Management (backlog M-05): what the O2S routes under /merchandising/sample-request answer and take. Names are
// the API's DTO names (SampleRequestDto, SampleRequestDetailsDto, SampleRequestSubmissionDto); days come as "yyyy-MM-dd"
// (the adapter cuts O2S's "T00:00:00").

import type { AppComboboxOption } from "@/components/app-combobox"
import { dayOf, formatDay, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

/** SampleTypes on the API, in the order a buyer usually asks for them. */
export const SAMPLE_TYPES = [
  { value: "PROTO", label: "Proto" },
  { value: "FIT", label: "Fit" },
  { value: "SIZE_SET", label: "Size Set" },
  { value: "PP", label: "PP (Pre-production)" },
  { value: "TOP", label: "TOP (Top of production)" },
  { value: "SALESMAN", label: "Salesman" },
  { value: "PHOTO", label: "Photo" },
  { value: "SHIPMENT", label: "Shipment" },
] as const

export type SampleType = (typeof SAMPLE_TYPES)[number]["value"]

export function sampleTypeLabel(type?: string | null) {
  return SAMPLE_TYPES.find((item) => item.value === type)?.label ?? type ?? ""
}

/** SampleFeedbackTypes: the buyer's decision on a round. */
export const SAMPLE_FEEDBACK_TYPES = [
  { value: "APPROVED", label: "Approved" },
  { value: "APPROVED_WITH_COMMENTS", label: "Approved with comments" },
  { value: "REJECTED", label: "Rejected" },
] as const

export type SampleFeedbackType = (typeof SAMPLE_FEEDBACK_TYPES)[number]["value"]

/** SampleStatusTypes: OPEN -> SUBMITTED -> the latest round's decision; CANCELLED by hand. */
export type SampleStatus = "OPEN" | "SUBMITTED" | SampleFeedbackType | "CANCELLED"

export const SAMPLE_STATUS_LABELS: Record<SampleStatus, string> = {
  OPEN: "Open",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  APPROVED_WITH_COMMENTS: "Approved with comments",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
}

export function sampleStatusLabel(status?: string | null) {
  return SAMPLE_STATUS_LABELS[status as SampleStatus] ?? status ?? ""
}

/** A sample can be sent while nothing is with the buyer and nothing was approved. */
export function canSendSample(status?: string | null) {
  return status === "OPEN" || status === "REJECTED"
}

export type SampleRequestDetail = {
  id: string
  sampleRequestId?: string | null
  colorId?: string | null
  colorName?: string | null
  sizeId?: string | null
  sizeName?: string | null
  quantity: number
  remarks?: string | null
}

export type SampleRequestSubmission = {
  id: string
  sampleRequestId?: string | null
  roundNo: number
  dispatchDate?: string | null
  quantity: number
  courierName?: string | null
  awbNo?: string | null
  dispatchRemarks?: string | null
  feedbackStatus?: SampleFeedbackType | null
  feedbackDate?: string | null
  commentedByName?: string | null
  buyerComments?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
}

export type SampleRequestRecord = {
  id: string
  sampleSerial?: number | null
  sampleNo?: string | null
  sampleType: SampleType
  requestDate: string
  requiredDate?: string | null
  buyerId: string
  buyerName?: string | null
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  jobId?: string | null
  jobNo?: string | null
  poId?: string | null
  poNo?: string | null
  supplierId?: string | null
  supplierName?: string | null
  buyerReference?: string | null
  remarks?: string | null
  status: SampleStatus
  cancelledDate?: string | null
  cancelReason?: string | null
  /** Read only: required date passed (Dhaka) while OPEN / SUBMITTED / REJECTED. */
  isOverdue: boolean
  totalQuantity: number
  roundCount: number
  lastDispatchDate?: string | null
  lastCourierName?: string | null
  lastAwbNo?: string | null
  lastFeedbackDate?: string | null
  details: SampleRequestDetail[]
  /** Newest round first. */
  submissions: SampleRequestSubmission[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** SampleRequestParams (the "to" days are inclusive). */
export type SampleRequestFilterValues = {
  sampleNo: string
  sampleType: string
  buyerId: string
  styleId: string
  supplierId: string
  status: string
  isOverdue: string
  fromRequiredDate: string
  toRequiredDate: string
}

export const EMPTY_FILTERS: SampleRequestFilterValues = {
  sampleNo: "",
  sampleType: "",
  buyerId: "",
  styleId: "",
  supplierId: "",
  status: "",
  isOverdue: "",
  fromRequiredDate: "",
  toRequiredDate: "",
}

type Lookup = AppComboboxOption | null

export type SampleLineFormValues = {
  /** The saved line's id; "" for a new line. */
  id: string
  /** A client key for React and the grid. */
  key: string
  color: Lookup
  size: Lookup
  quantity: string
  remarks: string
}

export type SampleRequestFormValues = {
  sampleType: string
  requestDate: string
  requiredDate: string
  buyer: Lookup
  style: Lookup
  job: Lookup
  po: Lookup
  supplier: Lookup
  buyerReference: string
  remarks: string
  lines: SampleLineFormValues[]
}

/** What the form shows of the record it edits (read only): number, status, rounds. */
export type SampleRequestFormInfo = {
  id: string
  sampleNo: string
  status: SampleStatus
  isOverdue: boolean
  cancelled: string
  submissions: SampleRequestSubmission[]
}

export type SampleRequestAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

const NUMBER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })

export function formatPieces(value?: number | null) {
  return NUMBER.format(Number(value) || 0)
}

function option(id?: string | null, label?: string | null): Lookup {
  return id ? { value: id, label: label?.trim() || id } : null
}

export function styleLabel(record: Pick<SampleRequestRecord, "styleNo" | "styleName">) {
  return [record.styleNo?.trim(), record.styleName?.trim()].filter(Boolean).join(" - ") || "-"
}

export function emptyLine(): SampleLineFormValues {
  return { id: "", key: crypto.randomUUID(), color: null, size: null, quantity: "", remarks: "" }
}

export function emptyFormValues(): SampleRequestFormValues {
  return {
    sampleType: "PROTO",
    requestDate: todayValue(),
    requiredDate: "",
    buyer: null,
    style: null,
    job: null,
    po: null,
    supplier: null,
    buyerReference: "",
    remarks: "",
    lines: [emptyLine()],
  }
}

export function recordToFormValues(record: SampleRequestRecord): SampleRequestFormValues {
  return {
    sampleType: record.sampleType,
    requestDate: dayOf(record.requestDate) || todayValue(),
    requiredDate: dayOf(record.requiredDate),
    buyer: option(record.buyerId, record.buyerName),
    style: option(record.styleId, record.styleNo),
    job: option(record.jobId, record.jobNo),
    po: option(record.poId, record.poNo),
    supplier: option(record.supplierId, record.supplierName),
    buyerReference: record.buyerReference ?? "",
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((detail) => ({
      id: detail.id ?? "",
      key: detail.id || crypto.randomUUID(),
      color: option(detail.colorId, detail.colorName),
      size: option(detail.sizeId, detail.sizeName),
      quantity: String(Number(detail.quantity) || 0),
      remarks: detail.remarks ?? "",
    })),
  }
}

export function recordToFormInfo(record: SampleRequestRecord): SampleRequestFormInfo {
  return {
    id: record.id,
    sampleNo: record.sampleNo ?? "",
    status: record.status,
    isOverdue: Boolean(record.isOverdue),
    cancelled: record.cancelledDate ? `${formatDay(record.cancelledDate)}: ${record.cancelReason ?? ""}` : "",
    submissions: record.submissions ?? [],
  }
}

/** A line is left out of the save when nothing was entered in it. */
export function isBlankLine(line: SampleLineFormValues) {
  return !line.color && !line.size && !line.quantity.trim() && !line.remarks.trim()
}

/** What the form must have before it is sent; the API checks it all again. */
export function formErrors(values: SampleRequestFormValues) {
  const errors: string[] = []
  if (!values.sampleType) errors.push("Sample type is required.")
  if (!values.requestDate) errors.push("Request date is required.")
  if (values.requiredDate && values.requestDate && values.requiredDate < values.requestDate) {
    errors.push("Required date cannot be before the request date.")
  }
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.style) errors.push("Style is required.")
  if (values.po && !values.job) errors.push("Pick the job of the PO.")
  const lines = values.lines.map((line, index) => ({ line, row: index + 1 })).filter(({ line }) => !isBlankLine(line))
  if (lines.length === 0) errors.push("At least one line is required.")
  const pairs = new Set<string>()
  lines.forEach(({ line, row }) => {
    const quantity = Number(line.quantity)
    if (!line.quantity.trim() || !Number.isInteger(quantity) || quantity <= 0) errors.push(`Row ${row}: pieces must be a whole number more than 0.`)
    const pair = `${line.color?.value ?? ""}|${line.size?.value ?? ""}`
    if (pairs.has(pair)) errors.push(`Row ${row}: this colour and size are already on another line.`)
    pairs.add(pair)
  })
  return errors
}

/** The body of POST / and PUT /{id} (SampleRequestDto). */
export function buildSampleRequestPayload(values: SampleRequestFormValues) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  const id = (value: Lookup) => value?.value || null
  return {
    sampleType: values.sampleType,
    requestDate: values.requestDate,
    requiredDate: values.requiredDate || null,
    buyerId: id(values.buyer),
    styleId: id(values.style),
    jobId: id(values.job),
    poId: values.job ? id(values.po) : null,
    supplierId: id(values.supplier),
    buyerReference: optional(values.buyerReference),
    remarks: optional(values.remarks),
    details: values.lines
      .filter((line) => !isBlankLine(line))
      .map((line) => ({
        id: line.id || null,
        colorId: id(line.color),
        sizeId: id(line.size),
        quantity: Number(line.quantity) || 0,
        remarks: optional(line.remarks),
      })),
  }
}

/** The round dialog's values: a dispatch (send / correct) or the buyer's feedback. */
export type SampleRoundValues = {
  dispatchDate: string
  quantity: string
  courierName: string
  awbNo: string
  dispatchRemarks: string
  feedbackStatus: string
  feedbackDate: string
  commentedByName: string
  buyerComments: string
  file: { id: string; name: string } | null
  /** The cancel step's reason. */
  reason: string
}

export function emptyRoundValues(quantity = 0): SampleRoundValues {
  return {
    dispatchDate: todayValue(),
    quantity: quantity > 0 ? String(quantity) : "",
    courierName: "",
    awbNo: "",
    dispatchRemarks: "",
    feedbackStatus: "",
    feedbackDate: todayValue(),
    commentedByName: "",
    buyerComments: "",
    file: null,
    reason: "",
  }
}

export function roundToValues(round: SampleRequestSubmission): SampleRoundValues {
  return {
    dispatchDate: dayOf(round.dispatchDate) || todayValue(),
    quantity: String(Number(round.quantity) || 0),
    courierName: round.courierName ?? "",
    awbNo: round.awbNo ?? "",
    dispatchRemarks: round.dispatchRemarks ?? "",
    feedbackStatus: round.feedbackStatus ?? "",
    feedbackDate: dayOf(round.feedbackDate) || todayValue(),
    commentedByName: round.commentedByName ?? "",
    buyerComments: round.buyerComments ?? "",
    file: round.fileAttachmentId ? { id: round.fileAttachmentId, name: round.fileName || "Attachment" } : null,
    reason: "",
  }
}
