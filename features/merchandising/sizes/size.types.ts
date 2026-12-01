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

export type SizeRecord = {
  id: string
  sizeName: string
  serialNo?: number | null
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

/** Only properties of the backend's SizeParams. */
export type SizeFilterValues = {
  sizeName: string
}

export type SizeFormValues = {
  sizeName: string
  /** A whole number as typed; "" = none. */
  serialNo: string
  isActive: boolean
}

/** What a save sends: the quick add on the Jobs page leaves the serial no out. */
export type SizePayload = Omit<SizeFormValues, "serialNo"> & Partial<Pick<SizeFormValues, "serialNo">>

/** What the user may do on the Size Setup menu. */
export type SizeAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: SizeFilterValues = {
  sizeName: "",
}

export const EMPTY_FORM_VALUES: SizeFormValues = {
  sizeName: "",
  serialNo: "",
  isActive: true,
}
