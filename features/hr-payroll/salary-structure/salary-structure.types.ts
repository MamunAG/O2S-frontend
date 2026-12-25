import type { AppComboboxOption } from "@/components/app-combobox"

// Salary Structure (HR step 4): versioned salary structures whose components are formulas, and effective-dated salary
// assignments. A structure can be edited until a submitted, approved or locked payroll was made with it;
// after that a change is a new version (same code), activated once checked.

export type StructureComponent = {
  id?: string
  code: string
  name: string
  nameBn?: string | null
  type: string
  formula: string
  sortOrder?: number
  isTaxable?: boolean
}

export type StructureRow = {
  id: string
  /** null = all companies. */
  companyId?: string | null
  companyName?: string | null
  code: string
  name: string
  version: number
  effectiveFrom: string
  effectiveTo?: string | null
  isActive: boolean
  lockedDate?: string | null
  /** GET by id only: the end of the last payroll (under review, approved or locked) made with it; set = not editable. */
  paidUntil?: string | null
  components?: StructureComponent[] | null
  createdByName?: string | null
  createdDate?: string | null
  updatedByName?: string | null
  updatedDate?: string | null
  deletedDate?: string | null
}

export type AssignmentRow = {
  id: string
  employeeId: string
  employeeCode?: string | null
  employeeName?: string | null
  salaryStructureId: string
  structureCode?: string | null
  structureVersion: number
  effectiveFrom: string
  effectiveTo?: string | null
  baseAmount: number
  currency?: string | null
  componentOverrides?: Record<string, number> | null
  /** GET by id only: the end of the last payroll (under review, approved or locked) that paid this salary. */
  paidUntil?: string | null
  createdByName?: string | null
  createdDate?: string | null
  updatedByName?: string | null
  updatedDate?: string | null
}

export const COMPONENT_TYPES = [
  { value: "EARNING", label: "Earning" },
  { value: "DEDUCTION", label: "Deduction" },
  { value: "EMPLOYER_CONTRIBUTION", label: "Employer contribution" },
  { value: "INFORMATIONAL", label: "Informational" },
]

/** A component row in the form: code and names come from the picked salary component. `key` keeps React rows stable. */
export type ComponentFormRow = { key: string; code: string; name: string; nameBn: string; type: string; formula: string; isTaxable: boolean }

/** companyId "" = all companies. */
export type StructureFormValues = { companyId: string; code: string; name: string; effectiveFrom: string; effectiveTo: string; components: ComponentFormRow[] }

let nextKey = 0
export function newComponentRow(partial: Partial<ComponentFormRow> = {}): ComponentFormRow {
  nextKey += 1
  return { key: `c${nextKey}`, code: "", name: "", nameBn: "", type: "EARNING", formula: "", isTaxable: true, ...partial }
}

export function emptyStructureValues(companyId = ""): StructureFormValues {
  return {
    companyId,
    code: "",
    name: "",
    effectiveFrom: "",
    effectiveTo: "",
    components: [newComponentRow({ formula: "BASE" })],
  }
}

/** A saved structure in the form, to edit it. */
export function structureValuesOf(structure: StructureRow): StructureFormValues {
  return { ...newVersionValues(structure), effectiveFrom: day(structure.effectiveFrom), effectiveTo: day(structure.effectiveTo) }
}

/** A new version of a saved structure: the same code, its components, new dates. */
export function newVersionValues(structure: StructureRow): StructureFormValues {
  return {
    companyId: structure.companyId ?? "",
    code: structure.code,
    name: structure.name,
    effectiveFrom: "",
    effectiveTo: "",
    components: (structure.components ?? []).map((item) =>
      newComponentRow({
        code: item.code,
        name: item.name,
        nameBn: item.nameBn ?? "",
        type: item.type,
        formula: item.formula,
        isTaxable: item.isTaxable !== false,
      }),
    ),
  }
}

export function structurePayload(values: StructureFormValues): Record<string, unknown> | string {
  if (!values.code.trim() || !values.name.trim()) return "Enter the structure code and name."
  if (!values.effectiveFrom) return "Pick the effective from date."
  if (values.effectiveTo && values.effectiveTo < values.effectiveFrom) return "Effective to cannot be before effective from."
  const rows = values.components.filter((item) => item.code || item.formula.trim())
  if (!rows.length) return "Add at least one component."
  if (rows.some((item) => !item.code)) return "Pick a salary component in every row."
  const repeated = rows.find((item, index) => rows.findIndex((other) => other.code === item.code) !== index)
  if (repeated) return `${repeated.code} is picked twice.`
  const noFormula = rows.find((item) => !item.formula.trim())
  if (noFormula) return `Add the formula of ${noFormula.code}.`
  return {
    companyId: values.companyId || null,
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    effectiveFrom: values.effectiveFrom,
    effectiveTo: values.effectiveTo || null,
    components: rows.map((item, index) => ({
      // the API takes the names and the order from the component list
      code: item.code,
      type: item.type,
      formula: item.formula.trim(),
      sortOrder: index + 1,
      isTaxable: item.isTaxable,
    })),
  }
}

export type OverrideFormRow = { key: string; code: string; amount: string }

export type AssignmentFormValues = {
  employee: AppComboboxOption | null
  structure: AppComboboxOption | null
  effectiveFrom: string
  effectiveTo: string
  baseAmount: string
  currency: string
  overrides: OverrideFormRow[]
}

export function newOverrideRow(): OverrideFormRow {
  nextKey += 1
  return { key: `o${nextKey}`, code: "", amount: "" }
}

export function emptyAssignmentValues(): AssignmentFormValues {
  return { employee: null, structure: null, effectiveFrom: "", effectiveTo: "", baseAmount: "", currency: "", overrides: [] }
}

/** assign: a first salary. edit: correct one. revise: a raise — ends the current one the day before the new one starts. */
export type AssignmentMode = "assign" | "edit" | "revise"

/** `yyyy-MM-dd` some days later. */
export function addDays(value: string, days: number) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The first day a revision may start: after the last payroll that paid this salary, and after the salary's own start. */
export function firstRevisionDay(row: AssignmentRow) {
  const paid = day(row.paidUntil)
  const start = day(row.effectiveFrom)
  return addDays(paid && paid > start ? paid : start, 1)
}

export function assignmentValuesOf(row: AssignmentRow, mode: AssignmentMode): AssignmentFormValues {
  return {
    employee: { value: row.employeeId, label: [row.employeeCode, row.employeeName].filter(Boolean).join(" · ") || row.employeeId },
    structure: { value: row.salaryStructureId, label: `${row.structureCode ?? ""} · v${row.structureVersion}` },
    effectiveFrom: mode === "revise" ? (row.paidUntil ? firstRevisionDay(row) : "") : day(row.effectiveFrom),
    effectiveTo: mode === "revise" ? "" : day(row.effectiveTo),
    baseAmount: String(row.baseAmount),
    currency: row.currency ?? "BDT",
    overrides: Object.entries(row.componentOverrides ?? {}).map(([code, amount]) => ({ ...newOverrideRow(), code, amount: String(amount) })),
  }
}

export function assignmentPayload(values: AssignmentFormValues): Record<string, unknown> | string {
  if (!values.employee) return "Pick the employee."
  if (!values.structure) return "Pick an active salary structure."
  if (!values.effectiveFrom) return "Pick the effective from date."
  if (values.effectiveTo && values.effectiveTo < values.effectiveFrom) return "Effective to cannot be before effective from."
  const base = Number(values.baseAmount)
  if (!values.baseAmount || !Number.isFinite(base) || base < 0) return "Enter the base amount."
  const componentOverrides: Record<string, number> = {}
  for (const row of values.overrides) {
    if (!row.code.trim() && !row.amount) continue
    const amount = Number(row.amount)
    if (!row.code.trim() || !row.amount || !Number.isFinite(amount)) return "Every override needs a component code and an amount."
    componentOverrides[row.code.trim().toUpperCase()] = amount
  }
  return {
    employeeId: values.employee.value,
    salaryStructureId: values.structure.value,
    effectiveFrom: values.effectiveFrom,
    effectiveTo: values.effectiveTo || null,
    baseAmount: base,
    // empty: the API takes the HR settings' currency
    currency: values.currency.trim().toUpperCase() || null,
    componentOverrides,
  }
}

export function day(value?: string | null) {
  return value ? value.slice(0, 10) : ""
}

export function period(from?: string | null, to?: string | null) {
  return `${day(from) || "-"} – ${day(to) || "Open ended"}`
}

export function money(value?: number | string | null) {
  const amount = Number(value ?? 0)
  return Number.isFinite(amount) ? amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(value)
}

export function structureLabel(item: StructureRow) {
  return `${item.code} · ${item.name} v${item.version}`
}
