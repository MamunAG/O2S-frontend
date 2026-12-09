// Packing Lists (backlog M-15): what the O2S routes under /merchandising/packing-list answer and take. Names are the
// API's DTO names (PackingListDto, PackingListCartonDto, PackingListCartonSizeDto, PackingListLineDto); days come as
// "yyyy-MM-dd".

import type { AppComboboxOption } from "@/components/app-combobox"
import { dayOf, formatQty, todayValue } from "@/features/merchandising/work-orders/work-order.types"

export { dayOf, formatDay, formatQty, todayValue, type PaginationMeta } from "@/features/merchandising/work-orders/work-order.types"

export type PackingListCartonSize = { id?: string | null; sizeId: string; sizeName?: string | null; quantity: number }

export type PackingListCarton = {
  id?: string | null
  cartonFrom: number
  cartonTo: number
  jobId: string
  jobNo?: string | null
  poId: string
  poNo?: string | null
  styleId: string
  styleNo?: string | null
  colorId: string
  colorName?: string | null
  lengthCm?: number | null
  widthCm?: number | null
  heightCm?: number | null
  netWeightPerCarton?: number | null
  grossWeightPerCarton?: number | null
  remarks?: string | null
  sizes: PackingListCartonSize[]
  cartonCount?: number
  packType?: "SOLID" | "ASSORTED"
  piecesPerCarton?: number
  totalQuantity?: number
  totalNetWeight?: number | null
  totalGrossWeight?: number | null
  cbm?: number | null
}

/** A shipment line with what the cartons pack of it. */
export type PackingListLine = {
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
  shipmentQty: number
  packedQty: number
  balanceQty: number
}

export type PackingListRecord = {
  id: string
  factoryId?: string | null
  factoryName?: string | null
  shipmentId: string
  shipmentNo?: string | null
  shipmentStatus?: string | null
  buyerId?: string | null
  buyerName?: string | null
  plannedExFactoryDate?: string | null
  actualExFactoryDate?: string | null
  shipModeName?: string | null
  portOfLoadingName?: string | null
  portOfDischargeName?: string | null
  finalDestination?: string | null
  vesselName?: string | null
  containerNo?: string | null
  blAwbNo?: string | null
  packingListSerial?: number | null
  packingListNo?: string | null
  packingDate: string
  remarks?: string | null
  totalCartons: number
  totalQuantity: number
  netWeight?: number | null
  grossWeight?: number | null
  cbm?: number | null
  isComplete: boolean
  shipmentQuantity: number
  poNos?: string | null
  styleNos?: string | null
  cartons: PackingListCarton[]
  lines: PackingListLine[]
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
  deletedDate?: string | null
  deletedByName?: string | null
}

/** PackingListParams (the "to" day is inclusive). */
export type PackingListFilterValues = {
  packingListNo: string
  shipmentNo: string
  buyerId: string
  poNo: string
  styleId: string
  fromPackingDate: string
  toPackingDate: string
}

export const EMPTY_FILTERS: PackingListFilterValues = {
  packingListNo: "",
  shipmentNo: "",
  buyerId: "",
  poNo: "",
  styleId: "",
  fromPackingDate: "",
  toPackingDate: "",
}

/** One job + PO + style + colour of the shipment's lines (what a carton run packs), with its sizes in order. */
export type PackingGroup = {
  key: string
  jobId: string
  jobNo: string
  poId: string
  poNo: string
  styleId: string
  styleNo: string
  colorId: string
  colorName: string
  sizes: { sizeId: string; sizeName: string }[]
}

/** A carton run of the form; `sizes` = pieces per carton by size id, as typed. */
export type CartonRunValues = {
  key: string
  cartonFrom: string
  cartonTo: string
  groupKey: string
  lengthCm: string
  widthCm: string
  heightCm: string
  netWeightPerCarton: string
  grossWeightPerCarton: string
  remarks: string
  sizes: Record<string, string>
}

export type PackingListFormValues = {
  shipment: AppComboboxOption | null
  packingDate: string
  remarks: string
  cartons: CartonRunValues[]
}

/** What the form shows of the shipment and the record it edits (read only). */
export type PackingListFormInfo = {
  id: string | null
  packingListNo: string
  factoryName: string
  shipmentNo: string
  shipmentStatus: string
  buyerName: string
  exFactory: string
  route: string
  vessel: string
  lines: PackingListLine[]
}

export type PackingListAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export function groupKey(line: Pick<PackingListLine, "jobId" | "poId" | "styleId" | "colorId">) {
  return [line.jobId, line.poId, line.styleId, line.colorId].join("|")
}

export function sizeLineKey(line: Pick<PackingListLine, "jobId" | "poId" | "styleId" | "colorId" | "sizeId">) {
  return [line.jobId, line.poId, line.styleId, line.colorId, line.sizeId].join("|")
}

/** The shipment's lines grouped by job + PO + style + colour (sizes in the lines' order). */
export function packingGroups(lines: PackingListLine[]): PackingGroup[] {
  const groups = new Map<string, PackingGroup>()
  for (const line of lines) {
    const key = groupKey(line)
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        jobId: line.jobId,
        jobNo: line.jobNo ?? "",
        poId: line.poId,
        poNo: line.poNo ?? "",
        styleId: line.styleId,
        styleNo: line.styleNo ?? "",
        colorId: line.colorId,
        colorName: line.colorName ?? "",
        sizes: [],
      }
      groups.set(key, group)
    }
    if (!group.sizes.some((size) => size.sizeId === line.sizeId)) {
      group.sizes.push({ sizeId: line.sizeId, sizeName: line.sizeName ?? "" })
    }
  }
  return [...groups.values()]
}

export function groupLabel(group: Pick<PackingGroup, "poNo" | "styleNo" | "colorName">) {
  return [group.poNo, group.styleNo, group.colorName].filter(Boolean).join(" / ")
}

function parse(value: string) {
  const text = value.trim()
  if (!text) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

const known = (value: number | null) => (value == null || Number.isNaN(value) ? null : value)

export function cartonCount(run: Pick<CartonRunValues, "cartonFrom" | "cartonTo">) {
  const from = known(parse(run.cartonFrom))
  const to = known(parse(run.cartonTo))
  return from != null && to != null && to >= from ? to - from + 1 : 0
}

export function piecesPerCarton(run: Pick<CartonRunValues, "sizes">) {
  return Object.values(run.sizes).reduce((sum, value) => sum + (known(parse(value)) ?? 0), 0)
}

/** A run's figures as the API works them out (CBM from the outside size in cm). */
export function runFigures(run: CartonRunValues) {
  const cartons = cartonCount(run)
  const perCarton = piecesPerCarton(run)
  const times = (value: number | null) => (value == null ? null : Math.round(value * cartons * 1000) / 1000)
  const l = known(parse(run.lengthCm))
  const w = known(parse(run.widthCm))
  const h = known(parse(run.heightCm))
  const cartonCbm = l != null && w != null && h != null ? Math.round(((l * w * h) / 1_000_000) * 10000) / 10000 : null
  const sizeCount = Object.values(run.sizes).filter((value) => (known(parse(value)) ?? 0) > 0).length
  return {
    cartons,
    perCarton,
    pieces: cartons * perCarton,
    net: times(known(parse(run.netWeightPerCarton))),
    gross: times(known(parse(run.grossWeightPerCarton))),
    cbm: times(cartonCbm),
    packType: sizeCount > 1 ? "Assorted" : "Solid",
  }
}

export function sumKnown(values: (number | null)[]) {
  const list = values.filter((value): value is number => value != null)
  return list.length ? list.reduce((sum, value) => sum + value, 0) : null
}

/** The shipment's lines with what the runs typed pack of each. */
export function linesWithPacked(lines: PackingListLine[], runs: CartonRunValues[], groups: PackingGroup[]): PackingListLine[] {
  const packed = new Map<string, number>()
  for (const run of runs) {
    const group = groups.find((item) => item.key === run.groupKey)
    if (!group) continue
    const cartons = cartonCount(run)
    for (const [sizeId, value] of Object.entries(run.sizes)) {
      const quantity = known(parse(value)) ?? 0
      if (quantity <= 0) continue
      const key = sizeLineKey({ ...group, sizeId })
      packed.set(key, (packed.get(key) ?? 0) + cartons * quantity)
    }
  }
  return lines.map((line) => {
    const packedQty = packed.get(sizeLineKey(line)) ?? 0
    return { ...line, packedQty, balanceQty: line.shipmentQty - packedQty }
  })
}

let runCounter = 0
export function newRunKey() {
  runCounter += 1
  return `new-${runCounter}`
}

const numberText = (value?: number | null) => (value != null ? String(value) : "")

/** A new run after the last one: the next carton number, the last run's carton size and weights. */
export function emptyRun(previous?: CartonRunValues): CartonRunValues {
  const nextFrom = previous ? (known(parse(previous.cartonTo)) ?? 0) + 1 : 1
  return {
    key: newRunKey(),
    cartonFrom: String(nextFrom),
    cartonTo: String(nextFrom),
    groupKey: previous?.groupKey ?? "",
    lengthCm: previous?.lengthCm ?? "",
    widthCm: previous?.widthCm ?? "",
    heightCm: previous?.heightCm ?? "",
    netWeightPerCarton: previous?.netWeightPerCarton ?? "",
    grossWeightPerCarton: previous?.grossWeightPerCarton ?? "",
    remarks: "",
    sizes: {},
  }
}

export function emptyFormValues(): PackingListFormValues {
  return { shipment: null, packingDate: todayValue(), remarks: "", cartons: [] }
}

export function recordToFormValues(record: PackingListRecord): PackingListFormValues {
  return {
    shipment: record.shipmentId ? { value: record.shipmentId, label: record.shipmentNo ?? record.shipmentId } : null,
    packingDate: dayOf(record.packingDate) || todayValue(),
    remarks: record.remarks ?? "",
    cartons: (record.cartons ?? []).map((run) => ({
      key: run.id || newRunKey(),
      cartonFrom: String(run.cartonFrom),
      cartonTo: String(run.cartonTo),
      groupKey: groupKey(run),
      lengthCm: numberText(run.lengthCm),
      widthCm: numberText(run.widthCm),
      heightCm: numberText(run.heightCm),
      netWeightPerCarton: numberText(run.netWeightPerCarton),
      grossWeightPerCarton: numberText(run.grossWeightPerCarton),
      remarks: run.remarks ?? "",
      sizes: Object.fromEntries((run.sizes ?? []).map((size) => [size.sizeId, String(size.quantity)])),
    })),
  }
}

export function routeText(record: Pick<PackingListRecord, "shipModeName" | "portOfLoadingName" | "portOfDischargeName" | "finalDestination">) {
  const ports = [record.portOfLoadingName, record.portOfDischargeName || record.finalDestination].filter(Boolean).join(" → ")
  return [record.shipModeName, ports].filter(Boolean).join(" · ")
}

export function recordToFormInfo(record: PackingListRecord): PackingListFormInfo {
  return {
    id: record.id || null,
    packingListNo: record.packingListNo ?? "",
    factoryName: record.factoryName ?? "",
    shipmentNo: record.shipmentNo ?? "",
    shipmentStatus: record.shipmentStatus ?? "",
    buyerName: record.buyerName ?? "",
    exFactory: dayOf(record.actualExFactoryDate ?? record.plannedExFactoryDate),
    route: routeText(record),
    vessel: [record.vesselName, record.containerNo, record.blAwbNo].filter(Boolean).join(" · "),
    lines: record.lines ?? [],
  }
}

/** What the form must have before it is sent; the API checks it all again. */
export function formErrors(values: PackingListFormValues, groups: PackingGroup[], lines: PackingListLine[]) {
  const errors: string[] = []
  if (!values.shipment) errors.push("Shipment is required.")
  if (!values.packingDate) errors.push("Packing date is required.")
  if (values.cartons.length === 0) errors.push("Add at least one carton run.")
  const used: { from: number; to: number; index: number }[] = []
  values.cartons.forEach((run, index) => {
    const label = `Run ${index + 1}`
    const from = parse(run.cartonFrom)
    const to = parse(run.cartonTo)
    if (from == null || to == null || Number.isNaN(from) || Number.isNaN(to) || !Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1) {
      errors.push(`${label}: carton numbers must be whole numbers from 1.`)
    } else if (to < from) {
      errors.push(`${label}: the last carton cannot be before the first.`)
    } else {
      used.push({ from, to, index })
    }
    if (!groups.some((group) => group.key === run.groupKey)) errors.push(`${label}: pick the PO / style / colour.`)
    const quantities = Object.values(run.sizes).map(parse)
    if (!quantities.some((quantity) => quantity != null && quantity > 0)) errors.push(`${label}: type the pieces per carton of at least one size.`)
    if (quantities.some((quantity) => quantity != null && (Number.isNaN(quantity) || quantity < 0 || !Number.isInteger(quantity)))) {
      errors.push(`${label}: pieces per carton must be whole numbers.`)
    }
    const net = parse(run.netWeightPerCarton)
    const gross = parse(run.grossWeightPerCarton)
    for (const [name, value] of [["length", parse(run.lengthCm)], ["width", parse(run.widthCm)], ["height", parse(run.heightCm)], ["net weight", net], ["gross weight", gross]] as const) {
      if (value != null && (Number.isNaN(value) || value < 0 || value > 1000)) errors.push(`${label}: the ${name} must be a number from 0 to 1,000.`)
    }
    if (net != null && gross != null && !Number.isNaN(net) && !Number.isNaN(gross) && net > gross) {
      errors.push(`${label}: the net weight cannot be more than the gross weight.`)
    }
  })
  used.sort((a, b) => a.from - b.from)
  for (let i = 1; i < used.length; i++) {
    if (used[i].from <= used[i - 1].to) {
      errors.push(`Runs ${used[i - 1].index + 1} and ${used[i].index + 1} share carton numbers.`)
    }
  }
  for (const line of linesWithPacked(lines, values.cartons, groups)) {
    if (line.balanceQty < 0) {
      errors.push(`${[line.poNo, line.styleNo, line.colorName, line.sizeName].filter(Boolean).join(" / ")}: ${formatQty(line.packedQty)} packed, the shipment holds ${formatQty(line.shipmentQty)}.`)
    }
  }
  return errors
}

/** The body of POST / and PUT /{id} (PackingListDto); the number, totals and shipment details are the server's. */
export function buildPackingListPayload(values: PackingListFormValues, groups: PackingGroup[]) {
  const optional = (value: string) => (value.trim() ? value.trim() : null)
  const number = (value: string) => {
    const parsed = parse(value)
    return parsed == null || Number.isNaN(parsed) ? null : parsed
  }
  return {
    shipmentId: values.shipment?.value ?? null,
    packingDate: values.packingDate,
    remarks: optional(values.remarks),
    cartons: values.cartons.map((run) => {
      const group = groups.find((item) => item.key === run.groupKey)
      return {
        cartonFrom: number(run.cartonFrom) ?? 0,
        cartonTo: number(run.cartonTo) ?? 0,
        jobId: group?.jobId ?? null,
        poId: group?.poId ?? null,
        styleId: group?.styleId ?? null,
        colorId: group?.colorId ?? null,
        lengthCm: number(run.lengthCm),
        widthCm: number(run.widthCm),
        heightCm: number(run.heightCm),
        netWeightPerCarton: number(run.netWeightPerCarton),
        grossWeightPerCarton: number(run.grossWeightPerCarton),
        remarks: optional(run.remarks),
        // Only the sizes of the run's group with pieces.
        sizes: (group?.sizes ?? [])
          .map((size) => ({ sizeId: size.sizeId, quantity: number(run.sizes[size.sizeId] ?? "") ?? 0 }))
          .filter((size) => size.quantity > 0),
      }
    }),
  }
}

export function packingListLabel(record?: Pick<PackingListRecord, "packingListNo"> | null) {
  return record?.packingListNo?.trim() || "this packing list"
}
