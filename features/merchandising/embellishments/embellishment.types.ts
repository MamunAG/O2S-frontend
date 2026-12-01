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

export type EmbellishmentRecord = {
  id: string
  name: string
  remarks?: string | null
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

/** Only properties of the backend's EmbellishmentParams. */
export type EmbellishmentFilterValues = {
  name: string
}

export type EmbellishmentFormValues = {
  name: string
  remarks: string
  isActive: boolean
}

/** What the user may do on the Embellishment menu. */
export type EmbellishmentAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: EmbellishmentFilterValues = {
  name: "",
}

export const EMPTY_FORM_VALUES: EmbellishmentFormValues = {
  name: "",
  remarks: "",
  isActive: true,
}
