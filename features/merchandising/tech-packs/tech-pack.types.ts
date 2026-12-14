// Tech Pack (backlog M-06): a style's measurement spec, as the O2S routes under /merchandising/tech-pack answer and take
// it (TechPackDto, TechPackPomDto, TechPackFileDto, TechPackRevisionDto). One live tech pack per style; points of measure
// (POMs) and files are reconciled by id, a POM's size values by size. Saving an APPROVED one is a revision: the API wants
// `revisionReason`, writes a revision row with the changes and puts it back to DRAFT. Days come as "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { newKey, option, parseNumber } from "@/features/merchandising/export-lcs/export-lc.types"
import { dayOf } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export const TECH_PACK_UNITS = [
  { value: "CM", label: "cm" },
  { value: "INCH", label: "inch" },
]

export const unitLabel = (unit?: string | null) => TECH_PACK_UNITS.find((item) => item.value === unit)?.label ?? (unit || "cm")

export const TECH_PACK_STATUSES = [
  { value: "DRAFT", label: "Draft" },
  { value: "APPROVED", label: "Approved" },
]

/** TechPackFileTypes, labelled as TechPackFileTypes.Label. */
export const TECH_PACK_FILE_TYPES = [
  { value: "TECH_PACK", label: "Tech pack" },
  { value: "SKETCH", label: "Sketch" },
  { value: "ARTWORK", label: "Artwork" },
  { value: "MEASUREMENT", label: "Measurement chart" },
  { value: "PATTERN", label: "Pattern" },
  { value: "OTHER", label: "Other" },
]

export const fileTypeLabel = (type?: string | null) => TECH_PACK_FILE_TYPES.find((item) => item.value === type)?.label ?? (type || "Other")

/** A column of the chart: the style's sizes in order, then sizes no longer on the style that still hold values. */
export type TechPackSize = { id: string; name: string; isOnStyle: boolean }

export type TechPackPom = {
  id: string
  pomCode?: string | null
  pomName: string
  howToMeasure?: string | null
  toleranceMinus: number
  tolerancePlus: number
  gradeIncrement?: number | null
  isCritical: boolean
  remarks?: string | null
  values: { sizeId: string; value: number }[]
}

export type TechPackFile = {
  id: string
  fileAttachmentId: string
  fileName?: string | null
  fileType: string
  description?: string | null
  createdDate?: string | null
  createdByName?: string | null
}

export type TechPackRevision = {
  id: string
  revisionNo: number
  revisionDate?: string | null
  reason?: string | null
  changes?: string | null
  createdByName?: string | null
  createdDate?: string | null
  updatedDate?: string | null
}

export type TechPackRecord = {
  id: string
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  styleImageId?: string | null
  buyerId?: string | null
  buyerName?: string | null
  description?: string | null
  measurementUnit?: string | null
  baseSizeId?: string | null
  baseSizeName?: string | null
  fabricDetails?: string | null
  constructionNotes?: string | null
  trimDetails?: string | null
  careInstructions?: string | null
  remarks?: string | null
  status?: string | null
  revisionNo: number
  lastRevisionDate?: string | null
  approvedDate?: string | null
  buyerApprovedByName?: string | null
  approvalNote?: string | null
  approvedByName?: string | null
  sizes?: TechPackSize[]
  poms?: TechPackPom[]
  files?: TechPackFile[]
  revisions?: TechPackRevision[]
  pomCount: number
  fileCount: number
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** TechPackParams (styleNo = number or name; pomName = any point; isRevised "true" / "false"). */
export type TechPackFilterValues = {
  styleNo: string
  pomName: string
  status: string
  measurementUnit: string
  isRevised: string
}

export const EMPTY_FILTERS: TechPackFilterValues = { styleNo: "", pomName: "", status: "", measurementUnit: "", isRevised: "" }

export type AttachedFile = { id: string; name: string }

export type TechPackPomValues = {
  key: string
  id: string
  pomCode: string
  pomName: string
  howToMeasure: string
  toleranceMinus: string
  tolerancePlus: string
  gradeIncrement: string
  isCritical: boolean
  remarks: string
  /** By size id; "" = no value. */
  values: Record<string, string>
}

export type TechPackFileValues = {
  key: string
  id: string
  file: AttachedFile | null
  fileType: string
  description: string
  createdDate: string
  createdByName: string
}

export type TechPackFormValues = {
  style: AppComboboxOption | null
  /** The chart's columns (create: loaded when the style is picked). */
  sizes: TechPackSize[]
  sizesLoading: boolean
  description: string
  measurementUnit: string
  baseSizeId: string
  fabricDetails: string
  constructionNotes: string
  trimDetails: string
  careInstructions: string
  remarks: string
  /** The status as stored: APPROVED makes the next save a revision. */
  storedStatus: string
  revisionReason: string
  poms: TechPackPomValues[]
  files: TechPackFileValues[]
}

/** What the form shows of the stored tech pack (read only). */
export type TechPackFormInfo = {
  id: string
  styleNo: string
  styleName: string
  buyerName: string
  status: string
  revisionNo: number
  lastRevisionDate: string
  approvedDate: string
  buyerApprovedByName: string
  approvalNote: string
  approvedByName: string
  revisions: TechPackRevision[]
}

export function emptyPom(): TechPackPomValues {
  return {
    key: newKey("tech-pack-pom"),
    id: "",
    pomCode: "",
    pomName: "",
    howToMeasure: "",
    toleranceMinus: "",
    tolerancePlus: "",
    gradeIncrement: "",
    isCritical: false,
    remarks: "",
    values: {},
  }
}

export function emptyFile(): TechPackFileValues {
  return { key: newKey("tech-pack-file"), id: "", file: null, fileType: "TECH_PACK", description: "", createdDate: "", createdByName: "" }
}

export function emptyFormValues(): TechPackFormValues {
  return {
    style: null,
    sizes: [],
    sizesLoading: false,
    description: "",
    measurementUnit: "CM",
    baseSizeId: "",
    fabricDetails: "",
    constructionNotes: "",
    trimDetails: "",
    careInstructions: "",
    remarks: "",
    storedStatus: "",
    revisionReason: "",
    poms: [],
    files: [],
  }
}

const numberText = (value?: number | null) => (value == null ? "" : String(value))

export const styleLabel = (record?: Pick<TechPackRecord, "styleNo" | "styleName"> | null) =>
  [record?.styleNo, record?.styleName].filter(Boolean).join(" · ") || "This tech pack"

export function recordToFormValues(record: TechPackRecord): TechPackFormValues {
  return {
    style: option(record.styleId, record.styleNo),
    sizes: record.sizes ?? [],
    sizesLoading: false,
    description: record.description ?? "",
    measurementUnit: record.measurementUnit || "CM",
    baseSizeId: record.baseSizeId ?? "",
    fabricDetails: record.fabricDetails ?? "",
    constructionNotes: record.constructionNotes ?? "",
    trimDetails: record.trimDetails ?? "",
    careInstructions: record.careInstructions ?? "",
    remarks: record.remarks ?? "",
    storedStatus: record.status || "DRAFT",
    revisionReason: "",
    poms: (record.poms ?? []).map((pom) => ({
      key: newKey("tech-pack-pom"),
      id: pom.id,
      pomCode: pom.pomCode ?? "",
      pomName: pom.pomName ?? "",
      howToMeasure: pom.howToMeasure ?? "",
      toleranceMinus: numberText(pom.toleranceMinus),
      tolerancePlus: numberText(pom.tolerancePlus),
      gradeIncrement: numberText(pom.gradeIncrement),
      isCritical: Boolean(pom.isCritical),
      remarks: pom.remarks ?? "",
      values: Object.fromEntries((pom.values ?? []).map((cell) => [cell.sizeId, String(cell.value)])),
    })),
    files: (record.files ?? []).map((file) => ({
      key: newKey("tech-pack-file"),
      id: file.id,
      file: file.fileAttachmentId ? { id: file.fileAttachmentId, name: file.fileName || "attachment" } : null,
      fileType: file.fileType || "OTHER",
      description: file.description ?? "",
      createdDate: file.createdDate ?? "",
      createdByName: file.createdByName ?? "",
    })),
  }
}

export const recordToFormInfo = (record: TechPackRecord): TechPackFormInfo => ({
  id: record.id,
  styleNo: record.styleNo ?? "",
  styleName: record.styleName ?? "",
  buyerName: record.buyerName ?? "",
  status: record.status || "DRAFT",
  revisionNo: record.revisionNo ?? 0,
  lastRevisionDate: dayOf(record.lastRevisionDate),
  approvedDate: dayOf(record.approvedDate),
  buyerApprovedByName: record.buyerApprovedByName ?? "",
  approvalNote: record.approvalNote ?? "",
  approvedByName: record.approvedByName ?? "",
  revisions: record.revisions ?? [],
})

const isBlankPom = (pom: TechPackPomValues) =>
  !pom.id &&
  !pom.pomCode.trim() &&
  !pom.pomName.trim() &&
  !pom.howToMeasure.trim() &&
  !pom.toleranceMinus.trim() &&
  !pom.tolerancePlus.trim() &&
  !Object.values(pom.values).some((value) => value.trim())

const isBlankFile = (file: TechPackFileValues) => !file.id && !file.file && !file.description.trim()

const cleanName = (text: string) => text.trim().replace(/\s+/g, " ")

/** The cells of a POM that hold a value, for the chart's sizes only. */
function valuesOf(pom: TechPackPomValues, sizes: TechPackSize[]) {
  return sizes
    .map((size) => ({ size, text: (pom.values[size.id] ?? "").trim() }))
    .filter((cell) => cell.text)
}

/** The checks TechPackValidator / TechPackRows make that the form can make first. */
export function formErrors(values: TechPackFormValues) {
  const errors: string[] = []
  if (!values.style) errors.push("Pick the style this tech pack is for.")
  if (values.sizesLoading) errors.push("Wait for the style's sizes to load.")
  if (values.storedStatus === "APPROVED" && !values.revisionReason.trim())
    errors.push("This tech pack is approved: say why it is being revised (Revision reason) before saving.")
  const names = new Set<string>()
  const codes = new Set<string>()
  values.poms.filter((pom) => !isBlankPom(pom)).forEach((pom, index) => {
    const at = `Point ${index + 1}${pom.pomName.trim() ? ` (${cleanName(pom.pomName)})` : ""}`
    const name = cleanName(pom.pomName).toLowerCase()
    if (!name) errors.push(`${at}: the point of measure needs a name.`)
    else if (names.has(name)) errors.push(`${at}: the name is used by another point.`)
    else names.add(name)
    const code = pom.pomCode.trim().toLowerCase()
    if (code) {
      if (codes.has(code)) errors.push(`${at}: the code ${pom.pomCode.trim()} is used by another point.`)
      else codes.add(code)
    }
    for (const [label, text] of [
      ["Tolerance -", pom.toleranceMinus],
      ["Tolerance +", pom.tolerancePlus],
    ] as const) {
      const value = parseNumber(text)
      if (value != null && (Number.isNaN(value) || value < 0 || value > 999)) errors.push(`${at}: ${label} must be a number from 0 to 999.`)
    }
    const grade = parseNumber(pom.gradeIncrement)
    if (grade != null && (Number.isNaN(grade) || Math.abs(grade) > 999)) errors.push(`${at}: the grade step must be a number from -999 to 999.`)
    for (const cell of valuesOf(pom, values.sizes)) {
      const value = Number(cell.text)
      if (!Number.isFinite(value) || value <= 0 || value >= 10000) errors.push(`${at}: ${cell.size.name} must be a measurement above 0.`)
    }
  })
  values.files.filter((file) => !isBlankFile(file)).forEach((file, index) => {
    if (!file.file) errors.push(`File ${index + 1}: attach the file or remove the row.`)
  })
  return errors
}

export function buildTechPackPayload(values: TechPackFormValues) {
  return {
    styleId: values.style?.value ?? null,
    description: values.description.trim() || null,
    measurementUnit: values.measurementUnit || "CM",
    baseSizeId: values.baseSizeId || null,
    fabricDetails: values.fabricDetails.trim() || null,
    constructionNotes: values.constructionNotes.trim() || null,
    trimDetails: values.trimDetails.trim() || null,
    careInstructions: values.careInstructions.trim() || null,
    remarks: values.remarks.trim() || null,
    revisionReason: values.storedStatus === "APPROVED" ? values.revisionReason.trim() || null : null,
    poms: values.poms
      .filter((pom) => !isBlankPom(pom))
      .map((pom) => ({
        id: pom.id || null,
        pomCode: pom.pomCode.trim() || null,
        pomName: cleanName(pom.pomName),
        howToMeasure: pom.howToMeasure.trim() || null,
        toleranceMinus: parseNumber(pom.toleranceMinus) ?? 0,
        tolerancePlus: parseNumber(pom.tolerancePlus) ?? 0,
        gradeIncrement: parseNumber(pom.gradeIncrement),
        isCritical: pom.isCritical,
        remarks: pom.remarks.trim() || null,
        values: valuesOf(pom, values.sizes).map((cell) => ({ sizeId: cell.size.id, value: Number(cell.text) })),
      })),
    files: values.files
      .filter((file) => !isBlankFile(file))
      .map((file) => ({
        id: file.id || null,
        fileAttachmentId: file.file?.id ?? null,
        fileType: file.fileType || "OTHER",
        description: file.description.trim() || null,
      })),
  }
}

const round3 = (value: number) => Math.round(value * 1000) / 1000

/**
 * The grading helper: for every point with a value in the base size and a grade step, each other size of the style gets
 * base + (its place - the base's place) x step, its earlier value replaced. Points without either are left as they are.
 */
export function gradeFromBase(values: TechPackFormValues): { poms: TechPackPomValues[]; graded: number } {
  const onStyle = values.sizes.filter((size) => size.isOnStyle)
  const baseIndex = onStyle.findIndex((size) => size.id === values.baseSizeId)
  if (baseIndex < 0) return { poms: values.poms, graded: 0 }
  let graded = 0
  const poms = values.poms.map((pom) => {
    const base = parseNumber(pom.values[values.baseSizeId] ?? "")
    const step = parseNumber(pom.gradeIncrement)
    if (base == null || step == null || Number.isNaN(base) || Number.isNaN(step) || base <= 0) return pom
    graded += 1
    const next = { ...pom.values }
    onStyle.forEach((size, index) => {
      if (index === baseIndex) return
      const value = round3(base + (index - baseIndex) * step)
      next[size.id] = value > 0 ? String(value) : ""
    })
    return { ...pom, values: next }
  })
  return { poms, graded }
}

/** "± 1" when both sides match, else "-0.5 / +1". */
export function toleranceText(minus?: number | string | null, plus?: number | string | null) {
  const low = Number(minus ?? 0) || 0
  const high = Number(plus ?? 0) || 0
  if (!low && !high) return "-"
  return low === high ? `± ${low}` : `-${low} / +${high}`
}
