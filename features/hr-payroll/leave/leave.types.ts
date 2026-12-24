import type { AppComboboxOption } from "@/components/app-combobox"

import type { LeaveRequestRecord } from "../operations/operations.types"
import type { HrOption } from "../shared/hr.types"

export type LeaveView = "dashboard" | "applications" | "balance" | "approvals" | "calendar" | "administration" | "configuration"

export const LEAVE_VIEWS: Array<{ id: LeaveView; label: string }> = [
  { id: "dashboard", label: "Dashboard" },
  { id: "applications", label: "My applications" },
  { id: "balance", label: "Balance" },
  { id: "approvals", label: "Approval inbox" },
  { id: "calendar", label: "Team calendar" },
  { id: "administration", label: "Administration" },
  { id: "configuration", label: "Configuration" },
]

/** The view in the address (`?view=`), so the sidebar's links and the tabs are one thing (R2: nothing copied). */
export function leaveViewOf(value: string | null): LeaveView {
  return LEAVE_VIEWS.some((item) => item.id === value) ? (value as LeaveView) : "dashboard"
}

export const LEAVE_STATUSES = ["DRAFT", "PENDING", "APPROVED", "REJECTED", "RETURNED", "CANCELLED", "CANCELLATION_PENDING"]

/** LeaveParams' filters (R3): search (application number or reason), employee, leave type, status, dates overlapping. */
export type LeaveFilters = {
  search: string
  employeeId: string
  leaveTypeId: string
  status: string
  fromDate: string
  toDate: string
}

export const EMPTY_LEAVE_FILTERS: LeaveFilters = { search: "", employeeId: "", leaveTypeId: "", status: "", fromDate: "", toDate: "" }

export type LeaveFormValues = {
  employee: AppComboboxOption | null
  leaveTypeId: string
  startDate: string
  endDate: string
  durationType: string
  /** Only sent with HOURLY. */
  hours: string
  reason: string
  contactDuringLeave: string
  file: { id: string; name: string } | null
}

export const EMPTY_LEAVE_FORM: LeaveFormValues = {
  employee: null,
  leaveTypeId: "",
  startDate: "",
  endDate: "",
  durationType: "FULL_DAY",
  hours: "",
  reason: "",
  contactDuringLeave: "",
  file: null,
}

/** Half a day or some hours: for one working day only. */
export const isPartialDay = (durationType: string) => durationType !== "FULL_DAY"

/** A returned application as the form's values, to correct and send again. */
export function leaveFormOf(record: LeaveRequestRecord): LeaveFormValues {
  return {
    employee: { value: record.employeeId, label: employeeOf(record) },
    leaveTypeId: record.leaveTypeId,
    startDate: record.startDate.slice(0, 10),
    endDate: record.endDate.slice(0, 10),
    durationType: record.durationType || "FULL_DAY",
    hours: record.hours != null ? String(record.hours) : "",
    reason: record.reason ?? "",
    contactDuringLeave: record.contactDuringLeave ?? "",
    file: record.fileAttachmentId ? { id: record.fileAttachmentId, name: record.fileName || "Attachment" } : null,
  }
}

export function leavePayload(values: LeaveFormValues) {
  return {
    employeeId: values.employee?.value ?? "",
    leaveTypeId: values.leaveTypeId,
    startDate: values.startDate,
    endDate: values.endDate,
    durationType: values.durationType,
    isHalfDay: values.durationType === "FIRST_HALF" || values.durationType === "SECOND_HALF",
    hours: values.durationType === "HOURLY" ? Number(values.hours) || null : null,
    reason: values.reason.trim() || null,
    contactDuringLeave: values.contactDuringLeave.trim() || null,
    fileAttachmentId: values.file?.id ?? null,
  }
}

export type LeaveAdjustmentValues = {
  employee: AppComboboxOption | null
  leaveTypeId: string
  amount: string
  effectiveDate: string
  reason: string
  reference: string
}

export type LeaveTypeRecord = { id: string; code?: string; name?: string; settings?: Record<string, unknown> | null }

export const leaveTypeLabel = (row: LeaveTypeRecord) => [row.code, row.name].filter(Boolean).join(" · ") || row.id
export const leaveTypeOptions = (rows: LeaveTypeRecord[]): HrOption[] => rows.map((row) => ({ value: row.id, label: leaveTypeLabel(row) }))

/** The durations a leave type allows (its settings: halfDayAllowed, dayUnit HOUR / hourlyAllowed). */
export function durationOptions(settings: Record<string, unknown> | null | undefined): HrOption[] {
  const options: HrOption[] = [{ value: "FULL_DAY", label: "Full day" }]
  if (settings?.halfDayAllowed !== false) options.push({ value: "FIRST_HALF", label: "First half" }, { value: "SECOND_HALF", label: "Second half" })
  if (settings?.dayUnit === "HOUR" || settings?.hourlyAllowed === true) options.push({ value: "HOURLY", label: "Hourly" })
  return options
}

export const statusVariant = (status: string) =>
  status === "APPROVED" ? ("secondary" as const) : status === "REJECTED" ? ("destructive" as const) : ("outline" as const)

export const statusLabel = (status: string | null | undefined) => (status ?? "").replaceAll("_", " ")

/** "first half", "hourly (2 h)". */
export const durationLabel = (record: Pick<LeaveRequestRecord, "durationType" | "hours">) =>
  statusLabel(record.durationType ?? "FULL_DAY").toLowerCase() + (record.hours ? ` (${quantity(record.hours)} h)` : "")

export const quantity = (value: string | number | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })

/** A day the API sends as a date-time ("2026-12-15T00:00:00"): only the day. */
export const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : "-")

export const employeeOf = (record: Pick<LeaveRequestRecord, "employeeCode" | "employeeName" | "employeeId">) =>
  [record.employeeCode, record.employeeName].filter(Boolean).join(" · ") || record.employeeId

export const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

/** A month ("2026-12") as its first and last day. */
export function monthRange(month: string) {
  const [year, m] = month.split("-").map(Number)
  if (!year || !m) return { fromDate: "", toDate: "" }
  const last = new Date(year, m, 0).getDate()
  return { fromDate: `${month}-01`, toDate: `${month}-${String(last).padStart(2, "0")}` }
}
