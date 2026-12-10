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

export type CountrySummary = {
  id?: string | null
  name?: string | null
}

export type BuyerRecord = {
  id: string
  name: string
  displayName: string
  contact?: string | null
  email?: string | null
  countryId?: string | null
  address?: string | null
  remarks?: string | null
  isActive?: boolean
  /** Commission (backlog M-17): PERCENT / PER_PIECE, null = none. */
  commissionType?: string | null
  commissionRate?: number | null
  commissionPaidBy?: string | null
  country?: CountrySummary | null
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

/** Only properties of the backend's BuyerParams. isActive ("" | "true" | "false") is for other pages' buyer lookups. */
export type BuyerFilterValues = {
  name: string
  displayName: string
  countryId: string
  isActive: string
}

export type BuyerFormValues = {
  name: string
  displayName: string
  contact: string
  email: string
  countryId: string
  address: string
  remarks: string
  isActive: boolean
  /** "" = no commission; see CommissionRateFields. */
  commissionType: string
  commissionRate: string
  commissionPaidBy: string
}

/** What the user may do on the Buyer Setup menu. */
export type BuyerAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: BuyerFilterValues = {
  name: "",
  displayName: "",
  countryId: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: BuyerFormValues = {
  name: "",
  displayName: "",
  contact: "",
  email: "",
  countryId: "",
  address: "",
  remarks: "",
  isActive: true,
  commissionType: "",
  commissionRate: "",
  commissionPaidBy: "BUYER",
}
