// HR Imports (code-crafter's hr-payroll/imports): an uploaded .xlsx / .csv becomes a job on the server, run by Hangfire
// (or in the request when it is off). The list reads the organization's jobs from GET /hr/imports/jobs.

export type ImportJobError = { row: number; message: string }

export type ImportJobRow = {
  id: string
  importType: string
  fileName: string
  status: string
  totalRows: number
  processedRows: number
  progress: number
  inserted: number
  updated: number
  failed: number
  errors?: ImportJobError[] | null
  error?: string | null
  startedDate?: string | null
  completedDate?: string | null
  createdDate: string
  createdByName?: string | null
}

// The adapter answers an O2S page as code-crafter's { items, meta }.
export type ImportJobPage = { items: ImportJobRow[] }

export type ImportFormValues = { type: string; file: File | null }

export const IMPORT_TYPES = [
  { value: "employee-details", label: "Employee details" },
  { value: "leave-balances", label: "Leave balances" },
  { value: "loans", label: "Loans" },
  { value: "salary-assignments", label: "Salary assignments" },
  { value: "payroll-ytd", label: "Payroll openings (YTD)" },
]

export const EMPTY_IMPORT_VALUES: ImportFormValues = { type: "employee-details", file: null }

export function importTypeLabel(value: string) {
  return IMPORT_TYPES.find((item) => item.value === value)?.label ?? value.replaceAll("-", " ")
}

export function importStatusVariant(status: string): "secondary" | "outline" | "destructive" {
  return status === "COMPLETED" ? "secondary" : status === "FAILED" ? "destructive" : "outline"
}
