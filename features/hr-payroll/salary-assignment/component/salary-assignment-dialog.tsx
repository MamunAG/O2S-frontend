"use client"

import { Plus, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { EMPLOYEE_LIST_PAGE } from "../../shared/hr-options"
import {
  money,
  newOverrideRow,
  period,
  structureLabel,
  type AssignmentFormValues,
  type AssignmentRow,
  type OverrideFormRow,
  type StructureRow,
} from "../../compensation/compensation.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const GRID = "hr-salary-overrides"
const COLUMNS: AppGridColumn[] = [
  { id: "code", width: 180 },
  { id: "amount", width: 140 },
  { id: "actions", width: 40, resizable: false },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-1 py-1 align-top text-xs dark:border-white/10"

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "min-w-0 space-y-0.5 sm:col-span-2" : "min-w-0 space-y-0.5"}>
      <p className={HR_FIELD_LABEL_CLASS}>{label}</p>
      {children}
    </div>
  )
}

/** Assign a salary, then (R32, `saved` given) the saved assignment: an assignment is never edited. */
export function SalaryAssignmentDialog({
  open,
  values,
  saved,
  structures,
  submitting,
  error,
  loadEmployees,
  onOpenChange,
  onValuesChange,
  onSubmit,
}: {
  open: boolean
  values: AssignmentFormValues
  saved: AssignmentRow | null
  structures: StructureRow[]
  submitting: boolean
  error: string
  loadEmployees: Loader
  onOpenChange: (open: boolean) => void
  onValuesChange: (values: AssignmentFormValues) => void
  onSubmit: () => void
}) {
  if (saved) {
    const overrides = Object.entries(saved.componentOverrides ?? {})
    return (
      <HrFormDialog
        open={open}
        title="Salary assigned"
        description="অ্যাসাইনমেন্ট সেভ হয়েছে। বদলাতে নতুন তারিখ থেকে আরেকটি অ্যাসাইনমেন্ট দিন; আগেরটির শেষ তারিখ মিলিয়ে নিন।"
        values={{}}
        readOnly
        error={error}
        onOpenChange={onOpenChange}
        onChange={() => undefined}
        onSubmit={() => undefined}
      >
        <Field label="Employee" wide>
          <p className="text-sm">{[saved.employeeCode, saved.employeeName].filter(Boolean).join(" · ") || saved.employeeId}</p>
        </Field>
        <Field label="Structure">
          <p className="font-mono text-sm">{saved.structureCode} · v{saved.structureVersion}</p>
        </Field>
        <Field label="Effective period">
          <p className="text-sm">{period(saved.effectiveFrom, saved.effectiveTo)}</p>
        </Field>
        <Field label="Base amount">
          <p className="text-sm tabular-nums">{saved.currency} {money(saved.baseAmount)}</p>
        </Field>
        <Field label="Overrides">
          <p className="text-sm break-words">{overrides.length ? overrides.map(([code, amount]) => `${code} ${money(amount)}`).join(", ") : "-"}</p>
        </Field>
      </HrFormDialog>
    )
  }

  const set = <K extends keyof AssignmentFormValues>(name: K, value: AssignmentFormValues[K]) => onValuesChange({ ...values, [name]: value })
  const setRow = (key: string, patch: Partial<OverrideFormRow>) =>
    set("overrides", values.overrides.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  const options = structures.filter((item) => item.isActive).map((item) => ({ value: item.id, label: structureLabel(item) }))
  return (
    <HrFormDialog
      open={open}
      title="Assign salary"
      description="কর্মীকে একটি সক্রিয় বেতন কাঠামো আর মূল বেতন দিন। একই কর্মীর তারিখ একটার সাথে আরেকটা মিলতে পারবে না।"
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel="Save salary"
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Employee *</label>
          <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />
        </div>
        <AppCombobox value={values.employee} onValueChange={(employee) => set("employee", employee)} loadItems={loadEmployees} placeholder="Pick employee" disabled={submitting} inputClassName="h-7" />
      </div>
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Salary structure *</label>
          <AppListPageLink href="/hr-payroll/compensation" label="salary structure" />
        </div>
        <AppSelect
          value={values.salaryStructureId}
          onValueChange={(salaryStructureId) => set("salaryStructureId", salaryStructureId)}
          options={options}
          placeholder={options.length ? "Pick an active structure" : "No active structure yet"}
          disabled={submitting}
          triggerClassName="h-7 w-full"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective from *</label>
        <AppDatePicker value={values.effectiveFrom} onValueChange={(value) => set("effectiveFrom", value)} required disabled={submitting} className="h-7 w-full" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective to</label>
        <AppDatePicker value={values.effectiveTo} onValueChange={(value) => set("effectiveTo", value)} min={values.effectiveFrom || undefined} disabled={submitting} className="h-7 w-full" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="assignment-base" className={HR_FIELD_LABEL_CLASS}>Base amount *</label>
        <Input id="assignment-base" type="number" inputMode="decimal" min={0} step="0.01" value={values.baseAmount} disabled={submitting} onChange={(event) => set("baseAmount", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="assignment-currency" className={HR_FIELD_LABEL_CLASS}>Currency *</label>
        <Input id="assignment-currency" value={values.currency} placeholder="BDT" maxLength={3} disabled={submitting} onChange={(event) => set("currency", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-1 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={HR_FIELD_LABEL_CLASS}>Component overrides</p>
          <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={submitting} onClick={() => set("overrides", [...values.overrides, newOverrideRow()])}>
            <Plus className="size-3" />
            Add row
          </Button>
        </div>
        {values.overrides.length ? (
          <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
            <AppGridTable gridId={GRID} columns={COLUMNS} className="w-full">
              <thead>
                <tr>
                  <AppGridTh column="code" className={TH}>Component code</AppGridTh>
                  <AppGridTh column="amount" className={`${TH} text-right`}>Amount</AppGridTh>
                  <AppGridTh column="actions" className={TH}><span className="sr-only">Actions</span></AppGridTh>
                </tr>
              </thead>
              <tbody>
                {values.overrides.map((row, index) => (
                  <tr key={row.key}>
                    <td className={TD}>
                      <Input value={row.code} placeholder="HOUSE_RENT" disabled={submitting} className="h-7 font-mono text-xs" onChange={(event) => setRow(row.key, { code: event.target.value })} {...appGridCell(GRID, index, 0)} />
                    </td>
                    <td className={TD}>
                      <Input type="number" inputMode="decimal" step="0.01" value={row.amount} disabled={submitting} className="h-7 text-right text-xs" onChange={(event) => setRow(row.key, { amount: event.target.value })} {...appGridCell(GRID, index, 1)} />
                    </td>
                    <td className={`${TD} sticky right-0 z-10 border-l bg-white px-0.5 dark:bg-slate-950`}>
                      <Button type="button" variant="ghost" size="icon" className="size-7 rounded-lg text-slate-500 hover:text-destructive" disabled={submitting} aria-label="Remove override" onClick={() => set("overrides", values.overrides.filter((item) => item.key !== row.key))}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppGridTable>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">কোনো উপাদানের ফর্মুলার বদলে নির্দিষ্ট অঙ্ক দিতে চাইলে সারি যোগ করুন।</p>
        )}
      </div>
    </HrFormDialog>
  )
}
