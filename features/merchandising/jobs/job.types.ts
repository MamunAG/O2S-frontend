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

export type FactorySummary = {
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

export type JobRecord = {
  id: string
  jobNo?: string | null
  jobSerial?: number | null
  factoryId: string
  factory?: FactorySummary | null
  buyerId: string
  buyer?: BuyerSummary | null
  merchandiserId?: string | null
  merchandiser?: EmployeeSummary | null
  ordertype?: OrderType | null
  totalPoQty?: number | null
  poReceiveDate?: string | null
  isActive?: boolean
  /** Commission override (backlog M-17): null = the buyer's, NONE, PERCENT, PER_PIECE. */
  commissionType?: string | null
  commissionRate?: number | null
  commissionPaidBy?: string | null
  jobDetails?: JobDetailRecord[]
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
  factoryId: string
  buyerId: string
  merchandiserId: string
  /** M-19: jobs with a line of this season. */
  seasonId: string
  ordertype: string
  pono: string
  isActive: string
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
  factoryId: string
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
  jobDetails: JobDetailFormValues[]
}

export type JobDialogSectionId = "basic-info" | "details" | "status"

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
  factoryName: string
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
  factoryId: "",
  buyerId: "",
  merchandiserId: "",
  seasonId: "",
  ordertype: "",
  pono: "",
  isActive: "",
}
