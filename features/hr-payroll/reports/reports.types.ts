// HR Reports (O2S /hr/reports/{type}, /hr/payslips/run/{runId}): the filters are HrReportParams (fromDate, toDate,
// factoryId, employeeId, language); json answers a page, xlsx / pdf a file.

export const REPORT_TYPES = [
  "attendance",
  "overtime",
  "headcount",
  "salary-history",
  "leave",
  "loans",
  "payroll-register",
  "payroll-variance",
  "deductions",
  "tax",
  "provident-fund",
  "gratuity",
  "final-settlements",
] as const

export type ReportFilters = {
  type: string
  fromDate: string
  toDate: string
  factoryId: string
  employeeId: string
  language: string
}

export const EMPTY_REPORT_FILTERS: ReportFilters = {
  type: "attendance",
  fromDate: "",
  toDate: "",
  factoryId: "",
  employeeId: "",
  language: "en",
}

export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "bn", label: "Bangla (Excel only)" },
]

/** The report's query without paging: the preview, Export Excel and PDF all use it. */
export function reportQuery(filters: ReportFilters) {
  return {
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    factoryId: filters.factoryId,
    employeeId: filters.employeeId,
    language: filters.language,
  }
}

export const reportLabel = (type: string) => type.replaceAll("-", " ").replace(/^./, (first) => first.toUpperCase())

/** "employeeCode" -> "Employee code". */
export const columnLabel = (key: string) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (first) => first.toUpperCase())

export function cellText(value: unknown) {
  if (value === null || value === undefined || value === "") return "-"
  if (typeof value === "number") return value.toLocaleString("en-US", { maximumFractionDigits: 2 })
  if (typeof value === "boolean") return value ? "Yes" : "No"
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T00:00:00/.test(value)) return value.slice(0, 10)
  return typeof value === "object" ? JSON.stringify(value) : String(value)
}

export type ReportDownload = { id: string; name: string; format: string; createdDate: string }

export type PayslipValues = {
  run: { value: string; label: string } | null
  format: string
  language: string
}

export const EMPTY_PAYSLIP_VALUES: PayslipValues = { run: null, format: "pdf", language: "en" }
