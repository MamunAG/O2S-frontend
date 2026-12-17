export type ApiResponse<T = unknown> = {
  success: boolean
  message: string
  data?: T
  timestamp?: string
}

export type PaginationMeta = {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export type PaginatedResponse<T> = {
  items: T[]
  meta: PaginationMeta
}

export type UserSummary = {
  id?: string | null
  name?: string | null
  user_name?: string | null
  display_name?: string | null
}

export type EmployeeSummary = {
  id?: string | null
  employeeName?: string | null
  employeeCode?: string | null
}

export type CompanySummary = {
  id?: string | null
  name?: string | null
  displayName?: string | null
}

export type BuyerSummary = {
  id?: string | null
  name?: string | null
  displayName?: string | null
}

export type StyleSummary = {
  id?: string | null
  styleNo?: string | null
  styleName?: string | null
}

export type SizeSummary = {
  id?: string | null
  sizeName?: string | null
}

export type ColorSummary = {
  id?: string | null
  colorName?: string | null
  colorDisplayName?: string | null
}

export type PurchaseOrderSummary = {
  id?: string | null
  pono?: string | null
}

export type OrderType = "Retail" | "Promotional"

export type JobDetailRecord = {
  id: string
  jobId: string
  poId: string
  purchaseOrder?: PurchaseOrderSummary | null
  styleId: string
  style?: StyleSummary | null
  sizeId: string
  size?: SizeSummary | null
  colorId: string
  color?: ColorSummary | null
  /** M-19: the season this line is ordered for (optional); seasonName display only. */
  seasonId?: string | null
  seasonName?: string | null
  quantity?: number | null
  fob?: number | null
  cm?: number | null
  deliveryDate?: string | null
  cuttingLimitPercentage?: number | null
  remarks?: string | null
}

/** M-13: a line of an amendment / correction, as it was (PO, style, colour and size by text). */
export type JobAmendmentLineRecord = {
  id: string
  jobDetailId?: string | null
  changeType: "ADDED" | "REMOVED" | "CHANGED" | string
  poNo: string
  styleNo?: string | null
  colorName?: string | null
  sizeName?: string | null
  previousQuantity?: number | null
  newQuantity?: number | null
  previousFob?: number | null
  newFob?: number | null
  previousCmPerDzn?: number | null
  newCmPerDzn?: number | null
  previousDeliveryDate?: string | null
  newDeliveryDate?: string | null
}

/**
 * M-13: a change saved after the order was confirmed. An AMENDMENT is the buyer's change (numbered, dated, the buyer's
 * reference, file and written confirmation); a CORRECTION puts an entry mistake right (not numbered, dated the day saved).
 */
export type JobAmendmentRecord = {
  id: string
  entryType: "AMENDMENT" | "CORRECTION" | string
  amendmentNo: number
  amendmentDate?: string | null
  reason: string
  buyerReference?: string | null
  fileAttachmentId?: string | null
  fileName?: string | null
  buyerConfirmedDate?: string | null
  buyerConfirmedByName?: string | null
  isBuyerConfirmed?: boolean
  changes?: string | null
  previousQuantity: number
  newQuantity: number
  previousValue: number
  newValue: number
  lines?: JobAmendmentLineRecord[]
  createdByName?: string | null
  createdDate?: string | null
  updatedByName?: string | null
  updatedDate?: string | null
}

export type JobRecord = {
  id: string
  jobNo?: string | null
  jobSerial?: number | null
  companyId: string
  company?: CompanySummary | null
  buyerId: string
  buyer?: BuyerSummary | null
  merchandiserId?: string | null
  merchandiser?: EmployeeSummary | null
  /** M-20: the merchandiser team of the job's buyer (read only). */
  merchandiserTeamId?: string | null
  merchandiserTeamName?: string | null
  ordertype?: OrderType | null
  totalPoQty?: number | null
  poReceiveDate?: string | null
  isActive?: boolean
  /** Commission override (backlog M-17): null = the buyer's, NONE, PERCENT, PER_PIECE. */
  commissionType?: string | null
  commissionRate?: number | null
  commissionPaidBy?: string | null
  /** M-04: the accepted price quotation the job was made from (read only number). */
  priceQuotationId?: string | null
  priceQuotationNo?: string | null
  jobDetails?: JobDetailRecord[]
  /** M-13: the buyer's order confirmation; once confirmed, changes of the lines are amendments or corrections. */
  isConfirmed?: boolean
  confirmedDate?: string | null
  confirmedByName?: string | null
  /** The amendment in force (0 = none) and its date. */
  amendmentNo?: number | null
  lastAmendmentDate?: string | null
  /** Newest first (get by id only). */
  amendments?: JobAmendmentRecord[]
  created_by_id?: string | null
  updated_by_id?: string | null
  deleted_by_id?: string | null
  created_by_user?: UserSummary | null
  updated_by_user?: UserSummary | null
  deleted_by_user?: UserSummary | null
  created_at?: string | null
  updated_at?: string | null
  deleted_at?: string | null
}

export type JobNumberSummary = {
  id: string
  jobNo?: string | null
}

export type JobFilterValues = {
  companyId: string
  buyerId: string
  merchandiserId: string
  /** M-19: jobs with a line of this season. */
  seasonId: string
  /** M-20: jobs whose buyer is on this merchandiser team. */
  merchandiserTeamId: string
  ordertype: string
  pono: string
  isActive: string
  /** M-13: "true" / "false" / "" = all. */
  isConfirmed: string
  isAmended: string
}

export type JobDetailFormValues = {
  id: string
  pono: string
  styleId: string
  styleLabel: string
  sizeId: string
  sizeLabel: string
  colorId: string
  colorLabel: string
  /** M-19: the line's season ("" = none). */
  seasonId: string
  seasonLabel: string
  quantity: string
  fob: string
  cm: string
  deliveryDate: string
  cuttingLimitPercentage: string
  remarks: string
}

export type JobFormValues = {
  jobNo: string
  companyId: string
  buyerId: string
  merchandiserId: string
  ordertype: string
  totalPoQty: string
  poReceiveDate: string
  isActive: boolean
  /** "" = the buyer's rate; see CommissionRateFields. */
  commissionType: string
  commissionRate: string
  commissionPaidBy: string
  /** M-04: an accepted quotation of the job's buyer ("" = none); sent on every save, or an update clears it. */
  priceQuotationId: string
  priceQuotationLabel: string
  jobDetails: JobDetailFormValues[]
  /** Sent only while the job is confirmed and a tracked value changed (`jobTrackedChanges`). */
  amendment: JobAmendmentFormFields
}

/** An uploaded file (the buyer's amendment, a confirmation e-mail ...). */
export type JobFile = { id: string; name: string }

/** How a save of a confirmed job whose lines changed is recorded (M-13). */
export type JobAmendmentFormFields = {
  entryType: "AMENDMENT" | "CORRECTION"
  reason: string
  /** "" = today. */
  date: string
  buyerReference: string
  file: JobFile | null
  buyerConfirmedDate: string
  buyerConfirmedByName: string
}

export const EMPTY_AMENDMENT_FIELDS: JobAmendmentFormFields = {
  entryType: "AMENDMENT",
  reason: "",
  date: "",
  buyerReference: "",
  file: null,
  buyerConfirmedDate: "",
  buyerConfirmedByName: "",
}

export type JobDialogSectionId = "basic-info" | "details" | "confirmation" | "status"

export type JobFormError = {
  section: JobDialogSectionId
  message: string
}

export type JobAiAssistRow = {
  poNumber: string
  styleNo: string
  styleName: string
  color: string
  size: string
  quantity: number | string
  deliveryDate: string | null
  fob: number | string | null
}

export type JobAiAssistResult = {
  rows: JobAiAssistRow[]
}

export type JobPoSummaryRow = {
  id: string
  jobId: string
  jobNo: string
  poNumber: string
  styleNo: string
  styleName: string | null
  sizeName: string
  colorName: string
  quantity: number
  fob: number
  totalFob: number
  cmPerDzn: number
  totalCm: number
  deliveryDate: string | null
  cuttingLimitPercentage: number
  remarks: string | null
  companyName: string
  buyerName: string
  isActive: boolean
}

export type JobPoSummaryGroup = {
  poNumber: string
  jobCount: number
  rowCount: number
  totalQuantity: number
  totalFob: number
  totalCm: number
  rows: JobPoSummaryRow[]
}

export type JobPoSummaryResult = {
  search: string
  totalPoCount: number
  totalJobCount: number
  totalRowCount: number
  totalQuantity: number
  totalFob: number
  totalCm: number
  groups: JobPoSummaryGroup[]
}

export type JobPoDetailsUploadRow = Omit<JobDetailFormValues, "id">

/** A problem in the uploaded PO file; `row` is the file's row number (header = 1). */
export type JobPoUploadError = {
  row: number
  column: string
  value?: string | null
  message: string
}

/**
 * A style, color or size the file names: not in the organization ("missing"), or there but inactive (`existingId`).
 * `fields`: what a quick add needs beyond the value (a style's `styleName` and the organization's default `currencyId`).
 */
export type JobPoUploadMissingItem = {
  value: string
  reason: "missing" | "inactive"
  rows: number[]
  existingId?: string | null
  fields?: Record<string, string | null>
}

/** `canCreate` / `canUpdate`: what the user may do on that record's own menu (Style, Color, Size). */
export type JobPoUploadMissingGroup = {
  kind: "style" | "color" | "size"
  label: string
  menuName: string
  canCreate: boolean
  canUpdate: boolean
  items: JobPoUploadMissingItem[]
}

export type JobPoUploadReport = {
  rowCount: number
  missing: JobPoUploadMissingGroup[]
  errors: JobPoUploadError[]
}

/** Every row matched: the job lines for the form (nothing is saved until the job is). */
export type JobPoUploadVerified = {
  valid: true
  rowCount: number
  rows: JobPoDetailsUploadRow[]
}

export type NextJobNumber = {
  jobNo: string
  jobSerial: number
}

/** Adding (or activating) one missing record from the report. */
export type JobPoUploadQuickAdd = { status: "saving" } | { status: "saved" } | { status: "failed"; message: string }

/** The key of a missing record in the report's `quickAdds`. */
export function quickAddKey(kind: string, value: string) {
  return `${kind}:${value}`
}

/**
 * What makes a job line one line: its PO (case and spacing ignored), style, color and size. The upload refuses a file
 * that repeats one, and a line of the file already in the form updates that line instead of adding it again.
 */
export function jobLineKey(line: Pick<JobDetailFormValues, "pono" | "styleId" | "colorId" | "sizeId">) {
  const po = line.pono.trim().replace(/\s+/g, " ").toUpperCase()
  return [po, line.styleId, line.colorId, line.sizeId].join("|")
}

/** The PO upload dialog: the check, its answer, then adding the lines to the form. */
export type JobPoUploadState =
  | { phase: "verifying"; file: File }
  | { phase: "failed"; file: File; message: string }
  | { phase: "report"; file: File; report: JobPoUploadReport; quickAdds: Record<string, JobPoUploadQuickAdd> }
  | { phase: "verified"; file: File; verified: JobPoUploadVerified }

/** What the user may do on the Job Entry menu. */
export type JobAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: JobFilterValues = {
  companyId: "",
  buyerId: "",
  merchandiserId: "",
  seasonId: "",
  merchandiserTeamId: "",
  ordertype: "",
  pono: "",
  isActive: "",
  isConfirmed: "",
  isAmended: "",
}

/** What a save would change of what the buyer confirmed (the API records an amendment / correction for it). */
export type JobTrackedChanges = {
  changed: number
  added: number
  removed: number
  companyChanged: boolean
  /** One line in words: "2 line(s) changed (quantity, FOB) · 1 added · company changed". */
  summary: string
}

const sameNumber = (a: number | string | null | undefined, b: number | string | null | undefined) =>
  (Number(a) || 0) === (Number(b) || 0)
const sameDay = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").slice(0, 10) === (b ?? "").slice(0, 10)

/**
 * The stored job against the form: lines paired by PO + style + colour + size (as the API pairs them), their quantity,
 * FOB, CM and delivery date compared, lines added / removed, and the company. Null when nothing tracked changed.
 */
export function jobTrackedChanges(record: JobRecord | null, values: JobFormValues): JobTrackedChanges | null {
  if (!record) return null
  const free = new Map<string, JobDetailRecord[]>()
  for (const line of record.jobDetails ?? []) {
    const key = jobLineKey({ pono: line.purchaseOrder?.pono ?? "", styleId: line.styleId ?? "", colorId: String(line.colorId ?? ""), sizeId: String(line.sizeId ?? "") })
    free.set(key, [...(free.get(key) ?? []), line])
  }
  let changed = 0
  let added = 0
  const fields = new Set<string>()
  for (const line of values.jobDetails) {
    const old = free.get(jobLineKey(line))?.shift()
    if (!old) {
      added += 1
      continue
    }
    const differs: string[] = []
    if (!sameNumber(old.quantity, line.quantity)) differs.push("quantity")
    if (!sameNumber(old.fob, line.fob)) differs.push("FOB")
    if (!sameNumber(old.cm, line.cm)) differs.push("CM")
    if (!sameDay(old.deliveryDate, line.deliveryDate)) differs.push("delivery date")
    if (differs.length) {
      changed += 1
      differs.forEach((field) => fields.add(field))
    }
  }
  const removed = [...free.values()].reduce((total, rest) => total + rest.length, 0)
  const companyChanged = Boolean(record.companyId) && record.companyId !== values.companyId
  if (!changed && !added && !removed && !companyChanged) return null
  const parts = [
    changed ? `${changed} line(s) changed (${[...fields].join(", ")})` : "",
    added ? `${added} added` : "",
    removed ? `${removed} removed` : "",
    companyChanged ? "company changed" : "",
  ].filter(Boolean)
  return { changed, added, removed, companyChanged, summary: parts.join(" · ") }
}
