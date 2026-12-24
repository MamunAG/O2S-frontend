import type { AppComboboxOption } from "@/components/app-combobox"

// Pay Group Assignment: which pay group an employee is in from which day. A change adds a row, and the one before ends the
// day before. A payroll takes the employees whose pay group on its period's last day is the run's.

export type PayGroupAssignmentRow = {
  id: string
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  companyName?: string | null
  departmentName?: string | null
  designationName?: string | null
  payGroupId?: string | null
  payGroupCode?: string | null
  payGroupName?: string | null
  /** None = since joining. */
  effectiveFrom?: string | null
  /** The day before the next pay group starts; none = still in force. */
  effectiveTo?: string | null
  status?: "CURRENT" | "UPCOMING" | "ENDED"
  remarks?: string | null
  /** GET by id only: payroll is made until this day since it started, so only the remarks change. */
  paidUntil?: string | null
}

export type PayGroupAssignmentFilters = {
  employee: AppComboboxOption | null
  payGroup: AppComboboxOption | null
  department: AppComboboxOption | null
  status: string
}

/** The list opens on the pay group each employee is in now. */
export const DEFAULT_PAY_GROUP_FILTERS: PayGroupAssignmentFilters = { employee: null, payGroup: null, department: null, status: "CURRENT" }

export const PAY_GROUP_STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "CURRENT", label: "Current" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "ENDED", label: "Ended" },
]

/** assign: a first pay group, or a change from a day. edit: correct a row. */
export type PayGroupAssignmentMode = "assign" | "edit"

export type PayGroupAssignmentValues = {
  employee: AppComboboxOption | null
  payGroup: AppComboboxOption | null
  effectiveFrom: string
  remarks: string
}

export function emptyPayGroupValues(row?: PayGroupAssignmentRow): PayGroupAssignmentValues {
  return { employee: row ? employeeOption(row) : null, payGroup: null, effectiveFrom: "", remarks: "" }
}

export function payGroupValuesOf(row: PayGroupAssignmentRow): PayGroupAssignmentValues {
  return {
    employee: employeeOption(row),
    payGroup: row.payGroupId ? { value: row.payGroupId, label: row.payGroupName ?? row.payGroupId } : null,
    effectiveFrom: (row.effectiveFrom ?? "").slice(0, 10),
    remarks: row.remarks ?? "",
  }
}

function employeeOption(row: PayGroupAssignmentRow): AppComboboxOption {
  return { value: row.employeeId, label: [row.employeeCode, row.employeeName].filter(Boolean).join(" · ") || row.employeeId }
}

/** `sinceJoining`: the row being edited has no date and may stay without one. */
export function payGroupPayload(values: PayGroupAssignmentValues, sinceJoining: boolean): Record<string, unknown> | string {
  if (!values.employee) return "Pick the employee."
  if (!values.payGroup) return "Pick the pay group."
  if (!values.effectiveFrom && !sinceJoining) return "Pick the effective from date."
  return {
    employeeId: values.employee.value,
    payGroupId: values.payGroup.value,
    effectiveFrom: values.effectiveFrom || null,
    remarks: values.remarks.trim() || null,
  }
}

export function payGroupPeriod(from?: string | null, to?: string | null) {
  return `${from ? from.slice(0, 10) : "Since joining"} – ${to ? to.slice(0, 10) : "Open ended"}`
}
