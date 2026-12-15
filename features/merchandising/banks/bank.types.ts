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

export type BankRecord = {
  id: string
  name: string
  /** Empty = the bank itself. */
  branchName?: string | null
  swiftCode?: string | null
  routingNo?: string | null
  /** Optional; `countryName` is display only (never sent back). */
  countryId?: string | null
  countryName?: string | null
  /** "bank, branch", display only. */
  displayName?: string | null
  address?: string | null
  contactPerson?: string | null
  phone?: string | null
  email?: string | null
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
export type BankFilterValues = {
  /** The bank's name or branch. */
  name: string
  swiftCode: string
  countryId: string
  isActive: string
}

export type BankFormValues = {
  name: string
  branchName: string
  swiftCode: string
  routingNo: string
  /** The picked country (the combobox's option), null = none. */
  country: { value: string; label: string } | null
  address: string
  contactPerson: string
  phone: string
  email: string
  description: string
  isActive: boolean
}

export const EMPTY_FILTERS: BankFilterValues = {
  name: "",
  swiftCode: "",
  countryId: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: BankFormValues = {
  name: "",
  branchName: "",
  swiftCode: "",
  routingNo: "",
  country: null,
  address: "",
  contactPerson: "",
  phone: "",
  email: "",
  description: "",
  isActive: true,
}
