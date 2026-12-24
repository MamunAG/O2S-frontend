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
  day,
  firstRevisionDay,
  money,
  newOverrideRow,
  period,
  structureLabel,
  type AssignmentFormValues,
  type AssignmentMode,
  type AssignmentRow,
  type OverrideFormRow,
  type StructureRow,
} from "../../salary-structure/salary-structure.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const GRID = "hr-salary-overrides"
const COLUMNS: AppGridColumn[] = [
  { id: "code", width: 180 },
  { id: "amount", width: 140 },
  { id: "actions", width: 40, resizable: false },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-1 py-1 align-top text-xs dark:border-white/10"

const TITLES: Record<AssignmentMode, { form: string; submit: string; description: string }> = {
  assign: {
    form: "Assign salary",
    submit: "Save salary",
    description: "কর্মীকে একটি সক্রিয় বেতন কাঠামো আর মূল বেতন দিন। একই কর্মীর তারিখ একটার সাথে আরেকটা মিলতে পারবে না।",
  },
  revise: {
    form: "Revise salary",
    submit: "Save salary",
    description: "নতুন বেতন যেদিন থেকে চালু, সেই তারিখ দিন। আগের বেতন তার আগের দিন নিজে থেকেই শেষ হবে।",
  },
  edit: {
    form: "Edit salary assignment",
    submit: "Save changes",
    description: "ভুল হলে ঠিক করুন, বা শেষ তারিখ দিন। বেতন বাড়াতে Edit নয়, Revise salary ব্যবহার করুন।",
  },
}

/** Assign, revise or edit a salary; after Save it stays open as the saved assignment's edit form (R32). */
export function SalaryAssignmentDialog({
  open,
  mode,
  current,
  values,
  structures,
  submitting,
  error,
  loadEmployees,
  onOpenChange,
  onValuesChange,
  onSubmit,
}: {
  open: boolean
  mode: AssignmentMode
  /** The assignment being edited or revised, with `paidUntil`. */
  current: AssignmentRow | null
  values: AssignmentFormValues
  structures: StructureRow[]
  submitting: boolean
  error: string
  loadEmployees: Loader
  onOpenChange: (open: boolean) => void
  onValuesChange: (values: AssignmentFormValues) => void
  onSubmit: () => void
}) {
  const set = <K extends keyof AssignmentFormValues>(name: K, value: AssignmentFormValues[K]) => onValuesChange({ ...values, [name]: value })
  const setRow = (key: string, patch: Partial<OverrideFormRow>) =>
    set("overrides", values.overrides.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  const options = structures.filter((item) => item.isActive).map((item) => ({ value: item.id, label: structureLabel(item) }))
  // An edit keeps the structure it has, even one no longer active.
  if (mode === "edit" && current && !options.some((item) => item.value === current.salaryStructureId))
    options.unshift({ value: current.salaryStructureId, label: `${current.structureCode ?? ""} · v${current.structureVersion}` })
  // Already paid: only the end date changes.
  const paidUntil = mode === "edit" ? day(current?.paidUntil) : ""
  const locked = submitting || Boolean(paidUntil)
  const minFrom = mode === "revise" && current ? firstRevisionDay(current) : undefined
  return (
    <HrFormDialog
      open={open}
      title={TITLES[mode].form}
      description={TITLES[mode].description}
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel={TITLES[mode].submit}
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      {current ? (
        <div className="min-w-0 rounded-xl border bg-slate-50/70 px-3 py-2 text-xs sm:col-span-2 dark:bg-white/[0.03]">
          <p>
            <span className="text-slate-500 dark:text-slate-400">Current:</span> {current.structureCode} · v{current.structureVersion} ·{" "}
            <span className="font-medium tabular-nums">
              {current.currency} {money(current.baseAmount)}
            </span>{" "}
            · {period(current.effectiveFrom, current.effectiveTo)}
          </p>
          {current.paidUntil ? (
            <p className="mt-0.5 text-slate-500 dark:text-slate-400">
              {mode === "edit"
                ? `${day(current.paidUntil)} পর্যন্ত এই বেতনে পে-রোল হয়েছে, তাই শুধু শেষ তারিখ বদলানো যাবে।`
                : `${day(current.paidUntil)} পর্যন্ত পে-রোল হয়ে গেছে, তাই নতুন বেতন ${firstRevisionDay(current)} থেকে শুরু হতে পারে। আগের দিনের বাড়তি টাকা ARREARS রানে দিন।`}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Employee *</label>
          <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />
        </div>
        <AppCombobox value={values.employee} onValueChange={(employee) => set("employee", employee)} loadItems={loadEmployees} placeholder="Pick employee" disabled={submitting || mode !== "assign"} inputClassName="h-7" />
      </div>
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Salary structure *</label>
          <AppListPageLink href="/hr-payroll/salary-structure" label="salary structure" />
        </div>
        <AppSelect
          value={values.salaryStructureId}
          onValueChange={(salaryStructureId) => set("salaryStructureId", salaryStructureId)}
          options={options}
          placeholder={options.length ? "Pick an active structure" : "No active structure yet"}
          disabled={locked}
          triggerClassName="h-7 w-full"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective from *</label>
        <AppDatePicker value={values.effectiveFrom} onValueChange={(value) => set("effectiveFrom", value)} min={minFrom} required disabled={locked} className="h-7 w-full" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective to</label>
        <AppDatePicker value={values.effectiveTo} onValueChange={(value) => set("effectiveTo", value)} min={paidUntil || values.effectiveFrom || undefined} disabled={submitting} className="h-7 w-full" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="assignment-base" className={HR_FIELD_LABEL_CLASS}>Base amount *</label>
        <Input id="assignment-base" type="number" inputMode="decimal" min={0} step="0.01" value={values.baseAmount} disabled={locked} onChange={(event) => set("baseAmount", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="assignment-currency" className={HR_FIELD_LABEL_CLASS}>Currency</label>
        <Input id="assignment-currency" value={values.currency} placeholder="From HR settings" maxLength={3} disabled={locked} onChange={(event) => set("currency", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-1 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={HR_FIELD_LABEL_CLASS}>Component overrides</p>
          <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={locked} onClick={() => set("overrides", [...values.overrides, newOverrideRow()])}>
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
                      {paidUntil ? (
                        <p className="truncate px-1 py-1 font-mono">{row.code}</p>
                      ) : (
                        <Input value={row.code} placeholder="HOUSE_RENT" disabled={locked} className="h-7 font-mono text-xs" onChange={(event) => setRow(row.key, { code: event.target.value })} {...appGridCell(GRID, index, 0)} />
                      )}
                    </td>
                    <td className={TD}>
                      {paidUntil ? (
                        <p className="px-1 py-1 text-right tabular-nums">{money(Number(row.amount))}</p>
                      ) : (
                        <Input type="number" inputMode="decimal" step="0.01" value={row.amount} disabled={locked} className="h-7 text-right text-xs" onChange={(event) => setRow(row.key, { amount: event.target.value })} {...appGridCell(GRID, index, 1)} />
                      )}
                    </td>
                    <td className={`${TD} sticky right-0 z-10 border-l bg-white px-0.5 dark:bg-slate-950`}>
                      {paidUntil ? null : (
                        <Button type="button" variant="ghost" size="icon" className="size-7 rounded-lg text-slate-500 hover:text-destructive" disabled={locked} aria-label="Remove override" onClick={() => set("overrides", values.overrides.filter((item) => item.key !== row.key))}>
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
          <p className="text-[11px] text-slate-500 dark:text-slate-400">কোনো উপাদানের ফর্মুলার বদলে নির্দিষ্ট অঙ্ক দিতে চাইলে সারি যোগ করুন।</p>
        )}
      </div>
    </HrFormDialog>
  )
}
