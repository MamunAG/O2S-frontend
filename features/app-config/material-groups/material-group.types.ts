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

export type MaterialGroupRecord = {
  id: string
  name: string
  description?: string | null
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

/** Only properties of the backend's MaterialGroupParams. */
export type MaterialGroupFilterValues = {
  name: string
  isActive: string
}

export type MaterialGroupFormValues = {
  name: string
  description: string
  isActive: boolean
}

/** What the user may do on the Material group menu. */
export type MaterialGroupAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: MaterialGroupFilterValues = {
  name: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: MaterialGroupFormValues = {
  name: "",
  description: "",
  isActive: true,
}
