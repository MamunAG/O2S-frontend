// Quality Inspections (backlog M-12): an inline, mid-line (DUPRO) or final inspection of a job's goods with its AQL plan
// (lot, sample, the acceptance numbers typed in) and the defects found, as the O2S routes under
// /merchandising/quality-inspection answer and take them (QualityInspectionDto, QualityInspectionDefectDto). A
// factory-based screen: the list shows the top bar's factory, the job must be of it. Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { option, parseNumber } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type InspectionType = "INLINE" | "MID" | "FINAL"
export type InspectionStatus = "DRAFT" | "COMPLETED"
export type InspectionResult = "PASS" | "FAIL"
export type DefectSeverity = "CRITICAL" | "MAJOR" | "MINOR"

export const INSPECTION_TYPES: { value: InspectionType; label: string }[] = [
  { value: "INLINE", label: "Inline" },
  { value: "MID", label: "Mid-line (DUPRO)" },
  { value: "FINAL", label: "Final" },
]

export const DEFECT_SEVERITIES: { value: DefectSeverity; label: string }[] = [
  { value: "CRITICAL", label: "Critical" },
  { value: "MAJOR", label: "Major" },
  { value: "MINOR", label: "Minor" },
]

export const inspectionTypeLabel = (type?: string | null) => INSPECTION_TYPES.find((item) => item.value === type)?.label ?? (type || "-")
export const severityLabel = (severity?: string | null) => DEFECT_SEVERITIES.find((item) => item.value === severity)?.label ?? (severity || "-")
export const statusLabel = (status?: string | null) => (status === "COMPLETED" ? "Completed" : status === "DRAFT" ? "Draft" : status || "-")
export const resultLabel = (result?: string | null) => (result === "PASS" ? "Passed" : result === "FAIL" ? "Failed" : "-")

export type QualityInspectionDefect = {
  id?: string | null
  defectName: string
  severity: string
  quantity: number
  remarks?: string | null
}

export type QualityInspectionRecord = {
  id: string
  factoryId?: string | null
  factoryName?: string | null
  inspectionSerial?: number | null
  inspectionNo?: string | null
  inspectionType: string
  inspectionDate: string
  buyerId: string
  buyerName?: string | null
  jobId: string
  jobNo?: string | null
  poId?: string | null
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  colorId?: string | null
  colorName?: string | null
  shipmentId?: string | null
  shipmentNo?: string | null
  shipmentStatus?: string | null
  inspectorName: string
  inspectionAgency?: string | null
  lotQuantity: number
  sampleSize: number
  majorAql?: number | null
  minorAql?: number | null
  acceptCritical: number
  acceptMajor: number
  acceptMinor: number
  criticalFound: number
  majorFound: number
  minorFound: number
  defectRate: number
  aqlResult?: string | null
  status?: string | null
  result?: string | null
  completedDate?: string | null
  completedByName?: string | null
  remarks?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  defects: QualityInspectionDefect[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** QualityInspectionParams (the "to" day is inclusive). */
export type QualityInspectionFilterValues = {
  inspectionNo: string
  inspectionType: string
  buyerId: string
  styleId: string
  poNo: string
  inspectorName: string
  status: string
  result: string
  fromInspectionDate: string
  toInspectionDate: string
}

export const EMPTY_FILTERS: QualityInspectionFilterValues = {
  inspectionNo: "",
  inspectionType: "",
  buyerId: "",
  styleId: "",
  poNo: "",
  inspectorName: "",
  status: "",
  result: "",
  fromInspectionDate: "",
  toInspectionDate: "",
}

export type DefectLineValues = {
  key: string
  defectName: string
  severity: string
  quantity: string
  remarks: string
}

export type AttachedFile = { id: string; name: string }

export type QualityInspectionFormValues = {
  inspectionType: string
  inspectionDate: string
  buyer: AppComboboxOption | null
  style: AppComboboxOption | null
  job: AppComboboxOption | null
  po: AppComboboxOption | null
  color: AppComboboxOption | null
  shipment: AppComboboxOption | null
  inspectorName: string
  inspectionAgency: string
  lotQuantity: string
  sampleSize: string
  majorAql: string
  minorAql: string
  acceptCritical: string
  acceptMajor: string
  acceptMinor: string
  remarks: string
  file: AttachedFile | null
  defects: DefectLineValues[]
}

/** What the form shows of the stored inspection (read only). */
export type QualityInspectionFormInfo = {
  id: string
  inspectionNo: string
  factoryName: string
  status: string
  result: string
  completedDate: string
  completedByName: string
  shipmentStatus: string
  /** As stored: what Complete is checked against. */
  aqlResult: string
  criticalFound: number
  majorFound: number
  minorFound: number
  sampleSize: number
}

const MAX_QUANTITY = 10_000_000
export const MAX_DEFECTS = 200

let keySeed = 0
export const newLineKey = () => `new-${Date.now().toString(36)}-${(keySeed += 1)}`

const wholeOf = (text: string) => {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? 0 : value
}
const numberText = (value?: number | null) => (value == null ? "" : String(value))

/** The defect name compared as the API does: spaces collapsed, case ignored. */
export const defectNameKey = (name: string) => name.trim().replace(/\s+/g, " ").toUpperCase()

/** Pieces found per severity (the API stores the same on every save). */
export function foundCounts(defects: Pick<DefectLineValues, "severity" | "quantity">[]) {
  const counts = { critical: 0, major: 0, minor: 0 }
  defects.forEach((line) => {
    const quantity = Math.max(0, wholeOf(line.quantity))
    if (line.severity === "CRITICAL") counts.critical += quantity
    else if (line.severity === "MINOR") counts.minor += quantity
    else counts.major += quantity
  })
  return counts
}

/** FAIL when a severity found more than it accepts (QualityInspectionRules.AqlResult). */
export function aqlResultOf(values: Pick<QualityInspectionFormValues, "defects" | "acceptCritical" | "acceptMajor" | "acceptMinor">): InspectionResult {
  const found = foundCounts(values.defects)
  return found.critical > wholeOf(values.acceptCritical) || found.major > wholeOf(values.acceptMajor) || found.minor > wholeOf(values.acceptMinor)
    ? "FAIL"
    : "PASS"
}

/** Defects per 100 pieces checked, to 2 places (0 without a sample). */
export function defectRateOf(values: Pick<QualityInspectionFormValues, "defects" | "sampleSize">) {
  const sample = wholeOf(values.sampleSize)
  if (sample <= 0) return 0
  const found = foundCounts(values.defects)
  return Math.round(((found.critical + found.major + found.minor) * 100 * 100) / sample) / 100
}

export function emptyFormValues(): QualityInspectionFormValues {
  return {
    inspectionType: "FINAL",
    inspectionDate: todayValue(),
    buyer: null,
    style: null,
    job: null,
    po: null,
    color: null,
    shipment: null,
    inspectorName: "",
    inspectionAgency: "",
    lotQuantity: "",
    sampleSize: "",
    majorAql: "2.5",
    minorAql: "4.0",
    acceptCritical: "0",
    acceptMajor: "",
    acceptMinor: "",
    remarks: "",
    file: null,
    defects: [],
  }
}

export const emptyDefect = (defectName = "", severity: DefectSeverity = "MAJOR"): DefectLineValues => ({
  key: newLineKey(),
  defectName,
  severity,
  quantity: "1",
  remarks: "",
})

export function recordToFormValues(record: QualityInspectionRecord): QualityInspectionFormValues {
  return {
    inspectionType: record.inspectionType || "FINAL",
    inspectionDate: dayOf(record.inspectionDate),
    buyer: option(record.buyerId, record.buyerName),
    style: option(record.styleId, record.styleNo),
    job: option(record.jobId, record.jobNo),
    po: option(record.poId, record.poNo),
    color: option(record.colorId, record.colorName),
    shipment: option(record.shipmentId, record.shipmentNo),
    inspectorName: record.inspectorName ?? "",
    inspectionAgency: record.inspectionAgency ?? "",
    lotQuantity: record.lotQuantity ? String(record.lotQuantity) : "",
    sampleSize: record.sampleSize ? String(record.sampleSize) : "",
    majorAql: numberText(record.majorAql),
    minorAql: numberText(record.minorAql),
    acceptCritical: numberText(record.acceptCritical),
    acceptMajor: numberText(record.acceptMajor),
    acceptMinor: numberText(record.acceptMinor),
    remarks: record.remarks ?? "",
    file: record.fileAttachmentId ? { id: record.fileAttachmentId, name: record.fileName || "attachment" } : null,
    defects: (record.defects ?? []).map((line) => ({
      key: line.id || newLineKey(),
      defectName: line.defectName ?? "",
      severity: line.severity || "MAJOR",
      quantity: String(line.quantity ?? ""),
      remarks: line.remarks ?? "",
    })),
  }
}

export const recordToFormInfo = (record: QualityInspectionRecord): QualityInspectionFormInfo => ({
  id: record.id,
  inspectionNo: record.inspectionNo ?? "",
  factoryName: record.factoryName ?? "",
  status: record.status ?? "DRAFT",
  result: record.result ?? "",
  completedDate: dayOf(record.completedDate),
  completedByName: record.completedByName ?? "",
  shipmentStatus: record.shipmentStatus ?? "",
  aqlResult: record.aqlResult ?? "",
  criticalFound: record.criticalFound ?? 0,
  majorFound: record.majorFound ?? 0,
  minorFound: record.minorFound ?? 0,
  sampleSize: record.sampleSize ?? 0,
})

function wholeProblem(label: string, text: string, required: boolean, max = MAX_QUANTITY) {
  const value = parseNumber(text)
  if (value == null) return required ? `${label} is required.` : ""
  if (Number.isNaN(value) || !Number.isInteger(value) || value < 0 || value > max) return `${label} must be a whole number from 0 to ${max.toLocaleString()}.`
  return ""
}

/** The checks QualityInspectionValidator makes that the form can make first. */
export function formErrors(values: QualityInspectionFormValues) {
  const errors: string[] = []
  if (!INSPECTION_TYPES.some((type) => type.value === values.inspectionType)) errors.push("Pick the inspection type.")
  if (!values.inspectionDate) errors.push("Inspection date is required.")
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.style) errors.push("Style is required.")
  if (!values.job) errors.push("Job is required.")
  if (values.shipment && values.inspectionType !== "FINAL") errors.push("Only a final inspection names a shipment.")
  if (!values.inspectorName.trim()) errors.push("Inspector is required.")
  ;[
    wholeProblem("Lot quantity", values.lotQuantity, false),
    wholeProblem("Sample size", values.sampleSize, false),
    wholeProblem("Critical accept number", values.acceptCritical, false),
    wholeProblem("Major accept number", values.acceptMajor, false),
    wholeProblem("Minor accept number", values.acceptMinor, false),
  ]
    .filter(Boolean)
    .forEach((problem) => errors.push(problem))
  const lot = wholeOf(values.lotQuantity)
  if (lot > 0 && wholeOf(values.sampleSize) > lot) errors.push("Sample size cannot be more than the lot quantity.")
  ;(
    [
      ["Major AQL", values.majorAql],
      ["Minor AQL", values.minorAql],
    ] as const
  ).forEach(([label, text]) => {
    const value = parseNumber(text)
    if (value != null && (Number.isNaN(value) || value < 0 || value > 100)) errors.push(`${label} must be from 0 to 100.`)
  })
  if (values.defects.length > MAX_DEFECTS) errors.push(`At most ${MAX_DEFECTS} defect lines.`)
  const seen = new Set<string>()
  values.defects.forEach((line, index) => {
    const label = `Defect ${index + 1}${line.defectName.trim() ? ` (${line.defectName.trim()})` : ""}`
    if (!line.defectName.trim()) errors.push(`Defect ${index + 1}: the defect name is required.`)
    const quantity = parseNumber(line.quantity)
    if (quantity == null || Number.isNaN(quantity) || !Number.isInteger(quantity) || quantity < 1) errors.push(`${label}: pieces must be a whole number of 1 or more.`)
    const key = `${defectNameKey(line.defectName)}|${line.severity}`
    if (line.defectName.trim() && seen.has(key)) errors.push(`${label}: the same defect and severity is listed twice.`)
    seen.add(key)
  })
  return errors
}

const optionalNumber = (text: string) => {
  const value = parseNumber(text)
  return value == null || Number.isNaN(value) ? null : value
}

export function buildQualityInspectionPayload(values: QualityInspectionFormValues) {
  return {
    inspectionType: values.inspectionType,
    inspectionDate: values.inspectionDate,
    buyerId: values.buyer?.value ?? null,
    styleId: values.style?.value ?? null,
    jobId: values.job?.value ?? null,
    poId: values.po?.value ?? null,
    colorId: values.color?.value ?? null,
    shipmentId: values.inspectionType === "FINAL" ? (values.shipment?.value ?? null) : null,
    inspectorName: values.inspectorName.trim(),
    inspectionAgency: values.inspectionAgency.trim() || null,
    lotQuantity: wholeOf(values.lotQuantity),
    sampleSize: wholeOf(values.sampleSize),
    majorAql: optionalNumber(values.majorAql),
    minorAql: optionalNumber(values.minorAql),
    acceptCritical: wholeOf(values.acceptCritical),
    acceptMajor: wholeOf(values.acceptMajor),
    acceptMinor: wholeOf(values.acceptMinor),
    remarks: values.remarks.trim() || null,
    fileAttachmentId: values.file?.id ?? null,
    defects: values.defects.map((line) => ({
      defectName: line.defectName.trim().replace(/\s+/g, " "),
      severity: line.severity,
      quantity: wholeOf(line.quantity),
      remarks: line.remarks.trim() || null,
    })),
  }
}

export const inspectionLabel = (record?: Pick<QualityInspectionRecord, "inspectionNo" | "styleNo"> | null) =>
  [record?.inspectionNo, record?.styleNo].filter(Boolean).join(" · ") || "This quality inspection"

/** The job's order and, for a final inspection, the shipment's pieces of the picked lines (GET /order-quantity). */
export type OrderQuantity = { orderQty: number; shipmentQty?: number | null }
