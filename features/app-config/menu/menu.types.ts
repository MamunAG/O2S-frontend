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

export type MenuRecord = {
  id: string
  menuName: string
  menuPath?: string | null
  moduleId: string
  /** The module's O2S name, as the module picker lists it. */
  moduleName?: string | null
  moduleEntry?: {
    id: string
    moduleName: string
    moduleKey: string
  } | null
  /** Always null: O2S has no menu description (the IAM screens still read it). */
  description?: string | null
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

/** Only properties of the backend's MenuParams. */
export type MenuFilterValues = {
  menuName: string
  isActive: string
}

export type MenuFormValues = {
  menuName: string
  moduleId: string
  displayOrder: string
  isActive: boolean
}

/** What the user may do on the Menu menu. */
export type MenuAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: MenuFilterValues = {
  menuName: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: MenuFormValues = {
  menuName: "",
  moduleId: "",
  displayOrder: "0",
  isActive: true,
}
