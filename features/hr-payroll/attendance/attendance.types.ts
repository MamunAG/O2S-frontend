// Attendance (O2S /hr/attendance): the days worked out from the punches, the punches, corrections of finalized days,
// overtime requests, device keys and the vendor APIs O2S polls. Shapes are the O2S DTOs.

import type { AppComboboxOption } from "@/components/app-combobox"
import { formatAuditDateTime } from "@/components/app-audit-columns"

export type AttendanceView = "days" | "punches" | "corrections" | "overtime" | "device-keys" | "vendor-apis"

export const ATTENDANCE_VIEWS: Array<{ id: AttendanceView; label: string }> = [
  { id: "days", label: "Attendance days" },
  { id: "punches", label: "Punches" },
  { id: "corrections", label: "Corrections" },
  { id: "overtime", label: "Overtime" },
  { id: "device-keys", label: "Device keys" },
  { id: "vendor-apis", label: "Vendor APIs" },
]

export function attendanceViewOf(value: string | null): AttendanceView {
  return ATTENDANCE_VIEWS.some((item) => item.id === value) ? (value as AttendanceView) : "days"
}

/** The list route of each view (under /api/v1/hr/attendance); vendor APIs have their own section. */
export const ATTENDANCE_LIST_PATHS: Record<Exclude<AttendanceView, "vendor-apis">, string> = {
  days: "days",
  punches: "punches",
  corrections: "corrections",
  overtime: "overtime",
  "device-keys": "integration-credentials",
}

export const DAY_STATUSES = ["PRESENT", "ABSENT", "LEAVE", "HOLIDAY", "WEEKLY_OFF", "MISSING_PUNCH"] as const
export const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const
export const DIRECTIONS = ["IN", "OUT", "UNKNOWN"] as const

export type AttendanceDayRecord = {
  id: string
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  workDate: string
  shiftId?: string | null
  shiftCode?: string | null
  status: string
  firstIn?: string | null
  lastOut?: string | null
  workedMinutes: number
  lateMinutes: number
  earlyExitMinutes: number
  /** Worked out from the punches; paid only once approved. */
  overtimeMinutes: number
  approvedOvertimeMinutes: number
  /** The part of the day on approved leave: 1, 0.5, or a fraction for hourly leave. */
  leaveDays: number
  isFinalized: boolean
  rowVersion: number
  updatedDate?: string | null
  updatedByName?: string | null
}

export type AttendancePunchRecord = {
  id: string
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  source: string
  externalEventId: string
  punchedAt: string
  direction: string
  deviceIdentifier?: string | null
  createdDate?: string | null
}

export type CorrectionValues = {
  status?: string
  firstIn?: string | null
  lastOut?: string | null
  workedMinutes?: number
  lateMinutes?: number
  earlyExitMinutes?: number
  overtimeMinutes?: number
  leaveDays?: number
}

export type AttendanceCorrectionRecord = {
  id: string
  attendanceDayId: string
  requestedValues?: CorrectionValues | null
  reason: string
  status?: string | null
  decidedByName?: string | null
  decidedDate?: string | null
  decisionComment?: string | null
  rowVersion: number
  employeeId: string
  employeeName?: string | null
  workDate?: string | null
  createdByName?: string | null
  createdDate?: string | null
}

export type OvertimeRecord = {
  id: string
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  workDate: string
  requestedMinutes: number
  approvedMinutes?: number | null
  reason?: string | null
  status?: string | null
  decidedByName?: string | null
  decidedDate?: string | null
  decisionComment?: string | null
  rowVersion: number
  createdByName?: string | null
  createdDate?: string | null
}

export type DeviceKeyRecord = {
  id: string
  source: string
  keyPrefix: string
  /** Whose employee codes the device sends; none = any company. */
  companyId?: string | null
  companyName?: string | null
  allowedIps: string[]
  revokedDate?: string | null
  lastUsedDate?: string | null
  createdDate?: string | null
  createdByName?: string | null
  /** Only in the create answer: shown once. */
  secret?: string | null
}

export type AttendanceFilters = {
  employeeId: string
  fromDate: string
  toDate: string
  status: string
  isFinalized: string
  source: string
}

export const EMPTY_ATTENDANCE_FILTERS: AttendanceFilters = {
  employeeId: "",
  fromDate: "",
  toDate: "",
  status: "",
  isFinalized: "",
  source: "",
}

/** The query of a view: only the AttendanceParams its list reads (R3). */
export function attendanceQuery(view: AttendanceView, filters: AttendanceFilters) {
  switch (view) {
    case "days":
      return {
        employeeId: filters.employeeId,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
        status: filters.status,
        isFinalized: filters.isFinalized,
      }
    case "punches":
      return { employeeId: filters.employeeId, fromDate: filters.fromDate, toDate: filters.toDate, source: filters.source }
    case "corrections":
      return { employeeId: filters.employeeId, status: filters.status }
    case "overtime":
      return { employeeId: filters.employeeId, fromDate: filters.fromDate, toDate: filters.toDate, status: filters.status }
    default:
      return {}
  }
}

// --- the action dialog ---

export type AttendanceMode =
  | "derive"
  | "punch"
  | "correction"
  | "overtime"
  | "overtime-range"
  | "overtime-range-decision"
  | "correction-decision"
  | "overtime-decision"
  | "device-key"

export type AttendanceFormValues = {
  employee: AppComboboxOption | null
  dateFrom: string
  dateTo: string
  finalize: boolean
  punchDate: string
  punchTime: string
  direction: string
  deviceIdentifier: string
  externalEventId: string
  workDate: string
  requestedMinutes: string
  reason: string
  // correction: the day's values, changed where needed (only the changed ones are sent)
  status: string
  firstIn: string
  lastOut: string
  workedMinutes: string
  lateMinutes: string
  earlyExitMinutes: string
  overtimeMinutes: string
  leaveDays: string
  decision: string
  approvedMinutes: string
  comment: string
  company: AppComboboxOption | null
  source: string
  allowedIps: string
}

export const EMPTY_ATTENDANCE_FORM: AttendanceFormValues = {
  employee: null,
  dateFrom: "",
  dateTo: "",
  finalize: false,
  punchDate: "",
  punchTime: "",
  direction: "UNKNOWN",
  deviceIdentifier: "",
  externalEventId: "",
  workDate: "",
  requestedMinutes: "60",
  reason: "",
  status: "",
  firstIn: "",
  lastOut: "",
  workedMinutes: "",
  lateMinutes: "",
  earlyExitMinutes: "",
  overtimeMinutes: "",
  leaveDays: "",
  decision: "APPROVED",
  approvedMinutes: "",
  comment: "",
  company: null,
  source: "",
  allowedIps: "",
}

/** What the dialog works on: the row it was opened from. */
export type AttendanceTarget =
  | { kind: "day"; record: AttendanceDayRecord }
  | { kind: "correction"; record: AttendanceCorrectionRecord }
  | { kind: "overtime"; record: OvertimeRecord }
  | null

export type DeriveResult = { processed: number; skippedFinalized: number; employees: number; dates: number; finalized: boolean; skippedNotEmployed: number; skippedFuture: number }
export type OvertimeRangeResult = { requests: number; employees: number; minutes: number; skipped: number }
export type IngestResult = { inserted: number; duplicates: number; rejected: number; missingEmployees: string[] }

/** The answer the dialog shows after a save (R32). */
export type AttendanceResult =
  | { mode: "derive"; data: DeriveResult }
  | { mode: "punch"; data: IngestResult }
  | { mode: "correction" | "correction-decision"; data: AttendanceCorrectionRecord }
  | { mode: "overtime" | "overtime-decision"; data: OvertimeRecord }
  | { mode: "overtime-range" | "overtime-range-decision"; data: OvertimeRangeResult }
  | { mode: "device-key"; data: DeviceKeyRecord }

// --- helpers ---

export const label = (value?: string | null) =>
  value ? value.replaceAll("_", " ").toLowerCase().replace(/^./, (first) => first.toUpperCase()) : "-"

export const day = (value?: string | null) => (value ? value.slice(0, 10) : "-")

export const employeeOf = (record: { employeeCode?: string | null; employeeName?: string | null; employeeId?: string }) =>
  [record.employeeCode, record.employeeName].filter(Boolean).join(" · ") || "-"

/** Overtime is for a day that was worked: present, or a holiday / weekly off with punches (the API's rule). */
export const canRequestOvertime = (record: AttendanceDayRecord) =>
  record.status === "PRESENT" || (["HOLIDAY", "WEEKLY_OFF"].includes(record.status) && record.workedMinutes > 0)

/** 485 -> "8h 05m". */
export function minutes(value?: number | null) {
  if (value == null) return "-"
  const hours = Math.floor(value / 60)
  return hours ? `${hours}h ${String(value % 60).padStart(2, "0")}m` : `${value}m`
}

/** A punch / in / out time in the device's time zone. */
export const time = (value?: string | null) => (value ? formatAuditDateTime(value) : "-")

export function statusVariant(status?: string | null): "default" | "secondary" | "destructive" | "outline" {
  if (status === "PRESENT" || status === "APPROVED") return "secondary"
  if (status === "ABSENT" || status === "MISSING_PUNCH" || status === "REJECTED") return "destructive"
  if (status === "PENDING") return "default"
  return "outline"
}

/** An ISO time -> the "yyyy-MM-ddTHH:mm" of the device's time zone (the correction's in / out fields). */
export function localDateTime(value?: string | null) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** The correction's changed fields in words ("Status: Present · First in: …"). */
export function correctionSummary(values?: CorrectionValues | null) {
  if (!values) return "-"
  const parts: string[] = []
  if (values.status) parts.push(`Status: ${label(values.status)}`)
  if ("firstIn" in values) parts.push(`First in: ${values.firstIn ? time(values.firstIn) : "none"}`)
  if ("lastOut" in values) parts.push(`Last out: ${values.lastOut ? time(values.lastOut) : "none"}`)
  if (values.workedMinutes != null) parts.push(`Worked: ${minutes(values.workedMinutes)}`)
  if (values.lateMinutes != null) parts.push(`Late: ${minutes(values.lateMinutes)}`)
  if (values.earlyExitMinutes != null) parts.push(`Early exit: ${minutes(values.earlyExitMinutes)}`)
  if (values.overtimeMinutes != null) parts.push(`Overtime: ${minutes(values.overtimeMinutes)}`)
  if (values.leaveDays != null) parts.push(`On leave: ${values.leaveDays} day`)
  return parts.join(" · ") || "-"
}

/** The form's values for a mode, prefilled from the row it was opened from. */
export function attendanceFormFor(mode: AttendanceMode, target: AttendanceTarget): AttendanceFormValues {
  const values: AttendanceFormValues = { ...EMPTY_ATTENDANCE_FORM, externalEventId: mode === "punch" ? `manual-${Date.now()}` : "" }
  if (target?.kind === "day") {
    const record = target.record
    values.employee = { value: record.employeeId, label: employeeOf(record) }
    values.workDate = day(record.workDate)
    values.status = record.status
    values.firstIn = localDateTime(record.firstIn)
    values.lastOut = localDateTime(record.lastOut)
    values.workedMinutes = String(record.workedMinutes)
    values.lateMinutes = String(record.lateMinutes)
    values.earlyExitMinutes = String(record.earlyExitMinutes)
    values.overtimeMinutes = String(record.overtimeMinutes)
    values.leaveDays = String(record.leaveDays)
    if (mode === "overtime" && record.overtimeMinutes > 0) values.requestedMinutes = String(record.overtimeMinutes)
  }
  if (target?.kind === "overtime") values.approvedMinutes = String(target.record.requestedMinutes)
  return values
}

const MINUTE_FIELDS = ["workedMinutes", "lateMinutes", "earlyExitMinutes", "overtimeMinutes"] as const

/** The correction's requested values: only what differs from the day. An error string when nothing changed. */
export function correctionValues(values: AttendanceFormValues, record: AttendanceDayRecord): CorrectionValues | string {
  const changed: CorrectionValues = {}
  if (values.status && values.status !== record.status) changed.status = values.status
  if (values.firstIn !== localDateTime(record.firstIn)) changed.firstIn = values.firstIn ? new Date(values.firstIn).toISOString() : null
  if (values.lastOut !== localDateTime(record.lastOut)) changed.lastOut = values.lastOut ? new Date(values.lastOut).toISOString() : null
  for (const field of MINUTE_FIELDS) {
    const text = values[field].trim()
    if (text === String(record[field])) continue
    const value = Number(text)
    if (!text || !Number.isInteger(value) || value < 0) return "Minutes must be whole numbers of 0 or more."
    changed[field] = value
  }
  // The part on leave: 0 up to 1; a whole day is the status Leave, which sets it itself.
  const status = values.status || record.status
  const leaveText = values.leaveDays.trim()
  if (["PRESENT", "ABSENT", "MISSING_PUNCH"].includes(status) && leaveText !== String(record.leaveDays)) {
    const value = Number(leaveText)
    if (!leaveText || !(value >= 0 && value < 1)) return "The part on leave must be from 0 to less than 1. For a whole day choose the status Leave."
    changed.leaveDays = value
  }
  return Object.keys(changed).length ? changed : "Change at least one value to request a correction."
}
