import type { ShiftRecord } from "../operations/operations.types"

export type ShiftFilters = { code: string; name: string; isActive: string }
export const EMPTY_SHIFT_FILTERS: ShiftFilters = { code: "", name: "", isActive: "" }

export type ShiftFormValues = {
  /** "" = all companies. */
  companyId: string
  code: string
  name: string
  startTime: string
  endTime: string
  breakMinutes: string
  graceInMinutes: string
  graceOutMinutes: string
  overtimeAfterMinutes: string
  isOvernight: boolean
  isFlexible: boolean
  isActive: boolean
}

export const EMPTY_SHIFT_VALUES: ShiftFormValues = {
  companyId: "",
  code: "",
  name: "",
  startTime: "08:00",
  endTime: "17:00",
  breakMinutes: "60",
  graceInMinutes: "0",
  graceOutMinutes: "0",
  overtimeAfterMinutes: "0",
  isOvernight: false,
  isFlexible: false,
  isActive: true,
}

/** "08:00:00" (the API's TimeOnly) -> "08:00" (a time input's value). */
export function shiftTime(value?: string | null) {
  return (value ?? "").slice(0, 5)
}

/** "17:00:00" -> "5:00 PM"; "" when there is no time. */
export function shiftTime12Hour(value?: string | null) {
  const [hour, minute] = shiftTime(value).split(":")
  if (!hour || !minute) return ""
  const hours = Number(hour)
  return `${hours % 12 || 12}:${minute} ${hours < 12 ? "AM" : "PM"}`
}

export function shiftValuesFrom(record: ShiftRecord): ShiftFormValues {
  return {
    companyId: record.companyId ?? "",
    code: record.code ?? "",
    name: record.name ?? "",
    startTime: shiftTime(record.startTime),
    endTime: shiftTime(record.endTime),
    breakMinutes: String(record.breakMinutes ?? 0),
    graceInMinutes: String(record.graceInMinutes ?? 0),
    graceOutMinutes: String(record.graceOutMinutes ?? 0),
    overtimeAfterMinutes: String(record.overtimeAfterMinutes ?? 0),
    isOvernight: Boolean(record.isOvernight),
    isFlexible: Boolean(record.isFlexible),
    isActive: record.isActive !== false,
  }
}

function minutes(value: string) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : 0
}

export function shiftPayload(values: ShiftFormValues): Record<string, unknown> | string {
  if (!values.code.trim() || !values.name.trim() || !values.startTime || !values.endTime) {
    return "Code, name, start time, and end time are required."
  }
  return {
    companyId: values.companyId || null,
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    startTime: values.startTime,
    endTime: values.endTime,
    breakMinutes: minutes(values.breakMinutes),
    graceInMinutes: minutes(values.graceInMinutes),
    graceOutMinutes: minutes(values.graceOutMinutes),
    overtimeAfterMinutes: minutes(values.overtimeAfterMinutes),
    isOvernight: values.isOvernight,
    isFlexible: values.isFlexible,
    isActive: values.isActive,
  }
}
