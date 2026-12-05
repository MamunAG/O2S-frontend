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

export type SpecialTreatmentRecord = {
  id: string
  code?: string | null
  treatment: string
  sortOrder?: number | null
  isActive?: boolean
  created_by_id?: string | null
  updated_by_id?: string | null
  created_by_user?: UserSummary | null
  updated_by_user?: UserSummary | null
  created_at?: string | null
  updated_at?: string | null
}

/** Only properties of the backend's SpecialTreatmentParams. `isActive` is "true" / "false", "" = all. */
export type SpecialTreatmentFilterValues = {
  code: string
  treatment: string
  isActive: string
}

export type SpecialTreatmentFormValues = {
  code: string
  treatment: string
  sortOrder: string
  isActive: boolean
}

/** What the user may do on the Special Treatment Setup menu. */
export type SpecialTreatmentAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: SpecialTreatmentFilterValues = {
  code: "",
  treatment: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: SpecialTreatmentFormValues = {
  code: "",
  treatment: "",
  sortOrder: "0",
  isActive: true,
}
