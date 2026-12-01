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

export type ModuleEntryRecord = {
  id: string
  moduleName: string
  /** Derived from the name by the adapter; not stored. */
  moduleKey: string
  displayOrder: number
  isActive: boolean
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

/** Only properties of the backend's ModuleParams. */
export type ModuleEntryFilterValues = {
  moduleName: string
  isActive: string
}

export type ModuleEntryFormValues = {
  moduleName: string
  displayOrder: string
  isActive: boolean
}

/** What the user may do on the Module entry menu. */
export type ModuleEntryAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: ModuleEntryFilterValues = {
  moduleName: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: ModuleEntryFormValues = {
  moduleName: "",
  displayOrder: "0",
  isActive: true,
}
