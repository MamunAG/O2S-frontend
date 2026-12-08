// Approvals (backlog M-07): what the O2S routes under /merchandising/approval answer and take. Names are the API's DTO
// names (ApprovalDto, ApprovalSubmissionDto); days come as "yyyy-MM-dd" (the adapter cuts O2S's "T00:00:00").

import type { AppComboboxOption } from "@/components/app-combobox"
import { dayOf, formatDay, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

/** ApprovalTypes on the API (fixed codes). */
export const APPROVAL_TYPES = [
  { value: "LAB_DIP", label: "Lab Dip" },
  { value: "STRIKE_OFF", label: "Strike-off" },
  { value: "EMBROIDERY", label: "Embroidery" },
  { value: "TRIMS", label: "Trims / Accessories" },
  { value: "FABRIC_QUALITY", label: "Fabric Quality" },
  { value: "TEST", label: "Print / Wash Test" },
] as const

export type ApprovalType = (typeof APPROVAL_TYPES)[number]["value"]

export function approvalTypeLabel(type?: string | null) {
  return APPROVAL_TYPES.find((item) => item.value === type)?.label ?? type ?? ""
}

/** The buyer's decision on a round (SampleFeedbackTypes on the API). */
export const APPROVAL_FEEDBACK_TYPES = [
  { value: "APPROVED", label: "Approved" },
  { value: "APPROVED_WITH_COMMENTS", label: "Approved with comments" },
  { value: "REJECTED", label: "Rejected" },
] as const

export type ApprovalFeedbackType = (typeof APPROVAL_FEEDBACK_TYPES)[number]["value"]

/** OPEN -> SUBMITTED -> the latest round's decision; CANCELLED by hand. */
export type ApprovalStatus = "OPEN" | "SUBMITTED" | ApprovalFeedbackType | "CANCELLED"

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  OPEN: "Open",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  APPROVED_WITH_COMMENTS: "Approved with comments",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
}

export function approvalStatusLabel(status?: string | null) {
  return APPROVAL_STATUS_LABELS[status as ApprovalStatus] ?? status ?? ""
}

export function isApprovedDecision(status?: string | null) {
  return status === "APPROVED" || status === "APPROVED_WITH_COMMENTS"
}

/** Something can be sent while nothing is with the buyer and nothing was approved. */
export function canSendApproval(status?: string | null) {
  return status === "OPEN" || status === "REJECTED"
}

/** A round's options as the API splits them: "A, B / C; D" -> A, B, C, D (blank parts dropped, duplicates once). */
export function splitOptions(optionsSent?: string | null) {
  const seen = new Set<string>()
  return (optionsSent ?? "")
    .split(/[,/;]/)
    .map((part) => part.trim())
    .filter((part) => {
      const key = part.toUpperCase()
      if (!part || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

export type ApprovalSubmission = {
  id: string
  approvalId?: string | null
  roundNo: number
  dispatchDate?: string | null
  /** "A, B, C" (lab dip shades, strike-off colourways); empty = one item. */
  optionsSent?: string | null
  courierName?: string | null
  awbNo?: string | null
  dispatchRemarks?: string | null
  feedbackStatus?: ApprovalFeedbackType | null
  feedbackDate?: string | null
  approvedOption?: string | null
  commentedByName?: string | null
  buyerComments?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
}

export type ApprovalRecord = {
  id: string
  approvalSerial?: number | null
  approvalNo?: string | null
  approvalType: ApprovalType
  requestDate: string
  requiredDate?: string | null
  buyerId: string
  buyerName?: string | null
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  colorId?: string | null
  colorName?: string | null
  jobId?: string | null
  jobNo?: string | null
  poId?: string | null
  poNo?: string | null
  supplierId?: string | null
  supplierName?: string | null
  materialId?: string | null
  materialName?: string | null
  itemDescription?: string | null
  buyerReference?: string | null
  remarks?: string | null
  status: ApprovalStatus
  cancelledDate?: string | null
  cancelReason?: string | null
  /** Read only: required date passed (Dhaka) while OPEN / SUBMITTED / REJECTED. */
  isOverdue: boolean
  roundCount: number
  lastDispatchDate?: string | null
  lastOptionsSent?: string | null
  lastCourierName?: string | null
  lastAwbNo?: string | null
  lastFeedbackDate?: string | null
  /** While approved: the latest round's approved option and date. */
  approvedOption?: string | null
  approvedDate?: string | null
  /** Newest round first. */
  submissions: ApprovalSubmission[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** ApprovalParams (the "to" days are inclusive). */
export type ApprovalFilterValues = {
  approvalNo: string
  approvalType: string
  buyerId: string
  styleId: string
  colorId: string
  supplierId: string
  status: string
  isOverdue: string
  fromRequiredDate: string
  toRequiredDate: string
}

export const EMPTY_FILTERS: ApprovalFilterValues = {
  approvalNo: "",
  approvalType: "",
  buyerId: "",
  styleId: "",
  colorId: "",
  supplierId: "",
  status: "",
  isOverdue: "",
  fromRequiredDate: "",
  toRequiredDate: "",
}

type Lookup = AppComboboxOption | null

export type ApprovalFormValues = {
  approvalType: string
  requestDate: string
  requiredDate: string
  buyer: Lookup
  style: Lookup
  color: Lookup
  job: Lookup
  po: Lookup
  supplier: Lookup
  material: Lookup
  itemDescription: string
  buyerReference: string
  remarks: string
}

/** What the form shows of the record it edits (read only): number, status, rounds. */
export type ApprovalFormInfo = {
  id: string
  approvalNo: string
  status: ApprovalStatus
  isOverdue: boolean
  cancelled: string
  approvedOption: string
  submissions: ApprovalSubmission[]
}

export type ApprovalAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

function option(id?: string | null, label?: string | null): Lookup {
  return id ? { value: id, label: label?.trim() || id } : null
}

export function styleLabel(record: Pick<ApprovalRecord, "styleNo" | "styleName">) {
  return [record.styleNo?.trim(), record.styleName?.trim()].filter(Boolean).join(" - ") || "-"
}

/** What is approved, in a line: the material and the description. */
export function itemLabel(record: Pick<ApprovalRecord, "materialName" | "itemDescription">) {
  return [record.materialName?.trim(), record.itemDescription?.trim()].filter(Boolean).join(" - ") || "-"
}

export function emptyFormValues(approvalType = "LAB_DIP"): ApprovalFormValues {
  return {
    approvalType,
    requestDate: todayValue(),
    requiredDate: "",
    buyer: null,
    style: null,
    color: null,
    job: null,
    po: null,
    supplier: null,
    material: null,
    itemDescription: "",
    buyerReference: "",
    remarks: "",
  }
}

export function recordToFormValues(record: ApprovalRecord): ApprovalFormValues {
  return {
    approvalType: record.approvalType,
    requestDate: dayOf(record.requestDate) || todayValue(),
    requiredDate: dayOf(record.requiredDate),
    buyer: option(record.buyerId, record.buyerName),
    style: option(record.styleId, record.styleNo),
    color: option(record.colorId, record.colorName),
    job: option(record.jobId, record.jobNo),
    po: option(record.poId, record.poNo),
    supplier: option(record.supplierId, record.supplierName),
    material: option(record.materialId, record.materialName),
    itemDescription: record.itemDescription ?? "",
    buyerReference: record.buyerReference ?? "",
    remarks: record.remarks ?? "",
  }
}

export function recordToFormInfo(record: ApprovalRecord): ApprovalFormInfo {
  return {
    id: record.id,
    approvalNo: record.approvalNo ?? "",
    status: record.status,
    isOverdue: Boolean(record.isOverdue),
    cancelled: record.cancelledDate ? `${formatDay(record.cancelledDate)}: ${record.cancelReason ?? ""}` : "",
    approvedOption: record.approvedOption ?? "",
    submissions: record.submissions ?? [],
  }
}

/** What the form must have before it is sent; the API checks it all again. */
export function formErrors(values: ApprovalFormValues) {
  const errors: string[] = []
  if (!values.approvalType) errors.push("Approval type is required.")
  if (!values.requestDate) errors.push("Request date is required.")
  if (values.requiredDate && values.requestDate && values.requiredDate < values.requestDate) {
    errors.push("Required date cannot be before the request date.")
  }
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.style) errors.push("Style is required.")
  if (values.po && !values.job) errors.push("Pick the job of the PO.")
  return errors
}

/** The body of POST / and PUT /{id} (ApprovalDto). */
export function buildApprovalPayload(values: ApprovalFormValues) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  const id = (value: Lookup) => value?.value || null
  return {
    approvalType: values.approvalType,
    requestDate: values.requestDate,
    requiredDate: values.requiredDate || null,
    buyerId: id(values.buyer),
    styleId: id(values.style),
    colorId: id(values.color),
    jobId: id(values.job),
    poId: values.job ? id(values.po) : null,
    supplierId: id(values.supplier),
    materialId: id(values.material),
    itemDescription: optional(values.itemDescription),
    buyerReference: optional(values.buyerReference),
    remarks: optional(values.remarks),
  }
}

/** The round dialog's fields: a dispatch, the buyer's feedback, or the cancel reason. */
export type ApprovalRoundValues = {
  dispatchDate: string
  optionsSent: string
  courierName: string
  awbNo: string
  dispatchRemarks: string
  feedbackStatus: string
  feedbackDate: string
  /** The option approved; picked from the round's options when several were sent. */
  approvedOption: string
  commentedByName: string
  buyerComments: string
  file: { id: string; name: string } | null
  /** The cancel step's reason. */
  reason: string
}

export function emptyRoundValues(optionsSent = ""): ApprovalRoundValues {
  return {
    dispatchDate: todayValue(),
    optionsSent,
    courierName: "",
    awbNo: "",
    dispatchRemarks: "",
    feedbackStatus: "",
    feedbackDate: todayValue(),
    approvedOption: "",
    commentedByName: "",
    buyerComments: "",
    file: null,
    reason: "",
  }
}

export function roundToValues(round: ApprovalSubmission): ApprovalRoundValues {
  return {
    dispatchDate: dayOf(round.dispatchDate) || todayValue(),
    optionsSent: round.optionsSent ?? "",
    courierName: round.courierName ?? "",
    awbNo: round.awbNo ?? "",
    dispatchRemarks: round.dispatchRemarks ?? "",
    feedbackStatus: round.feedbackStatus ?? "",
    feedbackDate: dayOf(round.feedbackDate) || todayValue(),
    approvedOption: round.approvedOption ?? "",
    commentedByName: round.commentedByName ?? "",
    buyerComments: round.buyerComments ?? "",
    file: round.fileAttachmentId ? { id: round.fileAttachmentId, name: round.fileName || "Attachment" } : null,
    reason: "",
  }
}
