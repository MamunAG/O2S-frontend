import type { AppComboboxOption } from "@/components/app-combobox"

import type { LoanRecord } from "../operations/operations.types"

export type LoanInstallment = {
  id: string
  dueDate: string
  amount: number
  paidAmount: number
  paidDate?: string | null
}

/** A loan as `GET /hr/loans` answers it (the employee's code / name, the schedule on get by id). */
export type LoanRow = LoanRecord & {
  employeeCode?: string | null
  employeeName?: string | null
  installments?: LoanInstallment[] | null
  createdDate?: string | null
  createdByName?: string | null
}

export type LoanFilters = { search: string; employeeId: string; status: string }
export const EMPTY_LOAN_FILTERS: LoanFilters = { search: "", employeeId: "", status: "" }

export type LoanFormValues = {
  employee: AppComboboxOption | null
  loanNumber: string
  principal: string
  installmentAmount: string
  startDate: string
  remarks: string
}

export const EMPTY_LOAN_VALUES: LoanFormValues = {
  employee: null,
  loanNumber: "",
  principal: "",
  installmentAmount: "",
  startDate: "",
  remarks: "",
}

export const LOAN_STATUSES = ["DRAFT", "APPROVED", "ACTIVE", "PAUSED", "SETTLED", "CANCELLED"]
export const CLOSED_LOAN_STATUSES = ["SETTLED", "CANCELLED"]

/** The API's allowed moves (`LoanStatuses.Next`), with the row menu's wording. */
export const LOAN_NEXT: Record<string, Array<{ status: string; label: string }>> = {
  DRAFT: [{ status: "APPROVED", label: "Approve" }, { status: "CANCELLED", label: "Cancel loan" }],
  APPROVED: [{ status: "ACTIVE", label: "Activate (start deductions)" }, { status: "CANCELLED", label: "Cancel loan" }],
  ACTIVE: [{ status: "PAUSED", label: "Pause deductions" }, { status: "SETTLED", label: "Mark settled" }],
  PAUSED: [
    { status: "ACTIVE", label: "Resume deductions" },
    { status: "SETTLED", label: "Mark settled" },
    { status: "CANCELLED", label: "Cancel loan" },
  ],
}

export function loanEmployee(row: LoanRow) {
  return [row.employeeCode, row.employeeName].filter(Boolean).join(" · ") || row.employeeId
}

export function money(value?: number | string | null) {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "-"
}

export function loanPayload(values: LoanFormValues): Record<string, unknown> | string {
  const principal = Number(values.principal)
  const installmentAmount = Number(values.installmentAmount)
  if (!values.employee || !values.loanNumber.trim() || !values.startDate) {
    return "Employee, loan number, and start date are required."
  }
  if (!(principal > 0) || !(installmentAmount > 0)) return "Principal and installment amount must be more than 0."
  if (installmentAmount > principal) return "The installment cannot be more than the principal."
  return {
    employeeId: values.employee.value,
    loanNumber: values.loanNumber.trim(),
    principal,
    installmentAmount,
    startDate: values.startDate,
    remarks: values.remarks.trim() || null,
  }
}
