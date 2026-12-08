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

export type ForwarderRecord = {
  id: string
  name: string
  contactPerson?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  description?: string | null
  isActive?: boolean

  // Audit names added by crudRules (lib/o2s/crud.ts withAuditNames)
  organizationId?: string | null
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

/** Only properties of the backend's <Thing>Params. isActive is "" (all) | "true" | "false". */
export type ForwarderFilterValues = {
  name: string
  isActive: string
}

export type ForwarderFormValues = {
  name: string
  contactPerson: string
  phone: string
  email: string
  address: string
  description: string
  isActive: boolean
}

export const EMPTY_FILTERS: ForwarderFilterValues = {
  name: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: ForwarderFormValues = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  description: "",
  isActive: true,
}
