// The Merchandising Dashboard and its reports (backend: Features/Merchandising/Dashboard, route
// /{organizationId}/merchandising/dashboard). Names are the API's DTO properties verbatim.

export { dayOf, formatDay, formatMoney, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type DashboardAmount = { currencyId: string; currencyCode?: string | null; amount: number }
export type DashboardMonth = { month: string; orderQty: number; shippedQty: number; balanceQty: number }
export type DashboardBuyer = {
  buyerId: string
  buyerName?: string | null
  orderQty: number
  balanceQty: number
  shippedQty: number
  orderValues: DashboardAmount[]
}
export type DashboardBucket = { bucket: DueBucket; label: string; rowCount: number; balanceQty: number }

export type CommissionTotal = {
  currencyId: string
  currencyCode?: string | null
  rowCount: number
  invoicedAmount: number
  earnedAmount: number
  receivedAmount: number
  balanceAmount: number
}

/** A buyer's margin in one currency: buyer FOB - company FOB on the order placement lines. */
export type DashboardBuyerProfit = {
  buyerId: string
  buyerName?: string | null
  currencyId: string
  currencyCode?: string | null
  placedQty: number
  buyerValue: number
  companyValue: number
  profit: number
  marginPercent: number
}
export type DashboardProfitTotal = Omit<DashboardBuyerProfit, "buyerId" | "buyerName"> & { unpricedQty: number }

export type TnaTaskState = "OVERDUE" | "TODAY" | "UPCOMING" | "LATER"
export const TNA_TASK_STATE_LABELS: Record<TnaTaskState, string> = { OVERDUE: "Missed", TODAY: "Today", UPCOMING: "Upcoming", LATER: "Later" }
export type DashboardTnaTask = {
  tnaDetailId: string
  jobId: string
  jobNo?: string | null
  buyerName?: string | null
  companyName?: string | null
  styleNos?: string | null
  taskId: string
  taskName?: string | null
  plannedDate: string
  state: TnaTaskState
  daysLate: number
  daysLeft: number
  shipDate?: string | null
}
export type DashboardTnaCounts = { overdue: number; today: number; upcoming: number; open: number; upcomingDays: number }

export type DashboardRecentJob = {
  jobId: string
  jobNo?: string | null
  buyerName?: string | null
  companyName?: string | null
  styleNos?: string | null
  quantity: number
  createdDate?: string | null
  createdByName?: string | null
}
export type DashboardRecentPo = {
  poId: string
  poNo?: string | null
  jobId: string
  jobNo?: string | null
  buyerName?: string | null
  quantity: number
  deliveryDate?: string | null
  createdDate?: string | null
  createdByName?: string | null
}
export type DashboardRecentStyle = {
  styleId: string
  styleNo?: string | null
  styleName?: string | null
  buyerName?: string | null
  createdDate?: string | null
  createdByName?: string | null
}

export type DashboardSummary = {
  today: string
  openJobCount: number
  openPoCount: number
  orderQty: number
  shippedQty: number
  openOrderQty: number
  openOrderValues: DashboardAmount[]
  shippedThisMonthQty: number
  shipmentsDueIn7Days: number
  overdueShipments: number
  overduePoStyles: number
  overdueQty: number
  overdueTaskCount: number
  jobsWithOverdueTasks: number
  samplesAwaitingBuyer: number
  overdueSamples: number
  approvalsAwaitingBuyer: number
  overdueApprovals: number
  commission: CommissionTotal[]
  byMonth: DashboardMonth[]
  topBuyers: DashboardBuyer[]
  dueBuckets: DashboardBucket[]
  /** The delivery days the order figures cover (null = every day). */
  fromDeliveryDate?: string | null
  toDeliveryDate?: string | null
  orderValues: DashboardAmount[]
  shippedValues: DashboardAmount[]
  buyersByOrder: DashboardBuyer[]
  buyerProfit: DashboardBuyerProfit[]
  profitTotals: DashboardProfitTotal[]
  tnaCounts: DashboardTnaCounts
  tnaToday: DashboardTnaTask[]
  tnaOverdue: DashboardTnaTask[]
  tnaUpcoming: DashboardTnaTask[]
  latestJobs: DashboardRecentJob[]
  latestPos: DashboardRecentPo[]
  latestStyles: DashboardRecentStyle[]
}

export type GroupBy = "BUYER" | "SEASON" | "COMPANY" | "MONTH" | "STYLE"
export const GROUP_BY_LABELS: Record<GroupBy, string> = {
  BUYER: "Buyer",
  SEASON: "Season",
  COMPANY: "Company",
  MONTH: "Delivery Month",
  STYLE: "Style",
}

export type OrderBookRow = {
  groupBy: GroupBy
  key: string
  label: string
  currencyId: string
  currencyCode?: string | null
  jobCount: number
  poCount: number
  styleCount: number
  orderQty: number
  orderValue: number
  shippedQty: number
  shippedValue: number
  balanceQty: number
  balanceValue: number
  firstDeliveryDate?: string | null
  lastDeliveryDate?: string | null
}

export type OrderBookTotal = {
  currencyId: string
  currencyCode?: string | null
  rowCount: number
  orderQty: number
  orderValue: number
  shippedQty: number
  shippedValue: number
  balanceQty: number
  balanceValue: number
}

export type DueBucket = "OVERDUE" | "DUE_7_DAYS" | "DUE_30_DAYS" | "LATER" | "NO_DATE"
export const DUE_BUCKET_LABELS: Record<DueBucket, string> = {
  OVERDUE: "Overdue",
  DUE_7_DAYS: "Due in 7 days",
  DUE_30_DAYS: "Due in 30 days",
  LATER: "Later",
  NO_DATE: "No delivery date",
}

export type ShipmentPendingRow = {
  jobId: string
  jobNo?: string | null
  companyId: string
  companyName?: string | null
  buyerId: string
  buyerName?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  seasonNames?: string | null
  currencyId: string
  currencyCode?: string | null
  shipDate?: string | null
  daysLeft?: number | null
  dueBucket: DueBucket
  orderQty: number
  shippedQty: number
  balanceQty: number
  balanceValue: number
  plannedQty: number
  unplannedQty: number
  nextExFactoryDate?: string | null
  shipmentNos?: string | null
}

export type ShipmentPendingSummary = {
  rowCount: number
  balanceQty: number
  unplannedQty: number
  buckets: DashboardBucket[]
  balanceValues: DashboardAmount[]
}

export type TnaCellState = "DONE" | "OVERDUE" | "DUE_SOON" | "PENDING"
export type TnaDelayTask = { taskId: string; taskName: string }
export type TnaDelayCell = {
  taskId: string
  tnaDetailId: string
  state: TnaCellState
  daysLate: number
  plannedDate: string
  actualDate?: string | null
}
export type TnaDelayRow = {
  jobId: string
  jobNo?: string | null
  buyerId: string
  buyerName?: string | null
  companyId: string
  companyName?: string | null
  styleNos?: string | null
  shipDate?: string | null
  taskCount: number
  doneCount: number
  overdueCount: number
  lateDoneCount: number
  maxDaysLate: number
  cells: TnaDelayCell[]
}

export type SampleStatusRow = {
  kind: "SAMPLE" | "APPROVAL"
  typeId: string
  typeName: string
  total: number
  open: number
  submitted: number
  approved: number
  approvedWithComments: number
  rejected: number
  cancelled: number
  overdue: number
}
export type SampleOverdue = {
  kind: "SAMPLE" | "APPROVAL"
  id: string
  documentNo?: string | null
  typeName?: string | null
  buyerName?: string | null
  styleNo?: string | null
  status: string
  requestDate: string
  requiredDate: string
  daysOverdue: number
}
export type SampleStatus = { samples: SampleStatusRow[]; approvals: SampleStatusRow[]; overdue: SampleOverdue[]; overdueCount: number }

export type CompanyCapacityMonth = { month: string; bookedQty: number; loadPercent?: number | null }
export type CompanyCapacityRow = {
  supplierId: string
  supplierName?: string | null
  hasVendorProfile: boolean
  approvalStatus?: string | null
  monthlyCapacity?: number | null
  totalBookedQty: number
  peakLoadPercent?: number | null
  overbookedMonths: number
  months: CompanyCapacityMonth[]
}
export type CompanyCapacity = { months: string[]; rows: CompanyCapacityRow[]; totalBookedQty: number; totalCapacity: number }

/** Every filter a report may send (MerchandisingDashboardParams); each report shows the ones it reads. "" = none. */
export type DashboardFilterValues = {
  companyId: string
  buyerId: string
  /** M-20: the buyers of this merchandiser team. */
  merchandiserTeamId: string
  seasonId: string
  supplierId: string
  jobNo: string
  fromDeliveryDate: string
  toDeliveryDate: string
  fromRequestDate: string
  toRequestDate: string
  groupBy: string
  dueBucket: string
  openOnly: string
  unplannedOnly: string
  delayedOnly: string
  includeShipped: string
  placedOnly: string
  /** TNA Tasks: OVERDUE / TODAY / UPCOMING / LATER, "" = every open task. */
  taskState: string
  /** TNA Tasks: how many days after today count as upcoming (default 7). */
  upcomingDays: string
  taskName: string
}

export const EMPTY_DASHBOARD_FILTERS: DashboardFilterValues = {
  companyId: "",
  buyerId: "",
  merchandiserTeamId: "",
  seasonId: "",
  supplierId: "",
  jobNo: "",
  fromDeliveryDate: "",
  toDeliveryDate: "",
  fromRequestDate: "",
  toRequestDate: "",
  groupBy: "",
  dueBucket: "",
  openOnly: "",
  unplannedOnly: "",
  delayedOnly: "",
  includeShipped: "",
  placedOnly: "",
  taskState: "",
  upcomingDays: "",
  taskName: "",
}

/** "2026-12" -> "Dec 2026". */
export function monthLabel(month: string) {
  const [year, number] = month.split("-").map(Number)
  if (!year || !number) return month
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(year, number - 1, 1))
}

const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })

/** 1,284 / 12.9K / 4.2M: a big standalone figure or an axis tick. */
export function compactQty(value?: number | null) {
  const number = Number(value) || 0
  return Math.abs(number) < 10000 ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(number) : COMPACT.format(number)
}
