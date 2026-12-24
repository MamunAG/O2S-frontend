"use client"

import { useState, type ReactNode } from "react"
import { Calculator, Loader2, Plus, Trash2, Users } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"

import type { PayrollRunRecord, PayrollScopeEmployee, PayrollScopeOptions } from "../../operations/operations.types"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { COMPANY_LIST_PAGE, EMPLOYEE_LIST_PAGE, PAY_GROUP_LIST_PAGE } from "../../shared/hr-options"
import type { HrOption } from "../../shared/hr.types"
import {
  AMOUNT_RUN_TYPES,
  FREQUENCIES,
  NO_RULE_PACK,
  RUN_TYPES,
  day,
  label,
  scopeLabel,
  selectedEmployees,
  type AmountRow,
  type FormulaInputRow,
  type PayrollFormValues,
} from "../payroll.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const GRID = "hr-payroll-formula-inputs"
const COLUMNS: AppGridColumn[] = [
  { id: "name", width: 220 },
  { id: "value", width: 140 },
  { id: "actions", width: 40, resizable: false },
]
const AMOUNT_GRID = "hr-payroll-employee-amounts"
const AMOUNT_COLUMNS: AppGridColumn[] = [
  { id: "employee", width: 240 },
  { id: "amount", width: 130 },
  { id: "note", width: 260 },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-1 py-1 align-top text-xs dark:border-white/10"
const ANY = "__any__"

function Field({ label: text, link, wide, children }: { label: string; link?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "min-w-0 space-y-0.5 sm:col-span-2" : "min-w-0 space-y-0.5"}>
      <div className="flex items-center gap-1">
        <p className={HR_FIELD_LABEL_CLASS}>{text}</p>
        {link}
      </div>
      {children}
    </div>
  )
}

/** BONUS / ARREARS / ADJUSTMENT: what each employee of the selection gets; a row left empty is not in the run. */
function EmployeeAmounts({
  employees,
  amounts,
  adjustment,
  disabled,
  onChange,
}: {
  employees: PayrollScopeEmployee[]
  amounts: Record<string, AmountRow>
  adjustment: boolean
  disabled: boolean
  onChange: (amounts: Record<string, AmountRow>) => void
}) {
  const [fill, setFill] = useState("")
  const filled = employees.filter((employee) => Number(amounts[employee.id]?.amount))
  const total = filled.reduce((sum, employee) => sum + Number(amounts[employee.id].amount), 0)
  const setRow = (id: string, patch: Partial<AmountRow>) => onChange({ ...amounts, [id]: { ...(amounts[id] ?? { amount: "", note: "" }), ...patch } })
  return (
    <div className="min-w-0 space-y-1 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={HR_FIELD_LABEL_CLASS}>Amount per employee *</p>
        <div className="flex items-center gap-1">
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            aria-label="Amount for the empty rows"
            placeholder="Amount"
            className="h-6 w-28 text-right text-xs"
            value={fill}
            disabled={disabled || !employees.length}
            onChange={(event) => setFill(event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={APP_FORM_SECTION_BUTTON_CLASS}
            disabled={disabled || !employees.length || !Number(fill)}
            onClick={() =>
              onChange({
                ...amounts,
                ...Object.fromEntries(
                  employees.filter((employee) => !amounts[employee.id]?.amount).map((employee) => [employee.id, { amount: fill, note: amounts[employee.id]?.note ?? "" }]),
                ),
              })
            }
          >
            Fill empty rows
          </Button>
        </div>
      </div>
      {employees.length ? (
        <div className="max-h-72 max-w-full overflow-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
          <AppGridTable gridId={AMOUNT_GRID} columns={AMOUNT_COLUMNS} className="w-full">
            <thead>
              <tr>
                <AppGridTh column="employee" className={TH}>Employee</AppGridTh>
                <AppGridTh column="amount" className={`${TH} text-right`}>Amount</AppGridTh>
                <AppGridTh column="note" className={TH}>Note</AppGridTh>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee, index) => (
                <tr key={employee.id}>
                  <td className={`${TD} px-2`}>
                    <p className="font-medium">{employee.employeeName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {employee.employeeCode}
                      {employee.separationDate ? ` · left ${day(employee.separationDate)}` : ""}
                    </p>
                  </td>
                  <td className={TD}>
                    <Input type="number" inputMode="decimal" step="0.01" min={adjustment ? undefined : 0} aria-label={`Amount of ${employee.employeeCode}`} value={amounts[employee.id]?.amount ?? ""} disabled={disabled} className="h-7 text-right text-xs" onChange={(event) => setRow(employee.id, { amount: event.target.value })} {...appGridCell(AMOUNT_GRID, index, 0)} />
                  </td>
                  <td className={TD}>
                    <Input value={amounts[employee.id]?.note ?? ""} maxLength={500} aria-label={`Note of ${employee.employeeCode}`} disabled={disabled} className="h-7 text-xs" onChange={(event) => setRow(employee.id, { note: event.target.value })} {...appGridCell(AMOUNT_GRID, index, 1)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </AppGridTable>
        </div>
      ) : null}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {employees.length
          ? `${filled.length} জন পাবেন, মোট ${total.toLocaleString("en-US", { maximumFractionDigits: 2 })}। এই রানে শুধু এই অঙ্কই দেওয়া হয়, মূল বেতন নয়; খালি সারি বাদ থাকে।${adjustment ? " টাকা কেটে নিতে ঋণাত্মক অঙ্ক দিন।" : ""}`
          : "উপরে কোম্পানি, পে গ্রুপ আর কর্মী বাছলে এখানে তালিকা আসবে।"}
      </p>
    </div>
  )
}

let nextRow = 0
const newInputRow = (): FormulaInputRow => ({ key: `input-${(nextRow += 1)}`, name: "INPUT_", value: "" })

export function PayrollEntryForm({
  open,
  values,
  created,
  companyLocked,
  rulePacks,
  scopeOptions,
  scopeLoading,
  submitting,
  error,
  loadCompanies,
  loadPayGroups,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  values: PayrollFormValues
  /** The run just created (R32: the dialog shows it instead of closing). */
  created: PayrollRunRecord | null
  /** The top bar has a company: a run is made in it (the API refuses another). */
  companyLocked: boolean
  rulePacks: HrOption[]
  scopeOptions: PayrollScopeOptions | null
  scopeLoading: boolean
  submitting: boolean
  error: string
  loadCompanies: Loader
  loadPayGroups: Loader
  onOpenChange: (open: boolean) => void
  onChange: <K extends keyof PayrollFormValues>(name: K, value: PayrollFormValues[K]) => void
  onSubmit: () => void
}) {
  const readOnly = Boolean(created)
  const disabled = readOnly || submitting
  const employees = scopeOptions?.employees ?? []
  const employeeOptions = employees.map((employee) => ({ value: employee.id, label: `${employee.employeeCode} · ${employee.employeeName}` }))
  const scopeReady = Boolean(values.company && values.payGroup)
  const bulk = values.processingMode === "BULK"
  const filtered = bulk && !values.includeAllEligible
  const matches = selectedEmployees(values, employees)
  const amountRun = AMOUNT_RUN_TYPES.includes(values.runType)
  const settlement = values.runType === "FINAL_SETTLEMENT"
  const setRow = (key: string, patch: Partial<FormulaInputRow>) =>
    onChange("formulaInputs", values.formulaInputs.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  const scopeDisabled = disabled || !scopeReady || scopeLoading

  return (
    <HrFormDialog
      open={open}
      title={created ? "Payroll run created" : "New payroll run"}
      description={
        created
          ? "রানটি খসড়া হিসেবে তৈরি হয়েছে; তালিকা থেকে Calculate দিলে বেতন হিসাব হবে।"
          : "একজন কর্মী বা পুরো দল বাছুন, তারপর ধরন আর সময়কাল দিন। একই সময়ের বেতন কেউ দুইবার পাবেন না।"
      }
      values={{}}
      submitting={submitting}
      error={error}
      readOnly={readOnly}
      submitLabel="Save"
      contentClassName="sm:max-w-4xl"
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      {created ? (
        <div className="grid gap-3 rounded-xl border bg-slate-50/70 p-3 text-xs sm:col-span-2 sm:grid-cols-3 dark:bg-white/[0.03]">
          <div>
            <p className="text-[11px] text-slate-500">Scope</p>
            <p className="font-medium">
              {created.companyName} · {created.payGroupName}
            </p>
            <p className="text-slate-500">{scopeLabel(created)}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Period</p>
            <p className="font-medium">
              {day(created.periodStart)} – {day(created.periodEnd)}
            </p>
            <p className="text-slate-500">Pay {day(created.paymentDate)}</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Status</p>
            <Badge variant="outline" className="rounded-full text-[11px]">
              {label(created.status)}
            </Badge>
            <p className="mt-0.5 text-slate-500">
              {label(created.runType)} · seq {created.sequence} · {created.currency}
            </p>
          </div>
        </div>
      ) : null}

      <Field label="Processing mode *" wide>
        <AppSelect
          value={values.processingMode}
          onValueChange={(value) => onChange("processingMode", value as PayrollFormValues["processingMode"])}
          options={[
            { value: "BULK", label: "Bulk (many employees)" },
            { value: "INDIVIDUAL", label: "One employee" },
          ]}
          disabled={disabled}
          triggerClassName="h-7 w-full"
        />
      </Field>
      <Field label="Company *" link={<AppListPageLink href={COMPANY_LIST_PAGE.href} label={COMPANY_LIST_PAGE.label} />}>
        <AppCombobox
          value={values.company}
          onValueChange={(company) => onChange("company", company)}
          loadItems={loadCompanies}
          placeholder="Select company"
          disabled={disabled || companyLocked}
          inputClassName="h-7 text-xs"
        />
      </Field>
      <Field label="Pay group *" link={<AppListPageLink href={PAY_GROUP_LIST_PAGE.href} label={PAY_GROUP_LIST_PAGE.label} />}>
        <AppCombobox
          value={values.payGroup}
          onValueChange={(payGroup) => onChange("payGroup", payGroup)}
          loadItems={loadPayGroups}
          placeholder="Select pay group"
          disabled={disabled}
          inputClassName="h-7 text-xs"
        />
      </Field>

      {bulk ? (
        <>
          <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl border bg-slate-50/70 px-3 py-2 sm:col-span-2 dark:bg-white/[0.03]">
            <div className="min-w-0">
              <p className="text-sm font-medium">Every eligible employee</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">এই কোম্পানি আর পে গ্রুপের সবাই; বন্ধ করলে নিচের বিভাগ, সেকশন বা পদবি দিয়ে বাছুন।</p>
            </div>
            <Switch checked={values.includeAllEligible} disabled={disabled} onCheckedChange={(checked) => onChange("includeAllEligible", checked)} />
          </div>
          <Field label="Department">
            <AppSelect
              value={values.departmentId || ANY}
              onValueChange={(value) => onChange("departmentId", value === ANY ? "" : value)}
              options={[{ value: ANY, label: "Any department" }, ...(scopeOptions?.departments ?? []).map((item) => ({ value: item.id, label: item.name }))]}
              disabled={scopeDisabled || !filtered}
              triggerClassName="h-7 w-full"
            />
          </Field>
          <Field label="Section">
            <AppSelect
              value={values.sectionName || ANY}
              onValueChange={(value) => onChange("sectionName", value === ANY ? "" : value)}
              options={[{ value: ANY, label: "Any section" }, ...(scopeOptions?.sections ?? []).map((item) => ({ value: item, label: item }))]}
              disabled={scopeDisabled || !filtered}
              triggerClassName="h-7 w-full"
            />
          </Field>
          <Field label="Designation" wide>
            <AppSelect
              value={values.designationId || ANY}
              onValueChange={(value) => onChange("designationId", value === ANY ? "" : value)}
              options={[{ value: ANY, label: "Any designation" }, ...(scopeOptions?.designations ?? []).map((item) => ({ value: item.id, label: item.name }))]}
              disabled={scopeDisabled || !filtered}
              triggerClassName="h-7 w-full"
            />
          </Field>
        </>
      ) : (
          <Field label="Employee *" wide link={<AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />}>
            <AppCombobox
              items={employeeOptions}
              value={employeeOptions.find((item) => item.value === values.employeeId) ?? null}
              onValueChange={(employee) => onChange("employeeId", employee?.value ?? "")}
              placeholder={scopeLoading ? "Loading employees…" : scopeReady ? "Select employee" : "Select a company and pay group first"}
              emptyMessage="No employee of this company and pay group found."
              disabled={scopeDisabled}
              inputClassName="h-7 text-xs"
            />
          </Field>
      )}

      <Field label="Frequency *">
        <AppSelect value={values.frequency} onValueChange={(value) => onChange("frequency", value)} options={FREQUENCIES.map((value) => ({ value, label: label(value).toLowerCase() }))} disabled={disabled} triggerClassName="h-7 w-full" />
      </Field>
      <Field label="Run type *">
        <AppSelect value={values.runType} onValueChange={(value) => onChange("runType", value)} options={RUN_TYPES.map((value) => ({ value, label: label(value) }))} disabled={disabled} triggerClassName="h-7 w-full" />
      </Field>
      <Field label="Period start *">
        <AppDatePicker value={values.periodStart} max={values.periodEnd || undefined} disabled={disabled} onValueChange={(value) => onChange("periodStart", value)} className="h-7 w-full" />
      </Field>
      <Field label="Period end *">
        <AppDatePicker value={values.periodEnd} min={values.periodStart || undefined} disabled={disabled} onValueChange={(value) => onChange("periodEnd", value)} className="h-7 w-full" />
      </Field>
      <Field label="Payment date *">
        <AppDatePicker value={values.paymentDate} disabled={disabled} onValueChange={(value) => onChange("paymentDate", value)} className="h-7 w-full" />
      </Field>
      <Field label="Sequence">
        <Input type="number" inputMode="numeric" min={1} step={1} className="h-7 text-xs" placeholder="Next free number" value={values.sequence} disabled={disabled} onChange={(event) => onChange("sequence", event.target.value)} />
      </Field>
      <Field label="Statutory rule pack" link={<AppListPageLink href="/hr-payroll/statutory-rules" label="statutory rule" />}>
        <AppSelect
          value={values.rulePackId}
          onValueChange={(value) => onChange("rulePackId", value)}
          options={[{ value: NO_RULE_PACK, label: "The organization's default" }, ...rulePacks]}
          disabled={disabled || amountRun}
          triggerClassName="h-7 w-full"
        />
      </Field>
      <Field label="Currency *">
        <Input className="h-7 text-xs uppercase" maxLength={3} value={values.currency} placeholder="BDT" disabled={disabled} onChange={(event) => onChange("currency", event.target.value)} />
      </Field>

      {settlement && !readOnly ? (
        <p className="text-[11px] text-slate-500 sm:col-span-2 dark:text-slate-400">
          যাদের Separation date এই সময়কালের মধ্যে, শুধু তাদের শেষ মাসের বেতন হবে (যত দিন ছিলেন)। গ্র্যাচুইটি, ছুটির টাকা বা অন্য পাওনা ADJUSTMENT রানে দিন।
        </p>
      ) : null}
      {amountRun ? (
        created ? (
          <p className="text-xs text-slate-500 sm:col-span-2 dark:text-slate-400">
            {created.employeeAmounts?.length ?? 0} employee(s), total {(created.employeeAmounts ?? []).reduce((sum, row) => sum + row.amount, 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} {created.currency}
          </p>
        ) : (
          <EmployeeAmounts employees={matches} amounts={values.amounts} adjustment={values.runType === "ADJUSTMENT"} disabled={disabled || scopeLoading} onChange={(amounts) => onChange("amounts", amounts)} />
        )
      ) : (
      <div className="min-w-0 space-y-1 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={HR_FIELD_LABEL_CLASS}>Formula inputs</p>
          {readOnly ? null : (
            <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={disabled} onClick={() => onChange("formulaInputs", [...values.formulaInputs, newInputRow()])}>
              <Plus className="size-3" />
              Add row
            </Button>
          )}
        </div>
        {values.formulaInputs.length ? (
          <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
            <AppGridTable gridId={GRID} columns={COLUMNS} className="w-full">
              <thead>
                <tr>
                  <AppGridTh column="name" className={TH}>Variable</AppGridTh>
                  <AppGridTh column="value" className={`${TH} text-right`}>Value</AppGridTh>
                  <AppGridTh column="actions" className={TH}>
                    <span className="sr-only">Actions</span>
                  </AppGridTh>
                </tr>
              </thead>
              <tbody>
                {values.formulaInputs.map((row, index) => (
                  <tr key={row.key}>
                    <td className={TD}>
                      <Input value={row.name} placeholder="INPUT_BONUS" disabled={disabled} className="h-7 font-mono text-xs uppercase" onChange={(event) => setRow(row.key, { name: event.target.value })} {...appGridCell(GRID, index, 0)} />
                    </td>
                    <td className={TD}>
                      <Input type="number" inputMode="decimal" step="0.01" value={row.value} disabled={disabled} className="h-7 text-right text-xs" onChange={(event) => setRow(row.key, { value: event.target.value })} {...appGridCell(GRID, index, 1)} />
                    </td>
                    <td className={`${TD} sticky right-0 z-10 border-l bg-white px-0.5 dark:bg-slate-950`}>
                      {readOnly ? null : (
                        <Button type="button" variant="ghost" size="icon" className="size-7 rounded-lg text-slate-500 hover:text-destructive" disabled={disabled} aria-label="Remove input" onClick={() => onChange("formulaInputs", values.formulaInputs.filter((item) => item.key !== row.key))}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppGridTable>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            সব কর্মীর জন্য একই সংখ্যা (যেমন INPUT_BONUS = 1500) দিতে সারি যোগ করুন; নতুন নাম INPUT_ দিয়ে শুরু। কর্মীর নিজস্ব বেতন ওভাররাইড আগে খাটে।
          </p>
        )}
      </div>

      )}

      {readOnly ? null : (
        <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
          <div className="rounded-xl border bg-slate-50/70 p-3 dark:bg-white/[0.03]">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {scopeLoading ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4 text-primary" />}
              Who is paid
            </div>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{scopeReady ? matches.length : "-"}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {!scopeReady
                ? "Select a company and pay group to see the employees."
                : `${employees.length} eligible employee(s) in this company and pay group${values.periodStart && values.periodEnd ? " for this period" : "; pick the period for the exact list"}.${amountRun ? " Only those with an amount are paid." : ""}`}
            </p>
          </div>
          <div className="rounded-xl border bg-slate-50/70 p-3 dark:bg-white/[0.03]">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Calculator className="size-4 text-primary" />
              Formula variables
            </div>
            <div className="mt-2 flex max-h-16 flex-wrap gap-1 overflow-hidden">
              {(scopeOptions?.formulaVariables ?? ["BASE", "PAYABLE_DAYS", "UNPAID_LEAVE_DAYS", "OVERTIME_HOURS", "LOAN_DEDUCTION"]).slice(0, 12).map((variable) => (
                <Badge key={variable} variant="outline" className="rounded-md font-mono text-[10px]">
                  {variable}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      )}
    </HrFormDialog>
  )
}
