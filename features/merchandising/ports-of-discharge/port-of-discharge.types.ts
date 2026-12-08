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

export type PortOfDischargeRecord = {
  id: string
  name: string
  /** Optional; `country` is the API's `countries`, display only (never sent back). */
  countryId?: string | null
  country?: { id: string; name?: string | null } | null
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
export type PortOfDischargeFilterValues = {
  name: string
  isActive: string
}

export type PortOfDischargeFormValues = {
  name: string
  /** The picked country (the combobox's option), null = none. */
  country: { value: string; label: string } | null
  description: string
  isActive: boolean
}

export const EMPTY_FILTERS: PortOfDischargeFilterValues = {
  name: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: PortOfDischargeFormValues = {
  name: "",
  country: null,
  description: "",
  isActive: true,
}
