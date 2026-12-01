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

export type GmtCostScopeRecord = {
  id: string
  name: string
  costDescription?: string | null
  sortOrder?: number | null
  isProcessCost?: boolean
  isGmtProcess?: boolean
  isOtherTypeCost?: boolean
  isCommission?: boolean
  isCommissionPercentage?: boolean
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

/** Only properties of the backend's GmtCostScopeParams. isActive ("" | "true" | "false") is for other callers; the page has no Status filter. */
export type GmtCostScopeFilterValues = {
  name: string
  isActive: string
}

export type GmtCostScopeFormValues = {
  name: string
  costDescription: string
  sortOrder: string
  /** The role flags: which pickers of GMT Costing / Budget list the scope. It can have more than one. */
  isProcessCost: boolean
  isGmtProcess: boolean
  isOtherTypeCost: boolean
  isCommission: boolean
  /** Only a commission can be a percentage. */
  isCommissionPercentage: boolean
  isActive: boolean
}

/** What the user may do on the GMT Cost Scope Setup menu. */
export type GmtCostScopeAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: GmtCostScopeFilterValues = {
  name: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: GmtCostScopeFormValues = {
  name: "",
  costDescription: "",
  sortOrder: "0",
  isProcessCost: false,
  isGmtProcess: false,
  isOtherTypeCost: false,
  isCommission: false,
  isCommissionPercentage: false,
  isActive: true,
}
