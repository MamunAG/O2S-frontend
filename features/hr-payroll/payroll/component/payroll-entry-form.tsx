"use client"

import type { ReactNode } from "react"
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

import type { PayrollRunRecord, PayrollScopeOptions } from "../../operations/operations.types"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { FACTORY_LIST_PAGE } from "../../shared/hr-options"
import type { HrOption } from "../../shared/hr.types"
import {
  FREQUENCIES,
  NO_RULE_PACK,
  RUN_TYPES,
  day,
  label,
  scopeLabel,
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

let nextRow = 0
const newInputRow = (): FormulaInputRow => ({ key: `input-${(nextRow += 1)}`, name: "INPUT_", value: "" })

export function PayrollEntryForm({
  open,
  values,
  created,
  factoryLocked,
  payGroups,
  rulePacks,
  scopeOptions,
  scopeLoading,
  submitting,
  error,
  loadFactories,
  onOpenChange,
  onChange,
  onSubmit,
}: {
  open: boolean
  values: PayrollFormValues
  /** The run just created (R32: the dialog shows it instead of closing). */
  created: PayrollRunRecord | null
  /** The top bar has a factory: a run is made in it (the API refuses another). */
  factoryLocked: boolean
  payGroups: HrOption[]
  rulePacks: HrOption[]
  scopeOptions: PayrollScopeOptions | null
  scopeLoading: boolean
  submitting: boolean
  error: string
  loadFactories: Loader
  onOpenChange: (open: boolean) => void
  onChange: <K extends keyof PayrollFormValues>(name: K, value: PayrollFormValues[K]) => void
  onSubmit: () => void
}) {
  const readOnly = Boolean(created)
  const disabled = readOnly || submitting
  const employees = scopeOptions?.employees ?? []
  const scopeReady = Boolean(values.factory && values.payGroupId)
  const bulk = values.processingMode === "BULK"
  const filtered = bulk && !values.includeAllEligible
  const matches = employees.filter((employee) => {
    if (!bulk) return employee.id === values.employeeId
    if (values.includeAllEligible) return true
    if (!values.departmentId && !values.designationId && !values.sectionName) return false
    return (
      (!values.departmentId || employee.departmentId === values.departmentId) &&
      (!values.designationId || employee.designationId === values.designationId) &&
      (!values.sectionName || employee.sectionName === values.sectionName)
    )
  })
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
          : "একজন কর্মী বা পুরো দল বাছুন, তারপর সময়কাল আর ফর্মুলার ইনপুট দিন।"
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
              {created.factoryName} · {created.payGroupName}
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
      <Field label="Factory *" link={<AppListPageLink href={FACTORY_LIST_PAGE.href} label={FACTORY_LIST_PAGE.label} />}>
        <AppCombobox
          value={values.factory}
          onValueChange={(factory) => onChange("factory", factory)}
          loadItems={loadFactories}
          placeholder="Select factory"
          disabled={disabled || factoryLocked}
          inputClassName="h-7 text-xs"
        />
      </Field>
      <Field label="Pay group *" link={<AppListPageLink href="/hr-payroll/core/pay-group" label="pay group" />}>
        <AppSelect
          value={values.payGroupId}
          onValueChange={(value) => onChange("payGroupId", value)}
          options={payGroups}
          placeholder="Select pay group"
          disabled={disabled}
          triggerClassName="h-7 w-full"
        />
      </Field>

      {bulk ? (
        <>
          <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl border bg-slate-50/70 px-3 py-2 sm:col-span-2 dark:bg-white/[0.03]">
            <div className="min-w-0">
              <p className="text-sm font-medium">Every eligible employee</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">এই ফ্যাক্টরি আর পে গ্রুপের সবাই; বন্ধ করলে নিচের বিভাগ, সেকশন বা পদবি দিয়ে বাছুন।</p>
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
        <Field label="Employee *" wide>
          <AppSelect
            value={values.employeeId}
            onValueChange={(value) => onChange("employeeId", value)}
            options={employees.map((employee) => ({ value: employee.id, label: `${employee.employeeCode} · ${employee.employeeName}` }))}
            placeholder={scopeLoading ? "Loading employees…" : scopeReady ? "Select employee" : "Select a factory and pay group first"}
            disabled={scopeDisabled}
            triggerClassName="h-7 w-full"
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
      <Field label="Sequence *">
        <Input type="number" inputMode="numeric" min={1} step={1} className="h-7 text-xs" value={values.sequence} disabled={disabled} onChange={(event) => onChange("sequence", event.target.value)} />
      </Field>
      <Field label="Statutory rule pack" link={<AppListPageLink href="/hr-payroll/statutory-rules" label="statutory rule" />}>
        <AppSelect
          value={values.rulePackId}
          onValueChange={(value) => onChange("rulePackId", value)}
          options={[{ value: NO_RULE_PACK, label: "The organization's default" }, ...rulePacks]}
          disabled={disabled}
          triggerClassName="h-7 w-full"
        />
      </Field>
      <Field label="Currency *">
        <Input className="h-7 text-xs uppercase" maxLength={3} value={values.currency} placeholder="BDT" disabled={disabled} onChange={(event) => onChange("currency", event.target.value)} />
      </Field>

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

      {readOnly ? null : (
        <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
          <div className="rounded-xl border bg-slate-50/70 p-3 dark:bg-white/[0.03]">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {scopeLoading ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4 text-primary" />}
              Who is paid
            </div>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{scopeReady ? matches.length : "-"}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {scopeReady ? `${employees.length} eligible employee(s) in this factory and pay group.` : "Select a factory and pay group to see the employees."}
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
