// Order Status (backlog M-11): what the O2S routes under /merchandising/order-status answer. Names are the API's DTO
// names; days come as "yyyy-MM-dd" (the adapter cuts O2S's "T00:00:00").

export type OrderStatusType = "ON_TRACK" | "AT_RISK" | "DELAYED" | "SHIPPED"

export type OrderStatusRow = {
  jobId: string
  jobNo: string
  buyerId: string
  buyerName?: string | null
  poId: string
  poNo: string
  styleId: string
  styleNo: string
  styleName?: string | null
  placedWith?: string | null
  orderQty: number
  cutQty: number
  sewnQty: number
  finishedQty: number
  packedQty: number
  shippedQty: number
  shipDate?: string | null
  daysLeft?: number | null
  sewnPerDay: number
  lastProgressDate?: string | null
  lastShippedDate?: string | null
  nextTaskName?: string | null
  nextTaskDate?: string | null
  overdueTasks: number
  status: OrderStatusType
  statusReason: string
}

export type OrderStatusSummary = {
  running: number
  onTrack: number
  atRisk: number
  delayed: number
  shippingIn7Days: number
  shippedThisMonth: number
}

export type OrderStatusTaskState = "DONE" | "OVERDUE" | "DUE_SOON" | "PENDING"

export type OrderStatusTask = {
  tnaDetailId: string
  taskName: string
  plannedDate: string
  actualDate?: string | null
  actualByName?: string | null
  daysLate: number
  state: OrderStatusTaskState
}

export type OrderProgressLine = {
  id?: string | null
  progressDate: string
  colorId: string
  colorName?: string | null
  orderQty: number
  cutQty: number
  sewnQty: number
  finishedQty: number
  packedQty: number
  remarks?: string | null
  createdByName?: string | null
  createdDate?: string | null
  updatedByName?: string | null
  updatedDate?: string | null
}

export type OrderStatusColor = {
  colorId: string
  colorName: string
  orderQty: number
  sizes: Array<{ sizeId: string; sizeName: string; orderQty: number }>
  cutQty: number
  sewnQty: number
  finishedQty: number
  packedQty: number
  shippedQty: number
}

/** A live shipment carrying the PO + style (Shipment screen); SHIPPED / ARRIVED ones are what "shipped" counts. */
export type OrderStatusShipment = {
  id: string
  shipmentNo?: string | null
  status: string
  plannedExFactoryDate?: string | null
  actualExFactoryDate?: string | null
  shipModeName?: string | null
  /** This PO + style's pieces in the shipment. */
  quantity: number
}

export type OrderStatusDetail = {
  row: OrderStatusRow
  tasks: OrderStatusTask[]
  progress: OrderProgressLine[]
  colors: OrderStatusColor[]
  shipments: OrderStatusShipment[]
}

export type OrderProgressDay = {
  progressDate: string
  jobId: string
  poId: string
  styleId: string
  lines: OrderProgressLine[]
  exists: boolean
  jobNo?: string | null
  poNo?: string | null
  styleNo?: string | null
}

/** One PO + style of a job: what a row, the detail and a day of progress are keyed by. */
export type OrderKey = { jobId: string; poId: string; styleId: string }

/** Only properties of the backend's OrderStatusParams ("" = no filter). */
export type OrderStatusFilterValues = {
  /** The factory whose jobs are listed; "" = the one selected in the top bar (the logged-in factory). */
  factoryId: string
  buyerId: string
  jobId: string
  poNo: string
  styleId: string
  fromShipDate: string
  toShipDate: string
  status: string
}

export const EMPTY_FILTERS: OrderStatusFilterValues = {
  factoryId: "",
  buyerId: "",
  jobId: "",
  poNo: "",
  styleId: "",
  fromShipDate: "",
  toShipDate: "",
  status: "",
}

/** What the user may do on the Order Status menu. */
export type OrderStatusAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export type PaginationMeta = {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage?: boolean
  hasPreviousPage?: boolean
}

export const STATUS_LABELS: Record<OrderStatusType, string> = {
  ON_TRACK: "On track",
  AT_RISK: "At risk",
  DELAYED: "Delayed",
  SHIPPED: "Shipped",
}

export const STATUS_BADGE_CLASS: Record<OrderStatusType, string> = {
  ON_TRACK: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  AT_RISK: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  DELAYED: "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  SHIPPED: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
}

export const TASK_STATE_LABELS: Record<OrderStatusTaskState, string> = {
  DONE: "Done",
  OVERDUE: "Overdue",
  DUE_SOON: "Due soon",
  PENDING: "Pending",
}

export const TASK_STATE_BADGE_CLASS: Record<OrderStatusTaskState, string> = {
  DONE: STATUS_BADGE_CLASS.ON_TRACK,
  OVERDUE: STATUS_BADGE_CLASS.DELAYED,
  DUE_SOON: STATUS_BADGE_CLASS.AT_RISK,
  PENDING: "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300",
}

const QTY_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 })

export function formatQty(value?: number | null) {
  return QTY_FORMAT.format(Number(value ?? 0))
}

/** Part of the order, as a whole percentage (0 when there is no order quantity). */
export function percentOf(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0
}

/** A day field ("yyyy-MM-dd…") as "Dec 4, 2026", read as that calendar day (no time-zone shift). */
export function formatDay(value?: string | null) {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null
  if (!match) return "-"
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(day)
}

/** Today on this device as "yyyy-MM-dd". */
export function todayValue() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

export function keyOf(row: OrderKey): OrderKey {
  return { jobId: row.jobId, poId: row.poId, styleId: row.styleId }
}

export function rowId(row: OrderKey) {
  return `${row.jobId}:${row.poId}:${row.styleId}`
}
