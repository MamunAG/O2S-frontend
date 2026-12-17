import type { AppComboboxOption } from "@/components/app-combobox"

import type { PayrollRunRecord } from "../operations/operations.types"

export type PayrollAction = "calculate" | "submit-review" | "approve" | "lock" | "reject" | "reverse" | "paid"

export const PAYROLL_STATUSES = ["DRAFT", "PREPARED", "UNDER_REVIEW", "APPROVED", "LOCKED", "FAILED"]
export const PAID_STATUSES = ["UNPAID", "PROCESSING", "PARTIALLY_PAID", "PAID", "FAILED"]
export const FREQUENCIES = ["WEEKLY", "BIWEEKLY", "SEMIMONTHLY", "MONTHLY"]
export const RUN_TYPES = ["REGULAR", "BONUS", "ARREARS", "ADJUSTMENT", "FINAL_SETTLEMENT"]
export const FORMULA_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** PayrollParams' run filters (R3): search (company, pay group, run type, frequency, currency) and status. */
export type PayrollFilters = { search: string; status: string }
export const EMPTY_PAYROLL_FILTERS: PayrollFilters = { search: "", status: "" }

/** The moves a run's status allows (preparer, reviewer and approver are three different users: the API checks). */
export function payrollActions(status: string): PayrollAction[] {
  switch (status) {
    case "DRAFT":
    case "FAILED":
      return ["calculate"]
    case "PREPARED":
      return ["submit-review"]
    case "UNDER_REVIEW":
      return ["approve", "reject"]
    case "APPROVED":
      return ["lock"]
    case "LOCKED":
      return ["paid", "reverse"]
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
  reverse: "Reverse",
  paid: "Update paid status",
}

export type FormulaInputRow = { key: string; name: string; value: string }

export type PayrollFormValues = {
  company: AppComboboxOption | null
  payGroupId: string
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
  sequence: string
  formulaInputs: FormulaInputRow[]
}

export const NO_RULE_PACK = "__default__"

export const EMPTY_PAYROLL_VALUES: PayrollFormValues = {
  company: null,
  payGroupId: "",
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
  sequence: "1",
  formulaInputs: [],
}

/** The create body, or the first problem as a sentence. */
export function payrollPayload(values: PayrollFormValues) {
  if (!values.company || !values.payGroupId || !values.periodStart || !values.periodEnd || !values.paymentDate)
    return "Company, pay group, period and payment date are required."
  if (values.periodEnd < values.periodStart) return "The period cannot end before it starts."
  if (values.processingMode === "INDIVIDUAL" && !values.employeeId) return "Select the employee to process."
  const bulk = values.processingMode === "BULK"
  if (bulk && !values.includeAllEligible && !values.departmentId && !values.sectionName && !values.designationId)
    return "Select a department, section or designation, or include every eligible employee."
  const sequence = Number(values.sequence)
  if (!Number.isInteger(sequence) || sequence < 1) return "The sequence must be a whole number from 1."
  const currency = values.currency.trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency)) return "The currency is a 3-letter code (BDT, USD …)."
  const formulaInputs: Record<string, number> = {}
  for (const row of values.formulaInputs) {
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
    payGroupId: values.payGroupId,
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
    rulePackId: values.rulePackId === NO_RULE_PACK ? null : values.rulePackId,
    currency,
    sequence,
    formulaInputs,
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
  status === "LOCKED" ? ("secondary" as const) : status === "FAILED" || status === "REVERSED" ? ("destructive" as const) : ("outline" as const)
