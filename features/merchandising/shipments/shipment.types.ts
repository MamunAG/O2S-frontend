// Shipments (backlog M-14): what the O2S routes under /merchandising/shipment answer and take. Names are the API's DTO
// names (ShipmentDto, ShipmentDetailsDto, ShipmentPoLineDto); days come as "yyyy-MM-dd" (the adapter cuts "T00:00:00").

import type { AppComboboxOption } from "@/components/app-combobox"
import { dayOf, formatDay, formatQty, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

/** PLANNED -> BOOKED -> SHIPPED -> ARRIVED; CANCELLED from PLANNED / BOOKED (ShipmentStatusTypes on the API). */
export type ShipmentStatus = "PLANNED" | "BOOKED" | "SHIPPED" | "ARRIVED" | "CANCELLED"

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  PLANNED: "Planned",
  BOOKED: "Booked",
  SHIPPED: "Shipped",
  ARRIVED: "Arrived",
  CANCELLED: "Cancelled",
}

export function shipmentStatusLabel(status?: string | null) {
  return SHIPMENT_STATUS_LABELS[status as ShipmentStatus] ?? status ?? ""
}

/** Not left the factory yet: lines and buyer can change, cancel is offered. */
export function isOpenShipment(status?: string | null) {
  return status === "PLANNED" || status === "BOOKED"
}

/** Left the factory: counted as shipped on Order Status; lines and buyer are fixed until reverted. */
export function isGoneShipment(status?: string | null) {
  return status === "SHIPPED" || status === "ARRIVED"
}

export type ShipmentDetail = {
  id?: string | null
  jobId: string
  jobNo?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  colorId: string
  colorName?: string | null
  sizeId: string
  sizeName?: string | null
  quantity: number
  remarks?: string | null
  /** Read only: the job lines' order quantity of this PO + style + colour + size. */
  orderQty?: number | null
  /** Read only: the same key in the other live (not cancelled) shipments. */
  otherShipmentsQty?: number | null
  deliveryDate?: string | null
}

export type ShipmentRecord = {
  id: string
  factoryId?: string | null
  factoryName?: string | null
  shipmentSerial?: number | null
  shipmentNo?: string | null
  buyerId: string
  buyerName?: string | null
  status: ShipmentStatus
  shipModeId?: string | null
  shipModeName?: string | null
  deliveryTermId?: string | null
  deliveryTermName?: string | null
  portOfLoadingId?: string | null
  portOfLoadingName?: string | null
  portOfDischargeId?: string | null
  portOfDischargeName?: string | null
  finalDestination?: string | null
  forwarderId?: string | null
  forwarderName?: string | null
  bookingNo?: string | null
  vesselName?: string | null
  voyageNo?: string | null
  containerNo?: string | null
  blAwbNo?: string | null
  plannedExFactoryDate: string
  etd?: string | null
  eta?: string | null
  bookedDate?: string | null
  actualExFactoryDate?: string | null
  actualArrivalDate?: string | null
  cartonQty?: number | null
  grossWeight?: number | null
  netWeight?: number | null
  cbm?: number | null
  remarks?: string | null
  cancelledDate?: string | null
  cancelReason?: string | null
  /** Read only: planned / booked and the planned ex-factory day has passed (Dhaka). */
  isOverdue: boolean
  totalQuantity: number
  jobNos?: string | null
  poNos?: string | null
  styleNos?: string | null
  /** Read only: the shipment's papers (M-15), when there are any. */
  packingListId?: string | null
  packingListNo?: string | null
  commercialInvoiceId?: string | null
  commercialInvoiceNo?: string | null
  commercialInvoiceStatus?: string | null
  /** Read only (M-12): the latest completed final inspections of its job + PO + style groups: NONE / PENDING / PASSED / FAILED. */
  finalInspectionStatus?: string | null
  finalInspectionNos?: string | null
  details: ShipmentDetail[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** A job line the "Add PO lines" picker offers (ShipmentPoLineDto). */
export type ShipmentPoLine = {
  jobId: string
  jobNo?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  colorId: string
  colorName?: string | null
  sizeId: string
  sizeName?: string | null
  deliveryDate?: string | null
  orderQty: number
  otherShipmentsQty: number
  balanceQty: number
}

/** ShipmentParams (the "to" days are inclusive). */
export type ShipmentFilterValues = {
  shipmentNo: string
  buyerId: string
  poNo: string
  styleId: string
  forwarderId: string
  shipModeId: string
  portOfDischargeId: string
  status: string
  isOverdue: string
  fromPlannedExFactoryDate: string
  toPlannedExFactoryDate: string
  fromActualExFactoryDate: string
  toActualExFactoryDate: string
}

export const EMPTY_FILTERS: ShipmentFilterValues = {
  shipmentNo: "",
  buyerId: "",
  poNo: "",
  styleId: "",
  forwarderId: "",
  shipModeId: "",
  portOfDischargeId: "",
  status: "",
  isOverdue: "",
  fromPlannedExFactoryDate: "",
  toPlannedExFactoryDate: "",
  fromActualExFactoryDate: "",
  toActualExFactoryDate: "",
}

type Lookup = AppComboboxOption | null

/** A line of the form: the job line's key and names, the typed quantity and remarks. */
export type ShipmentLineValues = {
  /** Client key: the saved id, else job + PO + style + colour + size. */
  key: string
  id: string | null
  jobId: string
  jobNo: string
  poId: string
  poNo: string
  styleId: string
  styleNo: string
  colorId: string
  colorName: string
  sizeId: string
  sizeName: string
  deliveryDate: string
  orderQty: number
  otherShipmentsQty: number
  quantity: string
  remarks: string
}

export type ShipmentFormValues = {
  buyer: Lookup
  plannedExFactoryDate: string
  shipMode: Lookup
  deliveryTerm: Lookup
  portOfLoading: Lookup
  portOfDischarge: Lookup
  finalDestination: string
  forwarder: Lookup
  bookingNo: string
  vesselName: string
  voyageNo: string
  containerNo: string
  blAwbNo: string
  etd: string
  eta: string
  actualExFactoryDate: string
  actualArrivalDate: string
  cartonQty: string
  grossWeight: string
  netWeight: string
  cbm: string
  remarks: string
  lines: ShipmentLineValues[]
}

/** What the form shows of the record it edits (read only): number, factory, status and its dates. */
export type ShipmentFormInfo = {
  id: string
  shipmentNo: string
  factoryName: string
  status: ShipmentStatus
  isOverdue: boolean
  bookedDate: string
  cancelled: string
  /** The packing list's number: while there is one, the cargo is its totals (read only here). */
  packingListNo: string
  commercialInvoiceNo: string
  commercialInvoiceStatus: string
  finalInspectionStatus: string
  finalInspectionNos: string
}

export type ShipmentAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

function option(id?: string | null, label?: string | null): Lookup {
  return id ? { value: id, label: label?.trim() || id } : null
}

export function lineKey(line: Pick<ShipmentPoLine, "jobId" | "poId" | "styleId" | "colorId" | "sizeId">) {
  return [line.jobId, line.poId, line.styleId, line.colorId, line.sizeId].join("|")
}

/** What is left of a line's order outside this shipment (negative = shipped over the order). */
export function lineBalance(line: Pick<ShipmentLineValues, "orderQty" | "otherShipmentsQty">) {
  return line.orderQty - line.otherShipmentsQty
}

export function emptyFormValues(): ShipmentFormValues {
  return {
    buyer: null,
    plannedExFactoryDate: "",
    shipMode: null,
    deliveryTerm: null,
    portOfLoading: null,
    portOfDischarge: null,
    finalDestination: "",
    forwarder: null,
    bookingNo: "",
    vesselName: "",
    voyageNo: "",
    containerNo: "",
    blAwbNo: "",
    etd: "",
    eta: "",
    actualExFactoryDate: "",
    actualArrivalDate: "",
    cartonQty: "",
    grossWeight: "",
    netWeight: "",
    cbm: "",
    remarks: "",
    lines: [],
  }
}

const numberText = (value?: number | null) => (value != null ? String(value) : "")

export function poLineToValues(line: ShipmentPoLine): ShipmentLineValues {
  return {
    key: lineKey(line),
    id: null,
    jobId: line.jobId,
    jobNo: line.jobNo ?? "",
    poId: line.poId,
    poNo: line.poNo ?? "",
    styleId: line.styleId,
    styleNo: line.styleNo ?? "",
    colorId: line.colorId,
    colorName: line.colorName ?? "",
    sizeId: line.sizeId,
    sizeName: line.sizeName ?? "",
    deliveryDate: dayOf(line.deliveryDate),
    orderQty: Number(line.orderQty) || 0,
    otherShipmentsQty: Number(line.otherShipmentsQty) || 0,
    // What is left to ship, at least nothing.
    quantity: line.balanceQty > 0 ? String(line.balanceQty) : "",
    remarks: "",
  }
}

export function recordToFormValues(record: ShipmentRecord): ShipmentFormValues {
  return {
    buyer: option(record.buyerId, record.buyerName),
    plannedExFactoryDate: dayOf(record.plannedExFactoryDate),
    shipMode: option(record.shipModeId, record.shipModeName),
    deliveryTerm: option(record.deliveryTermId, record.deliveryTermName),
    portOfLoading: option(record.portOfLoadingId, record.portOfLoadingName),
    portOfDischarge: option(record.portOfDischargeId, record.portOfDischargeName),
    finalDestination: record.finalDestination ?? "",
    forwarder: option(record.forwarderId, record.forwarderName),
    bookingNo: record.bookingNo ?? "",
    vesselName: record.vesselName ?? "",
    voyageNo: record.voyageNo ?? "",
    containerNo: record.containerNo ?? "",
    blAwbNo: record.blAwbNo ?? "",
    etd: dayOf(record.etd),
    eta: dayOf(record.eta),
    actualExFactoryDate: dayOf(record.actualExFactoryDate),
    actualArrivalDate: dayOf(record.actualArrivalDate),
    cartonQty: numberText(record.cartonQty),
    grossWeight: numberText(record.grossWeight),
    netWeight: numberText(record.netWeight),
    cbm: numberText(record.cbm),
    remarks: record.remarks ?? "",
    lines: (record.details ?? []).map((detail) => ({
      key: detail.id || lineKey(detail),
      id: detail.id ?? null,
      jobId: detail.jobId,
      jobNo: detail.jobNo ?? "",
      poId: detail.poId,
      poNo: detail.poNo ?? "",
      styleId: detail.styleId,
      styleNo: detail.styleNo ?? "",
      colorId: detail.colorId,
      colorName: detail.colorName ?? "",
      sizeId: detail.sizeId,
      sizeName: detail.sizeName ?? "",
      deliveryDate: dayOf(detail.deliveryDate),
      orderQty: Number(detail.orderQty) || 0,
      otherShipmentsQty: Number(detail.otherShipmentsQty) || 0,
      quantity: numberText(detail.quantity),
      remarks: detail.remarks ?? "",
    })),
  }
}

export function recordToFormInfo(record: ShipmentRecord): ShipmentFormInfo {
  return {
    id: record.id,
    shipmentNo: record.shipmentNo ?? "",
    factoryName: record.factoryName ?? "",
    status: record.status,
    isOverdue: Boolean(record.isOverdue),
    bookedDate: dayOf(record.bookedDate),
    cancelled: record.cancelledDate ? `${formatDay(record.cancelledDate)}: ${record.cancelReason ?? ""}` : "",
    packingListNo: record.packingListId ? record.packingListNo || "Packing list" : "",
    commercialInvoiceNo: record.commercialInvoiceId ? record.commercialInvoiceNo || "Commercial invoice" : "",
    commercialInvoiceStatus: record.commercialInvoiceStatus ?? "",
    finalInspectionStatus: record.finalInspectionStatus ?? "NONE",
    finalInspectionNos: record.finalInspectionNos ?? "",
  }
}

function parseNumber(value: string) {
  const text = value.trim()
  if (!text) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

export function totalQuantity(lines: ShipmentLineValues[]) {
  return lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)
}

/** What the form must have before it is sent; the API checks it all again. */
export function formErrors(values: ShipmentFormValues) {
  const errors: string[] = []
  if (!values.buyer) errors.push("Buyer is required.")
  if (!values.plannedExFactoryDate) errors.push("Planned ex-factory date is required.")
  if (values.etd && values.eta && values.eta < values.etd) errors.push("ETA cannot be before ETD.")
  const gross = parseNumber(values.grossWeight)
  const net = parseNumber(values.netWeight)
  const cartons = parseNumber(values.cartonQty)
  const cbm = parseNumber(values.cbm)
  if (cartons != null && (Number.isNaN(cartons) || cartons < 0 || !Number.isInteger(cartons))) errors.push("Cartons must be a whole number, 0 or more.")
  if (gross != null && (Number.isNaN(gross) || gross < 0)) errors.push("Gross weight must be a number, 0 or more.")
  if (net != null && (Number.isNaN(net) || net < 0)) errors.push("Net weight must be a number, 0 or more.")
  if (cbm != null && (Number.isNaN(cbm) || cbm < 0)) errors.push("CBM must be a number, 0 or more.")
  if (gross != null && net != null && !Number.isNaN(gross) && !Number.isNaN(net) && net > gross) {
    errors.push("Net weight cannot be more than the gross weight.")
  }
  if (values.lines.length === 0) errors.push("Add at least one PO line.")
  values.lines.forEach((line, index) => {
    const quantity = parseNumber(line.quantity)
    if (quantity == null || Number.isNaN(quantity) || quantity <= 0) {
      errors.push(`Line ${index + 1} (${line.poNo} ${line.colorName} ${line.sizeName}): quantity must be more than 0.`)
    }
  })
  return errors
}

/** The body of POST / and PUT /{id} (ShipmentDto); the number, factory, status and step dates are the server's. */
export function buildShipmentPayload(values: ShipmentFormValues) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  const id = (value: Lookup) => value?.value || null
  return {
    buyerId: id(values.buyer),
    plannedExFactoryDate: values.plannedExFactoryDate,
    shipModeId: id(values.shipMode),
    deliveryTermId: id(values.deliveryTerm),
    portOfLoadingId: id(values.portOfLoading),
    portOfDischargeId: id(values.portOfDischarge),
    finalDestination: optional(values.finalDestination),
    forwarderId: id(values.forwarder),
    bookingNo: optional(values.bookingNo),
    vesselName: optional(values.vesselName),
    voyageNo: optional(values.voyageNo),
    containerNo: optional(values.containerNo),
    blAwbNo: optional(values.blAwbNo),
    etd: values.etd || null,
    eta: values.eta || null,
    // Only a shipped / arrived shipment's dates are taken; the steps set them otherwise.
    actualExFactoryDate: values.actualExFactoryDate || null,
    actualArrivalDate: values.actualArrivalDate || null,
    cartonQty: parseNumber(values.cartonQty),
    grossWeight: parseNumber(values.grossWeight),
    netWeight: parseNumber(values.netWeight),
    cbm: parseNumber(values.cbm),
    remarks: optional(values.remarks),
    details: values.lines.map((line) => ({
      id: line.id,
      jobId: line.jobId,
      poId: line.poId,
      styleId: line.styleId,
      colorId: line.colorId,
      sizeId: line.sizeId,
      quantity: Number(line.quantity) || 0,
      remarks: optional(line.remarks),
    })),
  }
}

/** The step dialog's input: the day shipped / arrived, or the cancel reason. */
export type ShipmentStepValues = { date: string; reason: string }

export function emptyStepValues(): ShipmentStepValues {
  return { date: todayValue(), reason: "" }
}

export function shipmentQuantityLabel(record: Pick<ShipmentRecord, "totalQuantity">) {
  return `${formatQty(record.totalQuantity)} pcs`
}
