export type ApiResponse<T = unknown> = {
  success: boolean
  message: string
  data?: T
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

/** A member of the selected organization (or a global admin) with how many companies they have. */
export type UserCompanySummaryRecord = {
  userId: string
  userName?: string | null
  fullName?: string | null
  email?: string | null
  isActive: boolean
  /** A global admin or the organization's admin: sees every company without a list. */
  isUnrestricted: boolean
  noOfCompanies: number
  lastChangedDate?: string | null
}

export type UserCompanyRow = {
  companyId: string
  name: string
  displayName: string
  code?: string | null
  isActive: boolean
  isAssigned: boolean
  assignedDate?: string | null
  assignedByName?: string | null
}

/** Every company of the organization, with whether the user has it. */
export type UserCompanyAccessRecord = {
  userId: string
  userName?: string | null
  fullName?: string | null
  isUnrestricted: boolean
  companyIds: string[]
  companies: UserCompanyRow[]
}

/** Only UserToCompanyParams properties (search, isActive). Status: "true" / "false", "" = all. */
export type UserCompanyFilterValues = {
  search: string
  isActive: string
}

export const EMPTY_FILTERS: UserCompanyFilterValues = {
  search: "",
  isActive: "",
}

/** The caller's own companies in the selected organization (the top bar's company switcher). */
export type MyCompaniesRecord = {
  /** A global or organization admin: sees every company of the organization. */
  isUnrestricted: boolean
  /** The user's default company ("Set as default company") while it is one of `companies`; else null. */
  defaultCompanyId?: string | null
  companies: { id: string; name: string; displayName: string; code?: string | null }[]
}
