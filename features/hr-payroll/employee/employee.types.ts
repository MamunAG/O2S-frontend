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

export type EmployeeGender = "Male" | "Female" | "Others"

export type EmployeeAddressProfile = {
  address?: string
  policeStation?: string
  postalCode?: string
  country?: string
  district?: string
}

export type EmployeeProfileData = {
  general?: Record<string, unknown> & {
    presentAddress?: EmployeeAddressProfile
    permanentAddress?: EmployeeAddressProfile
  }
  official?: Record<string, unknown>
  rules?: Record<string, unknown>
  custom?: Record<string, string>
  emergencyContacts?: Array<Record<string, unknown>>
  educationRecords?: Array<Record<string, unknown>>
  professionalQualifications?: Array<Record<string, unknown>>
  previousEmployment?: Array<Record<string, unknown>>
  languages?: Array<Record<string, unknown>>
  nominees?: Array<Record<string, unknown>>
  familyMembers?: Array<Record<string, unknown>>
}

export type EmployeeCompanySummary = {
  id: string
  name?: string | null
  displayName?: string | null
  code?: string | null
}

export type EmployeeDesignationSummary = {
  id: string
  designationName?: string | null
}

export type EmployeeDepartmentSummary = {
  id: string
  departmentName?: string | null
}

export type EmployeeRecord = {
  id: string
  organizationId?: string | null
  companyId: string
  imageId?: string | null
  employeeCode: string
  employeeName: string
  designationId?: string | null
  departmentId?: string | null
  phoneNo?: string | null
  email?: string | null
  gender?: EmployeeGender | null
  joiningDate?: string | null
  nidNo?: string | null
  address?: string | null
  remarks?: string | null
  employmentTypeId?: string | null
  gradeId?: string | null
  payGroupId?: string | null
  /** Display only. */
  payGroup?: { id: string; name?: string | null } | null
  workLocationId?: string | null
  supervisorId?: string | null
  /** Display only. */
  supervisorName?: string | null
  /** The login (ASP.NET user) this employee is; the three after it are display only. */
  userId?: string | null
  userName?: string | null
  userFullName?: string | null
  userEmail?: string | null
  dateOfBirth?: string | null
  maritalStatus?: string | null
  taxStatus?: string | null
  taxIdentifier?: string | null
  bankDetails?: string | null
  emergencyContact?: string | null
  probationEndDate?: string | null
  confirmationDate?: string | null
  contractEndDate?: string | null
  separationDate?: string | null
  profile?: EmployeeProfileData | null
  isActive?: boolean
  company?: EmployeeCompanySummary | null
  image?: FileSummary | null
  designation?: EmployeeDesignationSummary | null
  department?: EmployeeDepartmentSummary | null
  created_by_user?: UserSummary | null
  updated_by_user?: UserSummary | null
  created_at?: string | null
  updated_at?: string | null
  deleted_at?: string | null
  deleted_by_id?: string | null
  deleted_by_user?: UserSummary | null
}

// No company filter: the list shows the company selected in the top bar only (the API's CompanyScope).
export type EmployeeFilterValues = {
  employeeCode: string
  employeeName: string
  designationId: string
  departmentId: string
  gender: string
  isActive: string
  /** "true" = linked to a login user, "false" = not linked, "" = all. */
  hasUser: string
}

export type EmployeeFormValues = {
  companyId: string
  imageId: string
  employeeCode: string
  employeeName: string
  designationId: string
  departmentId: string
  phoneNo: string
  email: string
  gender: string
  joiningDate: string
  nidNo: string
  address: string
  remarks: string
  employmentTypeId: string
  gradeId: string
  payGroupId: string
  workLocationId: string
  supervisorId: string
  userId: string
  dateOfBirth: string
  maritalStatus: string
  taxStatus: string
  taxIdentifier: string
  bankDetails: string
  emergencyContact: string
  probationEndDate: string
  confirmationDate: string
  contractEndDate: string
  separationDate: string
  profile: EmployeeProfileData
  isActive: boolean
}

export type EmployeeAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

/** A problem in the uploaded file; `row` is the file's row number (header = 1). */
export type EmployeeUploadError = {
  row: number
  column: string
  value?: string | null
  message: string
}

/** A record the file names: not in the organization ("missing"), or there but inactive (`existingId`). */
export type EmployeeUploadMissingItem = {
  value: string
  reason: "missing" | "inactive"
  rows: number[]
  existingId?: string | null
}

/** `canCreate` / `canUpdate`: what the user may do on that record's own menu. */
export type EmployeeUploadMissingGroup = {
  kind: "department" | "designation" | "employment-type" | "grade" | "pay-group" | "work-location"
  label: string
  menuName: string
  canCreate: boolean
  canUpdate: boolean
  items: EmployeeUploadMissingItem[]
}

export type EmployeeUploadReport = {
  rowCount: number
  /** Rows whose employee code the selected company already has. */
  existingCount?: number
  missing: EmployeeUploadMissingGroup[]
  errors: EmployeeUploadError[]
}

export type EmployeeUploadRow = {
  row: number
  /** What saving the row does; `changes` = the columns an UPDATE changes. */
  action?: "NEW" | "UPDATE" | "UNCHANGED"
  changes?: string[]
  employeeCode: string
  employeeName: string
  designation?: string | null
  department?: string | null
  gender?: string | null
  joiningDate?: string | null
  isActive: boolean
}

export type EmployeeUploadVerified = {
  valid: true
  rowCount: number
  newCount?: number
  updateCount?: number
  unchangedCount?: number
  rows: EmployeeUploadRow[]
}

export type EmployeeUploadSaved = {
  inserted: number
  updated: number
  skipped: number
}

/** Adding (or activating) one missing record from the report. */
export type EmployeeUploadQuickAdd = { status: "saving" } | { status: "saved" } | { status: "failed"; message: string }

/** The key of a missing record in the report's `quickAdds`. */
export function quickAddKey(kind: string, value: string) {
  return `${kind}:${value}`
}

/**
 * The upload dialog: step 1 (verify), its answer, then step 2 (save). `updateExisting` = what the file was checked with: a row
 * whose employee code the company already has updates that employee, instead of being an error.
 */
export type EmployeeUploadState = { updateExisting: boolean } & (
  | { phase: "verifying"; file: File }
  | { phase: "failed"; file: File; message: string }
  | { phase: "report"; file: File; report: EmployeeUploadReport; quickAdds: Record<string, EmployeeUploadQuickAdd> }
  | { phase: "verified"; file: File; verified: EmployeeUploadVerified; forbidden?: boolean }
  | { phase: "saving"; file: File; verified: EmployeeUploadVerified }
)

/** The form's HR master data choices (employment type, grade, work location). */
export type EmployeeSetupOptions = {
  employmentTypes: Array<{ value: string; label: string }>
  grades: Array<{ value: string; label: string }>
  workLocations: Array<{ value: string; label: string }>
}

export const EMPTY_SETUP_OPTIONS: EmployeeSetupOptions = { employmentTypes: [], grades: [], workLocations: [] }

export const EMPTY_FILTERS: EmployeeFilterValues = {
  employeeCode: "",
  employeeName: "",
  designationId: "",
  departmentId: "",
  gender: "",
  isActive: "",
  hasUser: "",
}

export const EMPTY_FORM_VALUES: EmployeeFormValues = {
  companyId: "",
  imageId: "",
  employeeCode: "",
  employeeName: "",
  designationId: "",
  departmentId: "",
  phoneNo: "",
  email: "",
  gender: "",
  joiningDate: "",
  nidNo: "",
  address: "",
  remarks: "",
  employmentTypeId: "",
  gradeId: "",
  payGroupId: "",
  workLocationId: "",
  supervisorId: "",
  userId: "",
  dateOfBirth: "",
  maritalStatus: "",
  taxStatus: "",
  taxIdentifier: "",
  bankDetails: "",
  emergencyContact: "",
  probationEndDate: "",
  confirmationDate: "",
  contractEndDate: "",
  separationDate: "",
  profile: {},
  isActive: true,
}
