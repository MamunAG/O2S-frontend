// The work order types (the API's WorkOrderTypes) and what belongs to each: its label, its own document number format
// and its Configuration keys. Kept here so any page can import and show them (a type filter, a badge, a picker),
// not only the Work Orders screen.

/** WorkOrderTypes on the API: each has its own New dialog, line columns and number series. */
export type WorkOrderType = "ACCESSORIES" | "FABRIC" | "YARN" | "EMBELLISHMENT"

export type WorkOrderTypeInfo = {
  value: WorkOrderType
  label: string
  /**
   * The prefix of the type's Configuration keys, "<workOrderType>-<setting>": the organization's page settings
   * (SUP_PAGE_CONFIGURATION_INFO) of that type's dialog.
   */
  configKey: string
  /** The API's number format name (WorkOrderTypes.FormatName; its key is `${configKey}-document-number-format`). */
  documentNumberFormat: string
  /** What the API numbers with while the organization has saved no format (its CONFIG_APP_PAGE_CONFIGURATION seed). */
  defaultDocumentNumberFormat: string
  /** Accessories, fabric and yarn order a material (with a unit); an embellishment work order orders the work. */
  ordersMaterial: boolean
}

export const WORK_ORDER_TYPES: readonly WorkOrderTypeInfo[] = [
  {
    value: "ACCESSORIES",
    label: "Accessories",
    configKey: "accessories-work-order",
    documentNumberFormat: "Accessories Work Order",
    defaultDocumentNumberFormat: "AWO-{{OrganizationWiseSerial}}",
    ordersMaterial: true,
  },
  {
    value: "FABRIC",
    // Shown as "Fabric Purchase" (2026-12-06); the API's type code stays FABRIC.
    label: "Fabric Purchase",
    configKey: "fabric-purchase-work-order",
    documentNumberFormat: "Fabric Purchase Work Order",
    defaultDocumentNumberFormat: "FWO-{{OrganizationWiseSerial}}",
    ordersMaterial: true,
  },
  {
    value: "YARN",
    label: "Yarn",
    configKey: "yarn-work-order",
    documentNumberFormat: "Yarn Work Order",
    defaultDocumentNumberFormat: "YWO-{{OrganizationWiseSerial}}",
    ordersMaterial: true,
  },
  {
    value: "EMBELLISHMENT",
    label: "Embellishment",
    configKey: "embellishment-work-order",
    documentNumberFormat: "Embellishment Work Order",
    defaultDocumentNumberFormat: "EWO-{{OrganizationWiseSerial}}",
    ordersMaterial: false,
  },
]

export const DEFAULT_WORK_ORDER_TYPE: WorkOrderType = "ACCESSORIES"

export function isWorkOrderType(value: unknown): value is WorkOrderType {
  return WORK_ORDER_TYPES.some((type) => type.value === value)
}

export function workOrderTypeInfo(type: WorkOrderType): WorkOrderTypeInfo {
  return WORK_ORDER_TYPES.find((item) => item.value === type) ?? WORK_ORDER_TYPES[0]
}

export function workOrderTypeLabel(type?: string | null) {
  return WORK_ORDER_TYPES.find((item) => item.value === type)?.label ?? type ?? ""
}

export function ordersMaterial(type: WorkOrderType) {
  return workOrderTypeInfo(type).ordersMaterial
}

/** A Configuration key of a type's dialog: "<workOrderType>-<setting>" ("accessories-work-order-document-number-format"). */
export function workOrderConfigKey(type: WorkOrderType, setting: string) {
  return `${workOrderTypeInfo(type).configKey}-${setting}`
}

// The type picked last in the Work Orders header's New button, per browser (a convenience, R23).
const LAST_TYPE_KEY = "work-order:last-type"

export function readLastWorkOrderType(): WorkOrderType {
  try {
    const stored = window.localStorage.getItem(LAST_TYPE_KEY)
    return isWorkOrderType(stored) ? stored : DEFAULT_WORK_ORDER_TYPE
  } catch {
    return DEFAULT_WORK_ORDER_TYPE
  }
}

export function writeLastWorkOrderType(type: WorkOrderType) {
  try {
    window.localStorage.setItem(LAST_TYPE_KEY, type)
  } catch {
    // storage blocked: the button just starts on the default type next time
  }
}
