import type { AppComboboxOption } from "@/components/app-combobox"

import type { PayrollRunRecord, PayrollScopeEmployee } from "../operations/operations.types"

export type PayrollAction = "calculate" | "submit-review" | "approve" | "lock" | "reject" | "cancel" | "reverse" | "paid"

export const PAYROLL_STATUSES = ["DRAFT", "PREPARED", "UNDER_REVIEW", "APPROVED", "LOCKED", "FAILED"]
export const PAID_STATUSES = ["UNPAID", "PROCESSING", "PARTIALLY_PAID", "PAID", "FAILED"]
export const FREQUENCIES = ["WEEKLY", "BIWEEKLY", "SEMIMONTHLY", "MONTHLY"]
export const RUN_TYPES = ["REGULAR", "BONUS", "ARREARS", "ADJUSTMENT", "FINAL_SETTLEMENT"]
/** These pay only the amount typed for each employee, never the salary. */
export const AMOUNT_RUN_TYPES = ["BONUS", "ARREARS", "ADJUSTMENT"]
/** These steps need a reason. */
export const REASON_ACTIONS: PayrollAction[] = ["reject", "cancel"]
export const FORMULA_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** PayrollParams' run filters (R3): search (company, pay group, run type, frequency, currency) and status. */
export type PayrollFilters = { search: string; status: string }
export const EMPTY_PAYROLL_FILTERS: PayrollFilters = { search: "", status: "" }

/** The moves a run's status allows (preparer, reviewer and approver are three different users: the API checks). */
export function payrollActions({ status, runType }: Pick<PayrollRunRecord, "status" | "runType">): PayrollAction[] {
  switch (status) {
    case "DRAFT":
    case "FAILED":
      return ["calculate", "cancel"]
    case "PREPARED":
      return ["submit-review", "calculate", "cancel"]
    case "UNDER_REVIEW":
      return ["approve", "reject", "cancel"]
    case "APPROVED":
      return ["lock", "reject", "cancel"]
    case "LOCKED":
      return runType === "REVERSAL" ? ["paid"] : ["paid", "reverse"]
    default:
      return []
  }
}

export const ACTION_LABELS: Record<PayrollAction, string> = {
  calculate: "Calculate",
  "submit-review": "Submit for review",
  approve: "Approve",
  lock: "Lock",
  reject: "Reject",
  cancel: "Cancel run",
  reverse: "Reverse",
  paid: "Update paid status",
}

/** The run's steps as its history names them. */
export const STEP_LABELS: Record<string, string> = {
  create: "Created",
  calculate: "Calculated",
  "submit-review": "Submitted for review",
  approve: "Approved",
  lock: "Locked",
  reject: "Rejected",
  cancel: "Cancelled",
  reverse: "Reversal",
  "paid-status": "Paid status",
}

/** The calculation's warnings in words. */
export const WARNING_LABELS: Record<string, string> = {
  NO_ATTENDANCE_DATA: "No attendance processed",
  INCOMPLETE_ATTENDANCE: "Attendance not processed for every day",
  PARTIAL_PERIOD: "Joined or left within the period",
  SALARY_CHANGED_IN_PERIOD: "Salary changed within the period (averaged by days)",
  SALARY_PART_OF_PERIOD: "Salary assignment covers only part of the period",
  LOAN_PARTLY_DEDUCTED: "Loan installment not fully deducted",
  LOAN_LEFT_AT_SEPARATION: "Left with a loan still outstanding",
  LEAVE_WITHOUT_APPROVED_POLICY: "Leave without an approved request",
  LEAVE_NOT_PROCESSED: "Leave approved after the attendance was processed: process those days again",
  OVERTIME_NOT_APPROVED: "Some worked-out overtime is not approved, so it is not paid",
  MISSING_PUNCH: "Missing punch",
  NEGATIVE_NET_PAY: "Net pay below zero",
  NO_TAXABLE_EARNING: "No earning is ticked Taxable in the salary structure, so no tax",
  TAX_NOT_DEDUCTED: "Tax worked out but not deducted: the salary structure has no TAX_DEDUCTION deduction",
  TAX_STATUS_UNKNOWN: "Tax status is not one of the list: the general tax-free limit was used",
  PROVIDENT_FUND_NOT_IN_STRUCTURE: "Provident fund worked out but missing from the salary structure (PF_EMPLOYEE / PF_EMPLOYER)",
}

export type AmountRow = { amount: string; note: string }

export type FormulaInputRow = { key: string; name: string; value: string }

export type PayrollFormValues = {
  company: AppComboboxOption | null
  payGroup: AppComboboxOption | null
  processingMode: "INDIVIDUAL" | "BULK"
  employeeId: string
  departmentId: string
  designationId: string
  sectionName: string
  includeAllEligible: boolean
  frequency: string
  runType: string
  periodStart: string
  periodEnd: string
  paymentDate: string
  rulePackId: string
  currency: string
  /** Empty = the next free number. */
  sequence: string
  formulaInputs: FormulaInputRow[]
  /** BONUS / ARREARS / ADJUSTMENT: by employee id; only the employees in the scope are sent. */
  amounts: Record<string, AmountRow>
}

export const NO_RULE_PACK = "__default__"

export const EMPTY_PAYROLL_VALUES: PayrollFormValues = {
  company: null,
  payGroup: null,
  processingMode: "BULK",
  employeeId: "",
  departmentId: "",
  designationId: "",
  sectionName: "",
  includeAllEligible: true,
  frequency: "MONTHLY",
  runType: "REGULAR",
  periodStart: "",
  periodEnd: "",
  paymentDate: "",
  rulePackId: NO_RULE_PACK,
  currency: "BDT",
  sequence: "",
  formulaInputs: [],
  amounts: {},
}

/** The employees of the company and pay group that the form's selection covers. */
export function selectedEmployees(values: PayrollFormValues, employees: PayrollScopeEmployee[]) {
  return employees.filter((employee) => {
    if (values.processingMode === "INDIVIDUAL") return employee.id === values.employeeId
    if (values.includeAllEligible) return true
    if (!values.departmentId && !values.designationId && !values.sectionName) return false
    return (
      (!values.departmentId || employee.departmentId === values.departmentId) &&
      (!values.designationId || employee.designationId === values.designationId) &&
      (!values.sectionName || employee.sectionName === values.sectionName)
    )
  })
}

/** The amount rows to send: the filled ones of the employees in the scope, or the first problem. */
function employeeAmounts(values: PayrollFormValues, employees: PayrollScopeEmployee[]) {
  const rows: Array<{ employeeId: string; amount: number; note: string | null }> = []
  for (const employee of selectedEmployees(values, employees)) {
    const row = values.amounts[employee.id]
    if (!row?.amount.trim()) {
      if (row?.note.trim()) return `Give ${employee.employeeCode} an amount, or clear the note.`
      continue
    }
    const amount = Number(row.amount)
    if (!Number.isFinite(amount) || amount === 0) return `${employee.employeeCode}: enter an amount other than zero, or leave it empty.`
    if (amount < 0 && values.runType !== "ADJUSTMENT") return `${employee.employeeCode}: only an adjustment can take money back (an amount below zero).`
    rows.push({ employeeId: employee.id, amount, note: row.note.trim() || null })
  }
  return rows.length ? rows : `Enter the amount of at least one employee: a ${label(values.runType).toLowerCase()} run pays only the amounts given.`
}

/** The create body, or the first problem as a sentence. */
export function payrollPayload(values: PayrollFormValues, employees: PayrollScopeEmployee[]) {
  if (!values.company || !values.payGroup || !values.periodStart || !values.periodEnd || !values.paymentDate)
    return "Company, pay group, period and payment date are required."
  if (values.periodEnd < values.periodStart) return "The period cannot end before it starts."
  if (values.processingMode === "INDIVIDUAL" && !values.employeeId) return "Select the employee to process."
  const bulk = values.processingMode === "BULK"
  if (bulk && !values.includeAllEligible && !values.departmentId && !values.sectionName && !values.designationId)
    return "Select a department, section or designation, or include every eligible employee."
  const sequence = values.sequence.trim() ? Number(values.sequence) : null
  if (sequence !== null && (!Number.isInteger(sequence) || sequence < 1)) return "The sequence must be a whole number from 1, or empty for the next free one."
  const currency = values.currency.trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency)) return "The currency is a 3-letter code (BDT, USD …)."
  const amountRun = AMOUNT_RUN_TYPES.includes(values.runType)
  const amounts = amountRun ? employeeAmounts(values, employees) : null
  if (typeof amounts === "string") return amounts
  const formulaInputs: Record<string, number> = {}
  for (const row of amountRun ? [] : values.formulaInputs) {
    const name = row.name.trim().toUpperCase()
    if (!name && !row.value.trim()) continue
    if (!FORMULA_NAME.test(name)) return `"${row.name}" is not a formula variable name (letters, digits and _, not starting with a digit).`
    const value = Number(row.value)
    if (row.value.trim() === "" || !Number.isFinite(value)) return `Give ${name} a number.`
    if (name in formulaInputs) return `${name} is given twice.`
    formulaInputs[name] = value
  }
  const filtered = bulk && !values.includeAllEligible
  return {
    companyId: values.company.value,
    payGroupId: values.payGroup.value,
    processingMode: values.processingMode,
    employeeId: bulk ? null : values.employeeId,
    departmentId: filtered ? values.departmentId || null : null,
    designationId: filtered ? values.designationId || null : null,
    sectionName: filtered ? values.sectionName || null : null,
    includeAllEligible: bulk ? values.includeAllEligible : false,
    frequency: values.frequency,
    runType: values.runType,
    periodStart: values.periodStart,
    periodEnd: values.periodEnd,
    paymentDate: values.paymentDate,
    rulePackId: amountRun || values.rulePackId === NO_RULE_PACK ? null : values.rulePackId,
    currency,
    sequence,
    formulaInputs,
    employeeAmounts: amounts,
  }
}

export const label = (value: string | null | undefined) => (value ?? "").replaceAll("_", " ")
export const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : "-")

export function money(value: unknown, currency = "BDT") {
  const amount = Number(value)
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number.isFinite(amount) ? amount : 0)
  } catch {
    return `${currency} ${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`
  }
}

export function scopeLabel(run: PayrollRunRecord) {
  const criteria = run.selectionCriteria ?? {}
  if (run.processingMode === "INDIVIDUAL") return "One employee"
  if (criteria.includeAllEligible) return "Every eligible employee"
  const parts = [criteria.departmentIds?.length ? "department" : "", criteria.sectionNames?.length ? "section" : "", criteria.designationIds?.length ? "designation" : ""].filter(Boolean)
  return parts.length ? `By ${parts.join(" + ")}` : "Bulk"
}

export const statusVariant = (status: string) =>
  status === "LOCKED" ? ("secondary" as const) : ["FAILED", "REVERSED", "CANCELLED"].includes(status) ? ("destructive" as const) : ("outline" as const)
