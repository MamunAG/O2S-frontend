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

/** The record as the adapter hands it over: O2S's `buyers` / `styles` navigations renamed `buyer` / `style`. */
export type TechnicalSheetRecord = {
  id: string
  technicalSheetNo: string
  buyerId?: string | null
  buyer?: { id: string; name?: string | null; displayName?: string | null } | null
  styleId?: string | null
  style?: { id: string; styleNo?: string | null; styleName?: string | null } | null
  technicalDate?: string | null
  bodyGsm?: string | null
  neckGsm?: string | null
  sizeName?: string | null
  remarks?: string | null
  created_by_id?: string | null
  updated_by_id?: string | null
  created_by_user?: UserSummary | null
  updated_by_user?: UserSummary | null
  created_at?: string | null
  updated_at?: string | null
}

/** Only properties of the backend's TechnicalSheetParams. */
export type TechnicalSheetFilterValues = {
  technicalSheetNo: string
  buyerId: string
  styleId: string
}

export type TechnicalSheetFormValues = {
  technicalSheetNo: string
  buyerId: string
  styleId: string
  /** "yyyy-MM-dd", "" = none. */
  technicalDate: string
  bodyGsm: string
  neckGsm: string
  /** The sizes the sheet covers, as text ("S-XXL"). */
  sizeName: string
  remarks: string
}

/** What the user may do on the Technical Sheet Entry menu. */
export type TechnicalSheetAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: TechnicalSheetFilterValues = {
  technicalSheetNo: "",
  buyerId: "",
  styleId: "",
}

export const EMPTY_FORM_VALUES: TechnicalSheetFormValues = {
  technicalSheetNo: "",
  buyerId: "",
  styleId: "",
  technicalDate: "",
  bodyGsm: "",
  neckGsm: "",
  sizeName: "",
  remarks: "",
}

/** The buyer's name as the pickers show it. */
export function buyerLabel(record: TechnicalSheetRecord) {
  return record.buyer?.displayName || record.buyer?.name || ""
}

/** A day field ("yyyy-MM-dd…") as "Dec 4, 2026", read as that calendar day (no time-zone shift). */
export function formatSheetDay(value?: string | null) {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null
  if (!match) return "-"
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(day)
}
