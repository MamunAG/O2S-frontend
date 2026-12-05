// Work Order (backlog M-10): what the O2S routes under /merchandising/work-order answer and take. Names are the API's
// DTO names (WorkOrderDto, WorkOrderDetailsDto); days come as "yyyy-MM-dd" (the adapter cuts O2S's "T00:00:00").

export type WorkOrderStatus = "DRAFT" | "ISSUED" | "ACKNOWLEDGED" | "CANCELLED"

export const WORK_ORDER_STATUS_LABELS: Record<WorkOrderStatus, string> = {
  DRAFT: "Draft",
  ISSUED: "Issued",
  ACKNOWLEDGED: "Acknowledged",
  CANCELLED: "Cancelled",
}

/** WorkOrderShipModes on the API. */
export const WORK_ORDER_SHIP_MODES = [
  { value: "SEA", label: "Sea" },
  { value: "AIR", label: "Air" },
  { value: "ROAD", label: "Road" },
  { value: "SEA_AIR", label: "Sea-Air" },
  { value: "COURIER", label: "Courier" },
] as const

export const DELIVERY_TERMS = ["FOB", "CFR", "CIF", "CPT", "DAP", "DDP", "EXW", "FCA"] as const

export type WorkOrderDetail = {
  id: string
  workOrderId?: string | null
  orderPlacementDetailId: string
  poId?: string | null
  poNo?: string | null
  styleId?: string | null
  styleNo?: string | null
  styleName?: string | null
  colorId?: string | null
  colors?: { colorName?: string | null } | null
  sizeId?: string | null
  sizes?: { sizeName?: string | null } | null
  placedQuantity: number
  availableQuantity: number
  quantity: number
  unitPrice: number
  cmPerDzn: number
  amount: number
  shipmentDate?: string | null
  remarks?: string | null
}

export type WorkOrderRevision = {
  id: string
  revisionNo: number
  reason: string
  previousStatus?: string | null
  createdDate?: string | null
  createdByName?: string | null
}

export type WorkOrderRecord = {
  id: string
  orderPlacementId: string
  woSerial?: number | null
  woNo?: string | null
  woDate: string
  jobId?: string | null
  jobNo?: string | null
  buyerId?: string | null
  buyers?: { name?: string | null; displayName?: string | null } | null
  factoryId?: string | null
  factories?: { name?: string | null; code?: string | null } | null
  currencyId?: string | null
  currencies?: { currencyCode?: string | null; currencyName?: string | null } | null
  deliveryTerms?: string | null
  paymentTerms?: string | null
  shipMode?: string | null
  portOfLoading?: string | null
  finalDestination?: string | null
  termsAndConditions?: string | null
  remarks?: string | null
  status: WorkOrderStatus
  revisionNo: number
  issuedDate?: string | null
  issuedByName?: string | null
  acknowledgedDate?: string | null
  acknowledgedByName?: string | null
  acknowledgementRemarks?: string | null
  cancelledDate?: string | null
  cancelReason?: string | null
  totalQuantity: number
  totalAmount: number
  details: WorkOrderDetail[]
  revisions: WorkOrderRevision[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** GET /placements: the selected factory's placements, with what is placed and already ordered. */
export type WorkOrderPlacementOption = {
  id: string
  jobNo?: string | null
  placementDate: string
  buyerName?: string | null
  factoryName?: string | null
  currencyCode?: string | null
  placedQuantity: number
  workOrderQuantity: number
}

/** WorkOrderParams. */
export type WorkOrderFilterValues = {
  woNo: string
  poNo: string
  buyerId: string
  jobId: string
  factoryId: string
  status: string
  fromWoDate: string
  toWoDate: string
}

export const EMPTY_FILTERS: WorkOrderFilterValues = {
  woNo: "",
  poNo: "",
  buyerId: "",
  jobId: "",
  factoryId: "",
  status: "",
  fromWoDate: "",
  toWoDate: "",
}

export type WorkOrderLineFormValues = {
  /** The saved line's id; "" for a new line. */
  id: string
  /** A client key for React and the grid. */
  key: string
  orderPlacementDetailId: string
  poNo: string
  style: string
  color: string
  size: string
  placedQuantity: number
  availableQuantity: number
  quantity: string
  unitPrice: string
  cmPerDzn: string
  shipmentDate: string
  remarks: string
}

export type WorkOrderFormValues = {
  orderPlacementId: string
  woDate: string
  deliveryTerms: string
  paymentTerms: string
  shipMode: string
  portOfLoading: string
  finalDestination: string
  termsAndConditions: string
  remarks: string
  revisionReason: string
  lines: WorkOrderLineFormValues[]
}

/** What the form shows of the record it edits (read only). */
export type WorkOrderFormInfo = {
  woNo: string
  status: WorkOrderStatus
  revisionNo: number
  jobNo: string
  buyer: string
  factory: string
  currency: string
  issuedDate: string
  acknowledged: string
  cancelled: string
  revisions: WorkOrderRevision[]
}

export type WorkOrderAccessRules = {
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
}

export function todayValue() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function dayOf(value?: string | null) {
  return value ? String(value).slice(0, 10) : ""
}

const NUMBER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 })
const MONEY = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatQty(value?: number | null) {
  return NUMBER.format(Number(value) || 0)
}

export function formatMoney(value?: number | null) {
  return MONEY.format(Number(value) || 0)
}

export function formatDay(value?: string | null) {
  if (!value) return "-"
  const parsed = new Date(`${dayOf(value)}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return dayOf(value)
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(parsed)
}

export function styleLabel(styleNo?: string | null, styleName?: string | null) {
  return [styleNo?.trim(), styleName?.trim()].filter(Boolean).join(" - ")
}

export function statusLabel(status?: string | null) {
  return WORK_ORDER_STATUS_LABELS[status as WorkOrderStatus] ?? status ?? ""
}

export function shipModeLabel(value?: string | null) {
  return WORK_ORDER_SHIP_MODES.find((mode) => mode.value === value)?.label ?? value ?? ""
}

export function buyerLabel(record: Pick<WorkOrderRecord, "buyers">) {
  return record.buyers?.displayName?.trim() || record.buyers?.name?.trim() || "-"
}

export function factoryLabel(record: Pick<WorkOrderRecord, "factories">) {
  return [record.factories?.code?.trim(), record.factories?.name?.trim()].filter(Boolean).join(" - ") || "-"
}

export function poLabel(record: Pick<WorkOrderRecord, "details">) {
  const values = (record.details ?? []).map((detail) => detail.poNo?.trim()).filter((value): value is string => Boolean(value))
  return values.length ? [...new Set(values)].join(", ") : "-"
}

/** The record as the form's values: lines keep their saved ids so an update keeps them. */
export function recordToFormValues(record: WorkOrderRecord): WorkOrderFormValues {
  return {
    orderPlacementId: record.orderPlacementId,
    woDate: dayOf(record.woDate) || todayValue(),
    deliveryTerms: record.deliveryTerms ?? "",
    paymentTerms: record.paymentTerms ?? "",
    shipMode: record.shipMode ?? "",
    portOfLoading: record.portOfLoading ?? "",
    finalDestination: record.finalDestination ?? "",
    termsAndConditions: record.termsAndConditions ?? "",
    remarks: record.remarks ?? "",
    revisionReason: "",
    lines: (record.details ?? []).map((detail) => ({
      id: detail.id ?? "",
      key: detail.id || crypto.randomUUID(),
      orderPlacementDetailId: detail.orderPlacementDetailId,
      poNo: detail.poNo ?? "",
      style: styleLabel(detail.styleNo, detail.styleName),
      color: detail.colors?.colorName ?? "",
      size: detail.sizes?.sizeName ?? "",
      placedQuantity: Number(detail.placedQuantity) || 0,
      availableQuantity: Number(detail.availableQuantity) || 0,
      quantity: String(Number(detail.quantity) || 0),
      unitPrice: String(Number(detail.unitPrice) || 0),
      cmPerDzn: String(Number(detail.cmPerDzn) || 0),
      shipmentDate: dayOf(detail.shipmentDate),
      remarks: detail.remarks ?? "",
    })),
  }
}

export function recordToFormInfo(record: WorkOrderRecord): WorkOrderFormInfo {
  return {
    woNo: record.woNo ?? "",
    status: record.status,
    revisionNo: record.revisionNo ?? 0,
    jobNo: record.jobNo ?? "",
    buyer: buyerLabel(record),
    factory: factoryLabel(record),
    currency: record.currencies?.currencyCode ?? "",
    issuedDate: record.issuedDate ? `${formatDay(record.issuedDate)}${record.issuedByName ? ` · ${record.issuedByName}` : ""}` : "",
    acknowledged: record.acknowledgedByName
      ? `${record.acknowledgedByName}, ${formatDay(record.acknowledgedDate)}`
      : "",
    cancelled: record.cancelledDate ? `${formatDay(record.cancelledDate)}: ${record.cancelReason ?? ""}` : "",
    revisions: record.revisions ?? [],
  }
}

function toNumber(value: string) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function lineAmount(line: Pick<WorkOrderLineFormValues, "quantity" | "unitPrice">) {
  return toNumber(line.quantity) * toNumber(line.unitPrice)
}

/** The body of POST / and PUT /{id} (WorkOrderDto: the API copies everything else from the placement). */
export function buildWorkOrderPayload(values: WorkOrderFormValues) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  return {
    orderPlacementId: values.orderPlacementId,
    woDate: values.woDate,
    deliveryTerms: optional(values.deliveryTerms),
    paymentTerms: optional(values.paymentTerms),
    shipMode: optional(values.shipMode),
    portOfLoading: optional(values.portOfLoading),
    finalDestination: optional(values.finalDestination),
    termsAndConditions: optional(values.termsAndConditions),
    remarks: optional(values.remarks),
    revisionReason: optional(values.revisionReason),
    details: values.lines.map((line) => ({
      id: line.id || null,
      orderPlacementDetailId: line.orderPlacementDetailId,
      quantity: toNumber(line.quantity),
      unitPrice: toNumber(line.unitPrice),
      cmPerDzn: toNumber(line.cmPerDzn),
      shipmentDate: line.shipmentDate || null,
      remarks: optional(line.remarks),
    })),
  }
}
