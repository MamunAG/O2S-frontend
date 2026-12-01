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

export type UserSummary = {
  id?: string | null
  name?: string | null
  user_name?: string | null
  display_name?: string | null
}

export type PaginatedResponse<T> = {
  items: T[]
  meta: PaginationMeta
}

export type MaterialLookupRecord = {
  id: string
  name: string
}

export type FileSummary = {
  id?: string | null
  file_id?: string | null
  file_name?: string | null
  original_name?: string | null
  file_path?: string | null
  file_url?: string | null
  public_url?: string | null
  thumbnail_url?: string | null
  mime_type?: string | null
}

export type MaterialRecord = {
  id: string
  name: string
  code?: string | null
  description?: string | null
  unitId?: string | null
  materialGroupId?: string | null
  imageId?: string | null
  unit?: MaterialLookupRecord | null
  materialGroup?: MaterialLookupRecord | null
  image?: FileSummary | null
  organizationId?: string | null
  isActive?: boolean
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

/** Only properties of the backend's MaterialParams. */
export type MaterialFilterValues = {
  name: string
  code: string
  isActive: string
}

export type MaterialFormValues = {
  name: string
  code: string
  description: string
  unitId: string
  materialGroupId: string
  imageId: string
  isActive: boolean
}

/** What the user may do on the Material menu. */
export type MaterialAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

/** A problem in the uploaded file; `row` is the file's row number (header = 1). */
export type MaterialUploadError = {
  row: number
  column: string
  value?: string | null
  message: string
}

/** A record the file names: not in the organization ("missing"), or there but inactive (`existingId`). */
export type MaterialUploadMissingItem = {
  value: string
  reason: "missing" | "inactive"
  rows: number[]
  existingId?: string | null
}

/** `canCreate` / `canUpdate`: what the user may do on that record's own menu. */
export type MaterialUploadMissingGroup = {
  kind: "unit" | "materialGroup"
  label: string
  menuName: string
  canCreate: boolean
  canUpdate: boolean
  items: MaterialUploadMissingItem[]
}

export type MaterialUploadReport = {
  rowCount: number
  missing: MaterialUploadMissingGroup[]
  errors: MaterialUploadError[]
}

export type MaterialUploadRow = {
  row: number
  name: string
  code?: string | null
  description?: string | null
  unit?: string | null
  materialGroup?: string | null
  isActive: boolean
}

export type MaterialUploadVerified = {
  valid: true
  rowCount: number
  rows: MaterialUploadRow[]
}

export type MaterialUploadSaved = {
  inserted: number
  updated: number
  skipped: number
}

/** Adding (or activating) one missing record from the report. */
export type MaterialUploadQuickAdd = { status: "saving" } | { status: "saved" } | { status: "failed"; message: string }

/** The key of a missing record in the report's `quickAdds`. */
export function quickAddKey(kind: string, value: string) {
  return `${kind}:${value}`
}

/** The upload dialog: step 1 (verify), its answer, then step 2 (save). */
export type MaterialUploadState =
  | { phase: "verifying"; file: File }
  | { phase: "failed"; file: File; message: string }
  | { phase: "report"; file: File; report: MaterialUploadReport; quickAdds: Record<string, MaterialUploadQuickAdd> }
  | { phase: "verified"; file: File; verified: MaterialUploadVerified; forbidden?: boolean }
  | { phase: "saving"; file: File; verified: MaterialUploadVerified }

export const EMPTY_FILTERS: MaterialFilterValues = {
  name: "",
  code: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: MaterialFormValues = {
  name: "",
  code: "",
  description: "",
  unitId: "",
  materialGroupId: "",
  imageId: "",
  isActive: true,
}
