import type { StatutoryRuleRecord } from "../operations/operations.types"
import type { HrFormValues } from "../shared/hr-form-dialog"

/** One tax bracket: the income it covers ("" on the last row: everything above) and its rate in percent. */
export type BracketRow = { key: string; amount: string; percent: string }

/** The form of a rule pack. `extra` holds the rules with no field here (overtime, gratuity), kept as they were. */
export type StatutoryRuleForm = { values: HrFormValues; brackets: BracketRow[]; extra: Record<string, unknown> }

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map(
  (label, index) => ({ value: String(index + 1), label }),
)

export const ROUNDING = [
  { value: "0", label: "Whole amount" },
  { value: "2", label: "2 decimals" },
]

let nextKey = 0
export function newBracket(amount = "", percent = ""): BracketRow {
  nextKey += 1
  return { key: `b${nextKey}`, amount, percent }
}

function objectOf(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value))
const percentOf = (rate: unknown) => (typeof rate === "number" ? String(Number((rate * 100).toFixed(6))) : "")
const rateOf = (percent: number) => Number((percent / 100).toFixed(8))

export function emptyRuleForm(): StatutoryRuleForm {
  return {
    values: {
      code: "", name: "", jurisdiction: "BD", sourceUrl: "", effectiveFrom: "", effectiveTo: "", sourcePublishedAt: "",
      taxOn: true, yearStartMonth: "7", annualTaxFreeThreshold: "", womenAndSeniors: "", disabledOrThirdGender: "", warWounded: "", guardianOfDisabledExtra: "",
      exemptionOneIn: "", exemptionCap: "", minimumTax: "", monthlyRounding: "0",
      fundOn: false, basis: "BASIC", employeePercent: "", employerPercent: "", minServiceMonths: "12",
    },
    brackets: [newBracket(), newBracket()],
    extra: {},
  }
}

/** A saved pack as the form shows it; also what a new version starts from. */
export function ruleFormOf(record: StatutoryRuleRecord): StatutoryRuleForm {
  const { tax: taxRules, providentFund, ...extra } = record.rules ?? {}
  const tax = objectOf(taxRules)
  const limits = objectOf(tax.taxFreeLimits)
  const exemption = objectOf(tax.salaryExemption)
  const fund = objectOf(providentFund)
  const brackets = Array.isArray(tax.brackets) ? tax.brackets.map(objectOf) : []
  return {
    values: {
      code: record.code,
      name: record.name,
      jurisdiction: record.jurisdiction,
      sourceUrl: record.sourceUrl ?? "",
      effectiveFrom: record.effectiveFrom?.slice(0, 10) ?? "",
      effectiveTo: record.effectiveTo?.slice(0, 10) ?? "",
      sourcePublishedAt: record.sourcePublishedAt?.slice(0, 10) ?? "",
      taxOn: Boolean(taxRules),
      yearStartMonth: text(tax.yearStartMonth) || "7",
      annualTaxFreeThreshold: text(tax.annualTaxFreeThreshold),
      womenAndSeniors: text(limits.womenAndSeniors),
      disabledOrThirdGender: text(limits.disabledOrThirdGender),
      warWounded: text(limits.warWounded),
      guardianOfDisabledExtra: text(limits.guardianOfDisabledExtra),
      exemptionOneIn: text(exemption.oneIn),
      exemptionCap: text(exemption.cap),
      minimumTax: text(tax.minimumTax),
      monthlyRounding: text(tax.monthlyRounding) || "2",
      fundOn: fund.enabled === true,
      basis: text(fund.basis) || "BASIC",
      employeePercent: percentOf(fund.employeeRate),
      employerPercent: percentOf(fund.employerRate),
      minServiceMonths: text(fund.minServiceMonths) || "0",
    },
    brackets: brackets.length ? brackets.map((item) => newBracket(text(item.upto), percentOf(item.rate))) : [newBracket(), newBracket()],
    extra,
  }
}

/** The request body, or what is wrong (the API's PayrollPolicy has the same rules and more). */
export function rulePayload(form: StatutoryRuleForm): Record<string, unknown> | string {
  const { values, brackets, extra } = form
  const value = (name: string) => text(values[name]).trim()
  const number = (name: string) => (value(name) === "" ? null : Number(value(name)))
  if (!value("code") || !value("name") || !value("jurisdiction") || !value("effectiveFrom") || !value("sourceUrl")) {
    return "Code, name, jurisdiction, effective-from date, and source URL are required."
  }
  const numeric = [
    ["annualTaxFreeThreshold", "Tax-free limit"], ["womenAndSeniors", "Women and 65+"], ["disabledOrThirdGender", "Disabled and third gender"],
    ["warWounded", "War-wounded"], ["guardianOfDisabledExtra", "Guardian of a disabled person"], ["exemptionOneIn", "Exempt part"], ["exemptionCap", "Exempt at most"],
    ["minimumTax", "Minimum tax"], ["employeePercent", "Employee's rate"], ["employerPercent", "Employer's rate"], ["minServiceMonths", "Service needed"],
  ]
  const wrong = numeric.find(([name]) => !Number.isFinite(number(name) ?? 0) || (number(name) ?? 0) < 0)
  if (wrong) return `${wrong[1]} must be a number, 0 or more.`

  const rules: Record<string, unknown> = { ...extra }
  if (values.taxOn) {
    if (number("annualTaxFreeThreshold") === null) return "Enter the tax-free limit."
    if (number("exemptionCap") !== null && number("exemptionOneIn") === null) return "Enter the exempt part of the salary, for example 3 for one third."
    const rows = brackets.map((row, index) => {
      const last = index === brackets.length - 1
      return { upto: last ? null : Number(row.amount), rate: rateOf(Number(row.percent)), ok: row.percent.trim() !== "" && Number(row.percent) >= 0 && Number(row.percent) <= 100 && (last || Number(row.amount) > 0) }
    })
    const bad = rows.findIndex((row) => !row.ok)
    if (bad >= 0) return `Tax bracket ${bad + 1} needs ${bad === rows.length - 1 ? "" : "an amount above 0 and "}a rate from 0 to 100%.`
    rules.tax = {
      yearStartMonth: number("yearStartMonth"),
      annualTaxFreeThreshold: number("annualTaxFreeThreshold"),
      taxFreeLimits: {
        womenAndSeniors: number("womenAndSeniors"),
        disabledOrThirdGender: number("disabledOrThirdGender"),
        warWounded: number("warWounded"),
        guardianOfDisabledExtra: number("guardianOfDisabledExtra") ?? 0,
      },
      salaryExemption: number("exemptionOneIn") === null ? null : { oneIn: number("exemptionOneIn"), cap: number("exemptionCap") },
      brackets: rows.map(({ upto, rate }) => ({ upto, rate })),
      minimumTax: number("minimumTax"),
      monthlyRounding: number("monthlyRounding"),
    }
  }
  if (values.fundOn && (number("employeePercent") === null || number("employerPercent") === null || !value("basis"))) {
    return "Provident fund needs a basis component and both rates."
  }
  rules.providentFund = {
    enabled: values.fundOn === true,
    basis: value("basis").toUpperCase() || "BASIC",
    employeeRate: rateOf(number("employeePercent") ?? 0),
    employerRate: rateOf(number("employerPercent") ?? 0),
    minServiceMonths: number("minServiceMonths") ?? 0,
  }
  return {
    code: value("code").toUpperCase(),
    name: value("name"),
    jurisdiction: value("jurisdiction").toUpperCase(),
    effectiveFrom: value("effectiveFrom"),
    effectiveTo: value("effectiveTo") || null,
    rules,
    sourceUrl: value("sourceUrl"),
    sourcePublishedAt: value("sourcePublishedAt") || null,
  }
}
