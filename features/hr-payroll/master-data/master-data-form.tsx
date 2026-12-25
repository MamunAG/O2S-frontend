"use client"

import { useCallback } from "react"
import { Plus, Trash2 } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { HR_FIELD_LABEL_CLASS } from "../shared/hr-form-dialog"
import { ConfigField, ConfigToggle, HrMasterDataDialog } from "../shared/hr-master-data-dialog"
import type { HrMasterDataFormProps } from "../shared/hr-master-data-page"
import { SETUP_COMPANY_HINT, setupCompanyOptions, useSetupCompany } from "../shared/hr-setup-company"
import { COMPANY_LIST_PAGE, loadCompanyOptions } from "../shared/hr-options"
import type { HolidayRow, MasterDataConfig, MasterDataField } from "./master-data.types"

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

const HOLIDAY_GRID = "hr-holiday-calendar-days"
const HOLIDAY_COLUMNS: AppGridColumn[] = [
  { id: "date", width: 150 },
  { id: "name", width: 220 },
  { id: "nameBn", width: 200 },
  { id: "actions", width: 40, resizable: false },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1 text-left text-[11px] font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
const TD = "border-b border-slate-200/70 px-1 py-1 align-top dark:border-white/10"

/** The entry / edit dialog of a core master: the shared code / name / Bangla name / active fields, then the kind's settings. */
export function MasterDataForm({ form, config, apiUrl, organizationId }: { form: HrMasterDataFormProps; config: MasterDataConfig; apiUrl: string; organizationId: string }) {
  const { values, submitting, loading, onValuesChange } = form
  const busy = submitting || loading
  const settings = values.settings
  const company = useSetupCompany(config.companyOwned ? organizationId : "")
  const set = (patch: Record<string, unknown>) => onValuesChange({ ...values, settings: { ...settings, ...patch } })
  const loadCompanies = useCallback((params: AppComboboxLoadParams) => loadCompanyOptions({ apiUrl, organizationId }, params), [apiUrl, organizationId])

  const field = (item: MasterDataField) => {
    const value = settings[item.key]
    const label = `${item.label}${item.required ? " *" : ""}`
    const hint = item.hint ? <p className="text-[11px] text-muted-foreground">{item.hint}</p> : null
    switch (item.kind) {
      case "boolean":
        return <ConfigToggle key={item.key} label={item.label} hint={item.hint} checked={Boolean(value)} disabled={busy} onChange={(checked) => set({ [item.key]: checked })} />
      case "select":
        return (
          <ConfigField key={item.key} label={label}>
            <AppSelect value={String(value ?? "")} onValueChange={(next) => set({ [item.key]: next })} options={item.options ?? []} disabled={busy} triggerClassName="h-9 text-sm" />
            {hint}
          </ConfigField>
        )
      case "number":
        return (
          <ConfigField key={item.key} label={label} htmlFor={`md-${item.key}`}>
            <Input
              id={`md-${item.key}`}
              type="number"
              inputMode="decimal"
              min={item.min}
              max={item.max}
              step={item.step ?? 1}
              value={value == null ? "" : String(value)}
              disabled={busy}
              onChange={(event) => set({ [item.key]: event.target.value === "" ? null : Number(event.target.value) })}
            />
            {hint}
          </ConfigField>
        )
      case "company":
        return (
          <div key={item.key} className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1">
              <span className={HR_FIELD_LABEL_CLASS}>{label}</span>
              <AppListPageLink href={COMPANY_LIST_PAGE.href} label={COMPANY_LIST_PAGE.label} />
            </div>
            <AppCombobox
              value={value ? { value: String(value), label: String(settings.companyName ?? value) } : null}
              onValueChange={(next) => set({ companyId: next?.value ?? null, companyName: next?.label ?? null })}
              loadItems={loadCompanies}
              placeholder="No company"
              showClear
              disabled={busy}
              inputClassName="h-9 text-sm"
            />
          </div>
        )
      case "weekday-multi": {
        const days = Array.isArray(value) ? (value as number[]) : []
        return (
          <div key={item.key} className="min-w-0 space-y-0.5 sm:col-span-2">
            <span className={HR_FIELD_LABEL_CLASS}>{label}</span>
            <div className="flex flex-wrap gap-1" role="group" aria-label={item.label}>
              {WEEKDAYS.map((name, day) => {
                const on = days.includes(day)
                return (
                  <Button
                    key={name}
                    type="button"
                    size="sm"
                    variant={on ? "default" : "outline"}
                    aria-pressed={on}
                    disabled={busy}
                    className="h-7 min-w-12 rounded-lg text-xs"
                    onClick={() => set({ [item.key]: on ? days.filter((d) => d !== day) : [...days, day].sort() })}
                  >
                    {name}
                  </Button>
                )
              })}
            </div>
          </div>
        )
      }
      case "holidays":
        return <HolidaysGrid key={item.key} rows={Array.isArray(value) ? (value as HolidayRow[]) : []} year={Number(settings.year) || undefined} disabled={busy} onChange={(rows) => set({ holidays: rows })} />
      default:
        return (
          <ConfigField key={item.key} label={label} htmlFor={`md-${item.key}`}>
            <Input id={`md-${item.key}`} value={String(value ?? "")} placeholder={item.placeholder} disabled={busy} onChange={(event) => set({ [item.key]: event.target.value })} />
            {hint}
          </ConfigField>
        )
    }
  }

  return (
    <HrMasterDataDialog
      translateNameBn={config.translateNameBn ? { apiUrl, organizationId } : undefined} form={form} label={config.singular} description={config.description} wide={config.fields.some((item) => item.kind === "holidays")}>
      {config.companyOwned ? (
        <ConfigField label="Company" htmlFor="md-company" wide>
          <AppSelect
            triggerId="md-company"
            value={values.companyId ?? ""}
            onValueChange={(companyId) => onValuesChange({ ...values, companyId })}
            options={setupCompanyOptions(company, values.companyId)}
            disabled={busy}
            triggerClassName="h-9 w-full text-sm"
          />
          <p className="text-[11px] text-muted-foreground">{config.companyHint ?? SETUP_COMPANY_HINT}</p>
        </ConfigField>
      ) : null}
      {config.hasSortOrder ? (
        <ConfigField label="Sorting number" htmlFor="md-sort-order">
          <Input
            id="md-sort-order"
            type="number"
            inputMode="numeric"
            min={0}
            max={9999}
            step={1}
            value={values.sortOrder == null ? "" : String(values.sortOrder)}
            disabled={busy}
            onChange={(event) => onValuesChange({ ...values, sortOrder: event.target.value === "" ? null : Number(event.target.value) })}
          />
          <p className="text-[11px] text-muted-foreground">ছোট নম্বর আগে দেখায়; নতুন Salary Structure-এর উপাদানও এই ক্রমে সাজে।</p>
        </ConfigField>
      ) : null}
      {config.fields.map(field)}
    </HrMasterDataDialog>
  )
}

/** The calendar's holidays: a keyboard grid (R24) with resizable columns (R28). */
function HolidaysGrid({ rows, year, disabled, onChange }: { rows: HolidayRow[]; year?: number; disabled: boolean; onChange: (rows: HolidayRow[]) => void }) {
  const update = (index: number, patch: Partial<HolidayRow>) => onChange(rows.map((row, at) => (at === index ? { ...row, ...patch } : row)))
  return (
    <div className="min-w-0 space-y-1 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={HR_FIELD_LABEL_CLASS}>Holidays ({rows.length})</span>
        <Button type="button" variant="outline" size="sm" className={APP_FORM_SECTION_BUTTON_CLASS} disabled={disabled} onClick={() => onChange([...rows, { date: "", name: "" }])}>
          <Plus className="size-3" />
          Add holiday
        </Button>
      </div>
      <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
        <AppGridTable gridId={HOLIDAY_GRID} columns={HOLIDAY_COLUMNS} className="w-full">
          <thead>
            <tr>
              <AppGridTh column="date" className={TH}>Date *</AppGridTh>
              <AppGridTh column="name" className={TH}>Name *</AppGridTh>
              <AppGridTh column="nameBn" className={TH}>Bangla name</AppGridTh>
              <AppGridTh column="actions" className={TH}>
                <span className="sr-only">Actions</span>
              </AppGridTh>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td className={TD}>
                  <AppDatePicker
                    value={row.date}
                    min={year ? `${year}-01-01` : undefined}
                    max={year ? `${year}-12-31` : undefined}
                    disabled={disabled}
                    onValueChange={(date) => update(index, { date })}
                    className="h-7 w-full text-xs"
                    {...appGridCell(HOLIDAY_GRID, index, 0)}
                  />
                </td>
                <td className={TD}>
                  <Input value={row.name} disabled={disabled} className="h-7 text-xs" onChange={(event) => update(index, { name: event.target.value })} {...appGridCell(HOLIDAY_GRID, index, 1)} />
                </td>
                <td className={TD}>
                  <Input value={row.nameBn ?? ""} disabled={disabled} className="h-7 text-xs" onChange={(event) => update(index, { nameBn: event.target.value })} {...appGridCell(HOLIDAY_GRID, index, 2)} />
                </td>
                <td className={`${TD} text-center`}>
                  <Button type="button" variant="ghost" size="icon-sm" className="size-7" disabled={disabled} onClick={() => onChange(rows.filter((_, at) => at !== index))}>
                    <Trash2 className="size-3.5" />
                    <span className="sr-only">Remove holiday</span>
                  </Button>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={4} className={`${TD} py-3 text-center text-xs text-slate-500`}>
                  কোনো ছুটি নেই; Add holiday দিয়ে যোগ করুন।
                </td>
              </tr>
            ) : null}
          </tbody>
        </AppGridTable>
      </div>
    </div>
  )
}
