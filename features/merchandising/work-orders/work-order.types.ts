// Work Order (backlog M-10): what the O2S routes under /merchandising/work-order answer and take. Names are the API's
// DTO names (WorkOrderDto, WorkOrderDetailsDto); days come as "yyyy-MM-dd" (the adapter cuts O2S's "T00:00:00").

import type { AppComboboxOption } from "@/components/app-combobox"

import { ordersMaterial, type WorkOrderType } from "./work-order.const"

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
  materialId?: string | null
  materialName?: string | null
  embellishmentId?: string | null
  embellishmentName?: string | null
  styleId?: string | null
  styleNo?: string | null
  styleName?: string | null
  gmtPartId?: string | null
  gmtPartName?: string | null
  gmtColorId?: string | null
  gmtColorName?: string | null
  colorId?: string | null
  colorName?: string | null
  sizeSpec?: string | null
  gsm?: string | null
  dia?: string | null
  fabricForm?: string | null
  countComposition?: string | null
  lot?: string | null
  uomId?: string | null
  uomName?: string | null
  quantity: number
  unitPrice: number
  amount: number
  deliveryDate?: string | null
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
  woType: WorkOrderType
  woSerial?: number | null
  woNo?: string | null
  woDate: string
  jobId?: string | null
  jobNo?: string | null
  buyerId?: string | null
  buyers?: { name?: string | null; displayName?: string | null } | null
  supplierId?: string | null
  suppliers?: { name?: string | null; code?: string | null } | null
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

/** WorkOrderParams. */
export type WorkOrderFilterValues = {
  woType: string
  woNo: string
  buyerId: string
  jobId: string
  supplierId: string
  status: string
  fromWoDate: string
  toWoDate: string
}

export const EMPTY_FILTERS: WorkOrderFilterValues = {
  woType: "",
  woNo: "",
  buyerId: "",
  jobId: "",
  supplierId: "",
  status: "",
  fromWoDate: "",
  toWoDate: "",
}

type Lookup = AppComboboxOption | null

/** One line of the form. A type's dialog shows and sends only its own columns (see the type dialogs). */
export type WorkOrderLineFormValues = {
  /** The saved line's id; "" for a new line. */
  id: string
  /** A client key for React and the grid. */
  key: string
  material: Lookup
  embellishment: Lookup
  style: Lookup
  gmtPart: Lookup
  gmtColor: Lookup
  color: Lookup
  uom: Lookup
  sizeSpec: string
  gsm: string
  dia: string
  fabricForm: string
  countComposition: string
  lot: string
  quantity: string
  unitPrice: string
  deliveryDate: string
  remarks: string
}

export type WorkOrderFormValues = {
  woDate: string
  job: Lookup
  /** The job's buyer: shown, and the embellishment lines' styles are this buyer's. */
  buyerId: string
  buyerName: string
  supplier: Lookup
  currency: Lookup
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

export function statusLabel(status?: string | null) {
  return WORK_ORDER_STATUS_LABELS[status as WorkOrderStatus] ?? status ?? ""
}

export function shipModeLabel(value?: string | null) {
  return WORK_ORDER_SHIP_MODES.find((mode) => mode.value === value)?.label ?? value ?? ""
}

export function buyerLabel(record: Pick<WorkOrderRecord, "buyers">) {
  return record.buyers?.displayName?.trim() || record.buyers?.name?.trim() || "-"
}

export function supplierLabel(record: Pick<WorkOrderRecord, "suppliers">) {
  return [record.suppliers?.code?.trim(), record.suppliers?.name?.trim()].filter(Boolean).join(" - ") || "-"
}

function option(id?: string | null, label?: string | null): Lookup {
  return id ? { value: id, label: label?.trim() || id } : null
}

export function emptyLine(): WorkOrderLineFormValues {
  return {
    id: "",
    key: crypto.randomUUID(),
    material: null,
    embellishment: null,
    style: null,
    gmtPart: null,
    gmtColor: null,
    color: null,
    uom: null,
    sizeSpec: "",
    gsm: "",
    dia: "",
    fabricForm: "",
    countComposition: "",
    lot: "",
    quantity: "",
    unitPrice: "",
    deliveryDate: "",
    remarks: "",
  }
}

export function emptyFormValues(): WorkOrderFormValues {
  return {
    woDate: todayValue(),
    job: null,
    buyerId: "",
    buyerName: "",
    supplier: null,
    currency: null,
    deliveryTerms: "FOB",
    paymentTerms: "",
    shipMode: "SEA",
    portOfLoading: "",
    finalDestination: "",
    termsAndConditions: "",
    remarks: "",
    revisionReason: "",
    lines: [emptyLine()],
  }
}

/** The record as the form's values: lines keep their saved ids so an update keeps them. */
export function recordToFormValues(record: WorkOrderRecord): WorkOrderFormValues {
  return {
    woDate: dayOf(record.woDate) || todayValue(),
    job: option(record.jobId, record.jobNo),
    buyerId: record.buyerId ?? "",
    buyerName: buyerLabel(record),
    supplier: option(record.supplierId, record.suppliers?.name),
    currency: option(record.currencyId, record.currencies?.currencyName || record.currencies?.currencyCode),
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
      material: option(detail.materialId, detail.materialName),
      embellishment: option(detail.embellishmentId, detail.embellishmentName),
      style: option(detail.styleId, detail.styleNo),
      gmtPart: option(detail.gmtPartId, detail.gmtPartName),
      gmtColor: option(detail.gmtColorId, detail.gmtColorName),
      color: option(detail.colorId, detail.colorName),
      uom: option(detail.uomId, detail.uomName),
      sizeSpec: detail.sizeSpec ?? "",
      gsm: detail.gsm ?? "",
      dia: detail.dia ?? "",
      fabricForm: detail.fabricForm ?? "",
      countComposition: detail.countComposition ?? "",
      lot: detail.lot ?? "",
      quantity: String(Number(detail.quantity) || 0),
      unitPrice: String(Number(detail.unitPrice) || 0),
      deliveryDate: dayOf(detail.deliveryDate),
      remarks: detail.remarks ?? "",
    })),
  }
}

export function recordToFormInfo(record: WorkOrderRecord): WorkOrderFormInfo {
  return {
    woNo: record.woNo ?? "",
    status: record.status,
    revisionNo: record.revisionNo ?? 0,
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

/** A line is left out of the save when nothing was entered in it (a fresh row the user did not fill). */
export function isBlankLine(line: WorkOrderLineFormValues) {
  return (
    !line.material && !line.embellishment && !line.style && !line.gmtPart && !line.gmtColor && !line.color &&
    ![line.sizeSpec, line.gsm, line.dia, line.fabricForm, line.countComposition, line.lot, line.quantity, line.unitPrice, line.deliveryDate, line.remarks]
      .some((value) => value.trim())
  )
}

/** What a line of this type must have; [] when it is complete. */
export function lineProblems(type: WorkOrderType, line: WorkOrderLineFormValues) {
  const problems: string[] = []
  if (ordersMaterial(type) && !line.material) problems.push(type === "FABRIC" ? "fabric is required" : type === "YARN" ? "yarn is required" : "item is required")
  if (type === "EMBELLISHMENT" && !line.embellishment) problems.push("embellishment is required")
  const quantity = Number(line.quantity)
  if (!line.quantity.trim() || !Number.isFinite(quantity) || quantity <= 0) problems.push("quantity must be more than 0")
  const price = Number(line.unitPrice || 0)
  if (!Number.isFinite(price) || price < 0) problems.push("rate cannot be negative")
  return problems
}

/** The body of POST / and PUT /{id} (WorkOrderDto): only the type's own line columns are sent. */
export function buildWorkOrderPayload(type: WorkOrderType, values: WorkOrderFormValues) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  const id = (value: Lookup) => value?.value || null
  const material = ordersMaterial(type)
  const accessories = type === "ACCESSORIES"
  const fabric = type === "FABRIC"
  const yarn = type === "YARN"
  const embellishment = type === "EMBELLISHMENT"
  return {
    woType: type,
    woDate: values.woDate,
    jobId: id(values.job),
    supplierId: id(values.supplier),
    currencyId: id(values.currency),
    deliveryTerms: optional(values.deliveryTerms),
    paymentTerms: optional(values.paymentTerms),
    shipMode: optional(values.shipMode),
    portOfLoading: optional(values.portOfLoading),
    finalDestination: optional(values.finalDestination),
    termsAndConditions: optional(values.termsAndConditions),
    remarks: optional(values.remarks),
    revisionReason: optional(values.revisionReason),
    details: values.lines
      .filter((line) => !isBlankLine(line))
      .map((line) => ({
        id: line.id || null,
        materialId: material ? id(line.material) : null,
        embellishmentId: embellishment ? id(line.embellishment) : null,
        styleId: embellishment ? id(line.style) : null,
        gmtPartId: embellishment ? id(line.gmtPart) : null,
        gmtColorId: accessories || embellishment ? id(line.gmtColor) : null,
        colorId: material ? id(line.color) : null,
        uomId: material ? id(line.uom) : null,
        sizeSpec: accessories ? optional(line.sizeSpec) : null,
        gsm: fabric ? optional(line.gsm) : null,
        dia: fabric ? optional(line.dia) : null,
        fabricForm: fabric ? optional(line.fabricForm) : null,
        countComposition: yarn ? optional(line.countComposition) : null,
        lot: yarn ? optional(line.lot) : null,
        quantity: toNumber(line.quantity),
        unitPrice: toNumber(line.unitPrice),
        deliveryDate: line.deliveryDate || null,
        remarks: optional(line.remarks),
      })),
  }
}
