import type { AppComboboxOption } from "@/components/app-combobox"

import type { RosterRecord, ShiftRecord } from "../operations/operations.types"

/** A roster row as the list answers it: the employee's code / name and the shift (`shift`, or O2S's `shifts`). */
export type RosterRow = RosterRecord & {
  employeeCode?: string | null
  employeeName?: string | null
  shift?: Partial<ShiftRecord> | null
  shifts?: Partial<ShiftRecord> | null
  deletedDate?: string | null
}

export type RosterFilters = {
  employeeId: string
  /** The employee's company; the API keeps `companyId` for the organization. */
  employeeCompanyId: string
  departmentId: string
  designationId: string
  shiftId: string
  activeOn: string
}
export const EMPTY_ROSTER_FILTERS: RosterFilters = {
  employeeId: "",
  employeeCompanyId: "",
  departmentId: "",
  designationId: "",
  shiftId: "",
  activeOn: "",
}

/** The options picked in the filter comboboxes (the filters above hold only their ids). */
export type RosterFilterOptions = Record<"employee" | "company" | "department" | "designation" | "shift", AppComboboxOption | null>
export const EMPTY_ROSTER_FILTER_OPTIONS: RosterFilterOptions = {
  employee: null,
  company: null,
  department: null,
  designation: null,
  shift: null,
}

export type RosterFormValues = {
  employee: AppComboboxOption | null
  shift: AppComboboxOption | null
  effectiveFrom: string
  effectiveTo: string
  weeklyOffDays: number[]
}

export const EMPTY_ROSTER_VALUES: RosterFormValues = {
  employee: null,
  shift: null,
  effectiveFrom: "",
  effectiveTo: "",
  weeklyOffDays: [5],
}

/** 0 = Sunday … 6 = Saturday, as the API stores them. */
export const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

export function rosterShift(row: RosterRow) {
  return row.shift ?? row.shifts ?? null
}

export function rosterEmployeeLabel(row: RosterRow) {
  return [row.employeeCode, row.employeeName].filter(Boolean).join(" · ") || row.employeeId
}

export function rosterValuesFrom(row: RosterRow): RosterFormValues {
  const shift = rosterShift(row)
  return {
    employee: row.employeeId ? { value: row.employeeId, label: rosterEmployeeLabel(row) } : null,
    shift: row.shiftId ? { value: row.shiftId, label: shift?.name ?? row.shiftId } : null,
    effectiveFrom: row.effectiveFrom?.slice(0, 10) ?? "",
    effectiveTo: row.effectiveTo?.slice(0, 10) ?? "",
    weeklyOffDays: [...(row.weeklyOffDays ?? [])].sort(),
  }
}

export function rosterPayload(values: RosterFormValues): Record<string, unknown> | string {
  if (!values.employee || !values.shift || !values.effectiveFrom) {
    return "Employee, shift, and effective-from date are required."
  }
  if (!values.weeklyOffDays.length) return "Pick at least one weekly-off day."
  if (values.effectiveTo && values.effectiveTo < values.effectiveFrom) {
    return "The effective-to date cannot be before the effective-from date."
  }
  return {
    employeeId: values.employee.value,
    shiftId: values.shift.value,
    effectiveFrom: values.effectiveFrom,
    effectiveTo: values.effectiveTo || null,
    weeklyOffDays: values.weeklyOffDays,
  }
}
