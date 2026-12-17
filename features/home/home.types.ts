// The app's home page: the answer of GET /api/v1/{organizationId}/home/summary/{section} (O2S Features/Home). Each part is
// filled only when the caller may read that part's screen, so every list and figure below can be missing.

export type HomeAmount = { currencyCode: string; amount: number }
export type HomeStatusCount = { status: string; count: number }
export type HomeNamedCount = { name: string; count: number }

export type HomeCount = { key: string; label: string; count: number; recent: number }
export type HomeExchangeRate = {
  fromCurrencyCode: string
  toCurrencyCode: string
  rate: number
  previousRate?: number | null
  currencyDate: string
}
export type HomeOverview = {
  organizationName?: string | null
  counts: HomeCount[]
  exchangeRates: HomeExchangeRate[]
  unreadNotifications: number
}

export type HomeStage = {
  key: string
  label: string
  total: number
  open: number
  overdue: number
  recent: number
  statuses: HomeStatusCount[]
}
export type HomePipeline = { stages: HomeStage[] }

export type HomeLcRow = {
  id: string
  documentNo: string
  lcNo: string
  partyName?: string | null
  currencyCode: string
  value: number
  expiryDate?: string | null
  daysLeft?: number | null
}
export type HomeCashMonth = { month: string; currencyCode: string; received: number; paid: number }
export type HomeCommercial = {
  exportLcOpen?: number | null
  exportLcDraft?: number | null
  exportLcOpenValues?: HomeAmount[] | null
  exportLcExpiring?: HomeLcRow[] | null
  btbOpened?: number | null
  btbDraft?: number | null
  btbOpenedValues?: HomeAmount[] | null
  invoiceDraft?: number | null
  invoiceIssued?: number | null
  invoiceOutstanding?: HomeAmount[] | null
  receivedThisMonth?: HomeAmount[] | null
  paidThisMonth?: HomeAmount[] | null
  cashFlow?: HomeCashMonth[] | null
  claimOpen?: number | null
  claimAgreed?: number | null
  claimOpenValues?: HomeAmount[] | null
}

export type HomeQuality = {
  completed: number
  passed: number
  failed: number
  passRate?: number | null
  drafts: number
  byMonth: Array<{ month: string; passed: number; failed: number }>
  byType: Array<{ inspectionType: string; passed: number; failed: number }>
  topDefects: Array<{ defectName: string; severity: string; quantity: number }>
  latest: Array<{
    id: string
    inspectionNo: string
    inspectionType: string
    inspectionDate: string
    buyerName?: string | null
    styleNo?: string | null
    result?: string | null
  }>
}

export type HomeSourcing = {
  workOrdersByStatus?: HomeStatusCount[] | null
  workOrdersByType?: HomeStatusCount[] | null
  workOrderValueThisMonth?: HomeAmount[] | null
  proformaThisMonth?: number | null
  proformaValueThisMonth?: HomeAmount[] | null
  vendorsByApproval?: HomeStatusCount[] | null
  certificatesExpired?: number | null
  certificatesExpiring?: number | null
  companyQuotationOpen?: number | null
  companyQuotationOverdue?: number | null
  companyQuotationSelected?: number | null
}

export type HomePayrollRun = {
  id: string
  companyName?: string | null
  runType: string
  periodStart: string
  periodEnd: string
  status: string
}
export type HomeHr = {
  activeEmployees?: number | null
  joinedThisMonth?: number | null
  separatedThisMonth?: number | null
  byDepartment?: HomeNamedCount[] | null
  byGender?: HomeNamedCount[] | null
  attendanceDate?: string | null
  attendance?: HomeStatusCount[] | null
  lateToday?: number | null
  leavePending?: number | null
  onLeaveToday?: number | null
  leaveNext7Days?: number | null
  payrollRunsByStatus?: HomeStatusCount[] | null
  latestPayrollRun?: HomePayrollRun | null
}

export type HomeSeverity = "CRITICAL" | "WARNING" | "INFO"
export type HomeAttentionItem = {
  key: string
  severity: HomeSeverity
  module: string
  title: string
  detail?: string | null
  count: number
}

export type HomeActivityEvent = {
  id: string
  action: string
  subjectType: string
  moduleName: string
  actorName?: string | null
  createdAt: string
  /** The rows the same save changed (a job and its lines): 1 = this one only. */
  changeCount: number
}
export type HomeActivity = {
  scope: "organization" | "mine"
  recent: HomeActivityEvent[]
  byDay: Array<{ day: string; count: number }>
  byModule: HomeNamedCount[]
}

export type HomeSummary = {
  today: string
  overview?: HomeOverview | null
  pipeline?: HomePipeline | null
  commercial?: HomeCommercial | null
  quality?: HomeQuality | null
  sourcing?: HomeSourcing | null
  hr?: HomeHr | null
  attention?: HomeAttentionItem[] | null
  activity?: HomeActivity | null
}

const NUMBER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const MONEY = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })

export const formatCount = (value?: number | null) => NUMBER.format(Number(value) || 0)

/** 1,284 / 12.9K / 4.2M: a big standalone figure or an axis tick. */
export function compactNumber(value?: number | null) {
  const number = Number(value) || 0
  return Math.abs(number) < 10000 ? NUMBER.format(number) : COMPACT.format(number)
}

export const formatMoney = (value?: number | null) => MONEY.format(Number(value) || 0)

/** "USD 12,400.00 · EUR 3,100.00", or "-" when nothing. */
export function amountsText(values?: HomeAmount[] | null, compact = false) {
  if (!values?.length) return "-"
  return values.map((v) => `${v.currencyCode} ${compact ? compactNumber(v.amount) : formatMoney(v.amount)}`).join(" · ")
}

/** "2026-12" -> "Dec 26". */
export function monthLabel(month: string) {
  const [year, number] = month.split("-").map(Number)
  if (!year || !number) return month
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit" }).format(new Date(year, number - 1, 1))
}

/** A day the API sends as a date (yyyy-MM-dd...) -> "Dec 17, 2026", read as that day wherever the device is. */
export function formatDay(value?: string | null) {
  if (!value) return "-"
  const [year, month, day] = value.slice(0, 10).split("-").map(Number)
  if (!year || !month || !day) return value
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(year, month - 1, day))
}

/** "3 min ago", "5 h ago", "2 d ago", else the date: when an audit event (UTC) happened. */
export function timeAgo(value: string, now = Date.now()) {
  const at = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`).getTime()
  if (!Number.isFinite(at)) return value
  const minutes = Math.max(0, Math.round((now - at) / 60000))
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days} d ago`
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(at))
}

/** UPPER_SNAKE codes as words: "UNDER_REVIEW" -> "Under review", "FABRIC_PURCHASE" -> "Fabric purchase". */
export function codeLabel(code?: string | null) {
  if (!code) return "-"
  const words = code.replace(/[_-]+/g, " ").trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
