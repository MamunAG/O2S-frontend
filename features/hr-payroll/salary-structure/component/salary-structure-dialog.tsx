"use client"

import { useState } from "react"
import { Plus, Trash2, X } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { ALL_COMPANIES, SETUP_COMPANY_HINT } from "../../shared/hr-setup-company"
import { SALARY_COMPONENT_LIST_PAGE, type SalaryComponentOption } from "../../shared/hr-options"
import {
  COMPONENT_TYPES,
  day,
  newComponentRow,
  period,
  type ComponentFormRow,
  type StructureFormValues,
  type StructureRow,
} from "../salary-structure.types"
import { SalaryFormulaDialog } from "./salary-formula-dialog"

const GRID = "hr-salary-components"
const EDIT_COLUMNS: AppGridColumn[] = [
  { id: "code", width: 170 },
  { id: "name", width: 160 },
  { id: "nameBn", width: 140 },
  { id: "type", width: 150 },
  { id: "formula", width: 220 },
  { id: "taxable", width: 70, resizable: false },
  { id: "actions", width: 40, resizable: false },
]
const VIEW_COLUMNS: AppGridColumn[] = [
  { id: "code", width: 120 },
  { id: "name", width: 170 },
  { id: "type", width: 150 },
  { id: "formula", width: 240 },
  { id: "taxable", width: 70 },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-1 py-1 align-top text-xs dark:border-white/10"
const typeLabel = (value: string) => COMPONENT_TYPES.find((item) => item.value === value)?.label ?? value

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "min-w-0 space-y-0.5 sm:col-span-2" : "min-w-0 space-y-0.5"}>
      <p className={HR_FIELD_LABEL_CLASS}>{label}</p>
      {children}
    </div>
  )
}

/** A row's formula: a button that opens the formula dialog, and a clear. */
function FormulaCell({ row, disabled, onOpen, onClear }: { row: ComponentFormRow; disabled: boolean; onOpen: () => void; onClear: () => void }) {
  const formula = row.formula.trim()
  const component = row.code || "this row"
  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        className={cn(
          "h-7 w-full justify-start rounded-md py-0 pr-8 pl-2 text-left text-xs",
          formula
            ? "border-emerald-200 bg-emerald-50 font-mono text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-100"
            : "border-dashed border-slate-300 bg-transparent text-slate-500 dark:border-white/15 dark:text-slate-400",
        )}
        disabled={disabled}
        title={formula || undefined}
        aria-label={formula ? `Edit the formula of ${component}: ${formula}` : `Add the formula of ${component}`}
        onClick={onOpen}
      >
        <span className="truncate">{formula || "Add formula"}</span>
      </Button>
      {formula && !disabled ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-1/2 right-1 size-5 -translate-y-1/2 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300"
          aria-label={`Clear the formula of ${component}`}
          title="Clear formula"
          onClick={onClear}
        >
          <X className="size-3.5" />
        </Button>
      ) : null}
    </div>
  )
}

/**
 * Create a salary structure (a new code, or a new version of one), edit a saved one (`editing`), or (`structure` given)
 * view one with its components. A save lands in the view, whose footer has Add new and Edit beside Close.
 */
export function SalaryStructureDialog({
  open,
  values,
  companyOptions,
  structure,
  editing,
  loading,
  submitting,
  error,
  onOpenChange,
  onValuesChange,
  onSubmit,
  onAddNew,
  onEdit,
  loadComponents,
}: {
  open: boolean
  values: StructureFormValues
  companyOptions: Array<{ value: string; label: string }>
  structure: StructureRow | null
  editing: StructureRow | null
  loading: boolean
  submitting: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onValuesChange: (values: StructureFormValues) => void
  onSubmit: () => void
  /** The view's Add new: an empty form for another structure. */
  onAddNew: () => void
  /** The view's Edit: the viewed structure as the edit form. */
  onEdit: (structure: StructureRow) => void
  loadComponents: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<SalaryComponentOption>>
}) {
  const [formulaKey, setFormulaKey] = useState("")
  if (structure) {
    const components = structure.components ?? []
    return (
      <HrFormDialog
        open={open}
        title={`${structure.code} · v${structure.version}`}
        description="বেতন কাঠামোর উপাদান আর ফর্মুলা। জমা, অনুমোদিত বা লক হওয়া পেরোলে ব্যবহার হলে আর বদলানো যায় না; তখন তালিকার মেনু থেকে New version করুন।"
        values={{}}
        readOnly
        submitting={loading}
        error={error}
        contentClassName="sm:max-w-4xl"
        onOpenChange={onOpenChange}
        onChange={() => undefined}
        onSubmit={() => undefined}
        view={{
          onAddNew,
          onEdit: () => onEdit(structure),
          editBlockedReason: structure.paidUntil ? `The payroll until ${day(structure.paidUntil)} was made with it: use New version from the row menu.` : "",
        }}
      >
        <Field label="Name">
          <p className="text-sm">{structure.name}</p>
        </Field>
        <Field label="Status">
          <Badge variant={structure.isActive ? "secondary" : "outline"} className="rounded-full">{structure.isActive ? "Active" : "Draft"}</Badge>
        </Field>
        <Field label="Company">
          <p className="text-sm">{structure.companyId ? structure.companyName || "-" : ALL_COMPANIES}</p>
        </Field>
        <Field label="Effective period">
          <p className="text-sm">{period(structure.effectiveFrom, structure.effectiveTo)}</p>
        </Field>
        <div className="min-w-0 space-y-1 sm:col-span-2">
          <p className={HR_FIELD_LABEL_CLASS}>Components</p>
          <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
            <AppGridTable gridId="hr-salary-components-view" columns={VIEW_COLUMNS} className="w-full">
              <thead>
                <tr>
                  <AppGridTh column="code" className={TH}>Code</AppGridTh>
                  <AppGridTh column="name" className={TH}>Name</AppGridTh>
                  <AppGridTh column="type" className={TH}>Type</AppGridTh>
                  <AppGridTh column="formula" className={TH}>Formula</AppGridTh>
                  <AppGridTh column="taxable" className={TH}>Taxable</AppGridTh>
                </tr>
              </thead>
              <tbody>
                {components.map((item) => (
                  <tr key={item.id ?? item.code}>
                    <td className={`${TD} px-2 font-mono`}>{item.code}</td>
                    <td className={`${TD} px-2 break-words`}>
                      {item.name}
                      {item.nameBn ? <span className="block text-[11px] text-slate-500">{item.nameBn}</span> : null}
                    </td>
                    <td className={`${TD} px-2`}>{typeLabel(item.type)}</td>
                    <td className={`${TD} px-2 font-mono break-words`}>{item.formula || "-"}</td>
                    <td className={`${TD} px-2`}>{item.isTaxable ? "Yes" : "No"}</td>
                  </tr>
                ))}
                {!components.length ? (
                  <tr>
                    <td colSpan={5} className={`${TD} py-3 text-center text-slate-500`}>{loading ? "Loading…" : "No components."}</td>
                  </tr>
                ) : null}
              </tbody>
            </AppGridTable>
          </div>
        </div>
      </HrFormDialog>
    )
  }

  const set = <K extends keyof StructureFormValues>(name: K, value: StructureFormValues[K]) => onValuesChange({ ...values, [name]: value })
  const setRow = (key: string, patch: Partial<ComponentFormRow>) =>
    set("components", values.components.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  return (
    <HrFormDialog
      open={open}
      title={editing ? `Edit ${editing.code} · v${editing.version}` : "New salary structure"}
      description={editing ? "এই কাঠামোয় থাকা সব কর্মীর পরের পেরোলে বদলটি কাজ করবে। হিসাব করা কিন্তু জমা না দেওয়া পেরোল আবার Calculate করতে হবে।" : "একই কোড দিলে নতুন ভার্সন হয়। সেভের পর Activate করলে পেরোলে পাওয়া যাবে।"}
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel={editing ? "Save changes" : "Save structure"}
      contentClassName="sm:max-w-5xl"
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
    >
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="structure-code" className={HR_FIELD_LABEL_CLASS}>Code *</label>
        <Input id="structure-code" value={values.code} placeholder="MONTHLY-STAFF" disabled={submitting || Boolean(editing)} onChange={(event) => set("code", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label htmlFor="structure-name" className={HR_FIELD_LABEL_CLASS}>Name *</label>
        <Input id="structure-name" value={values.name} placeholder="Monthly staff" disabled={submitting} onChange={(event) => set("name", event.target.value)} />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective from *</label>
        <AppDatePicker value={values.effectiveFrom} onValueChange={(value) => set("effectiveFrom", value)} required disabled={submitting} className="h-7 w-full" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective to</label>
        <AppDatePicker value={values.effectiveTo} onValueChange={(value) => set("effectiveTo", value)} min={values.effectiveFrom || undefined} disabled={submitting} className="h-7 w-full" />
      </div>
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <label htmlFor="structure-company" className={HR_FIELD_LABEL_CLASS}>Company</label>
        <AppSelect triggerId="structure-company" value={values.companyId} onValueChange={(value) => set("companyId", value)} options={companyOptions} disabled={submitting} triggerClassName="h-7 w-full" />
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{SETUP_COMPANY_HINT}</p>
      </div>
      <div className="min-w-0 space-y-1 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={HR_FIELD_LABEL_CLASS}>Components *</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={APP_FORM_SECTION_BUTTON_CLASS}
            disabled={submitting}
            onClick={() => set("components", [...values.components, newComponentRow()])}
          >
            <Plus className="size-3" />
            Add row
          </Button>
        </div>
        <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
          <AppGridTable gridId={GRID} columns={EDIT_COLUMNS} className="w-full">
            <thead>
              <tr>
                <AppGridTh column="code" className={TH}>
                  <span className="inline-flex items-center gap-1">
                    Salary component *
                    <AppListPageLink href={SALARY_COMPONENT_LIST_PAGE.href} label={SALARY_COMPONENT_LIST_PAGE.label} className="size-3.5 [&>svg]:size-3" />
                  </span>
                </AppGridTh>
                <AppGridTh column="name" className={TH}>Name</AppGridTh>
                <AppGridTh column="nameBn" className={TH}>Name (Bangla)</AppGridTh>
                <AppGridTh column="type" className={TH}>Type</AppGridTh>
                <AppGridTh column="formula" className={TH}>Formula</AppGridTh>
                <AppGridTh column="taxable" className={TH}>Taxable</AppGridTh>
                <AppGridTh column="actions" className={TH}><span className="sr-only">Actions</span></AppGridTh>
              </tr>
            </thead>
            <tbody>
              {values.components.map((row, index) => (
                <tr key={row.key}>
                  <td className={TD}>
                    <AppCombobox
                      value={row.code ? { value: row.code, label: row.code, name: row.name, nameBn: row.nameBn } : null}
                      onValueChange={(next) => setRow(row.key, { code: next?.value ?? "", name: next?.name ?? "", nameBn: next?.nameBn ?? "" })}
                      loadItems={loadComponents}
                      placeholder="Pick component"
                      emptyMessage="No salary component found."
                      disabled={submitting}
                      inputClassName="h-7 text-xs"
                      contentClassName="min-w-72"
                      inputProps={appGridCell(GRID, index, 0)}
                      renderItem={(item) => `${item.value} · ${item.name}`}
                    />
                  </td>
                  <td className={`${TD} px-2 pt-2 break-words`}>{row.name || "-"}</td>
                  <td className={`${TD} px-2 pt-2 break-words`}>{row.nameBn || "-"}</td>
                  <td className={TD}>
                    <AppSelect value={row.type} onValueChange={(type) => setRow(row.key, { type })} options={COMPONENT_TYPES} disabled={submitting} triggerClassName="h-7 w-full text-xs" />
                  </td>
                  <td className={TD}>
                    <FormulaCell row={row} disabled={submitting} onOpen={() => setFormulaKey(row.key)} onClear={() => setRow(row.key, { formula: "" })} />
                  </td>
                  <td className={`${TD} text-center`}>
                    <Checkbox checked={row.isTaxable} disabled={submitting} aria-label="Taxable" className="mt-1.5" onCheckedChange={(checked) => setRow(row.key, { isTaxable: checked === true })} />
                  </td>
                  <td className={`${TD} sticky right-0 z-10 border-l bg-white px-0.5 dark:bg-slate-950`}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-lg text-slate-500 hover:text-destructive"
                      disabled={submitting || values.components.length === 1}
                      aria-label={`Remove ${row.code || "component"}`}
                      onClick={() => set("components", values.components.filter((item) => item.key !== row.key))}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </AppGridTable>
        </div>
        {/* The notes keep a gap from the grid above them; a dotted border marks them as help, as the formula dialog's examples. */}
        <div className="mt-3 space-y-1 rounded-lg border-2 border-dotted border-slate-300 px-2.5 py-2 dark:border-white/20">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            উপাদান Salary Component Setup-এর তালিকা থেকে বেছে নিন; সেভ হলে সেগুলো তালিকার Sorting number অনুযায়ী সাজানো থাকে।
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            ফর্মুলা বানাতে বা বদলাতে Formula ঘরের বাটনে ক্লিক করুন; সেখানে উদাহরণ দিয়ে ফলাফলও দেখা যায়।
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Taxable টিক দেওয়া Earning-এর ওপর আয়কর হিসাব হয়; অনুপস্থিতি বা বিনা বেতনের ছুটির Deduction-এ টিক থাকলে তা আয় থেকে বাদ যায়। কর কাটতে TAX_DEDUCTION, প্রভিডেন্ট
            ফান্ডে PF_EMPLOYEE (Deduction) আর PF_EMPLOYER (Employer contribution) ফর্মুলার উপাদান যোগ করুন।
          </p>
        </div>
      </div>
      <SalaryFormulaDialog
        row={values.components.find((item) => item.key === formulaKey) ?? null}
        rows={values.components}
        onOpenChange={(next) => {
          if (!next) setFormulaKey("")
        }}
        onSave={(formula) => {
          setRow(formulaKey, { formula })
          setFormulaKey("")
        }}
      />
    </HrFormDialog>
  )
}
