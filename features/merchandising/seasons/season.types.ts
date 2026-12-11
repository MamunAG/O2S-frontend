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

export type SeasonRecord = {
  id: string
  name: string
  description?: string | null
  /** Optional days (yyyy-MM-dd...); the end is not before the start. */
  startDate?: string | null
  endDate?: string | null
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
export type SeasonFilterValues = {
  name: string
  isActive: string
}

export type SeasonFormValues = {
  name: string
  description: string
  /** yyyy-MM-dd, "" = none. */
  startDate: string
  endDate: string
  isActive: boolean
}

export const EMPTY_FILTERS: SeasonFilterValues = {
  name: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: SeasonFormValues = {
  name: "",
  description: "",
  startDate: "",
  endDate: "",
  isActive: true,
}

/** A day as "Dec 11, 2026" ("-" when none). */
export function formatSeasonDay(value?: string | null) {
  if (!value) return "-"
  const day = value.slice(0, 10)
  const parsed = new Date(`${day}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return day
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(parsed)
}

/** "Jan 1, 2026 – Jun 30, 2026", one side alone, or "-". */
export function formatSeasonPeriod(season: Pick<SeasonRecord, "startDate" | "endDate">) {
  if (!season.startDate && !season.endDate) return "-"
  if (!season.endDate) return `From ${formatSeasonDay(season.startDate)}`
  if (!season.startDate) return `Until ${formatSeasonDay(season.endDate)}`
  return `${formatSeasonDay(season.startDate)} – ${formatSeasonDay(season.endDate)}`
}
