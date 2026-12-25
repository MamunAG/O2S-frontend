"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { APP_RECORD_VIEW_DESCRIPTION } from "@/components/app-record-view-actions"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { EMPLOYEE_LIST_PAGE, SHIFT_LIST_PAGE } from "../../shared/hr-options"
import { WEEK_DAYS, type RosterFormValues } from "../roster.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export function RosterFormDialog({
  open,
  mode,
  values,
  loading,
  submitting,
  error,
  loadEmployees,
  loadShifts,
  onOpenChange,
  onChange,
  onSubmit,
  onAddNew,
  onEdit,
}: {
  open: boolean
  /** "view": the saved record read only, with Add New and Edit (R32). */
  mode: "create" | "edit" | "view"
  onAddNew: () => void
  onEdit: () => void
  values: RosterFormValues
  loading: boolean
  submitting: boolean
  error: string
  loadEmployees: Loader
  loadShifts: Loader
  onOpenChange: (open: boolean) => void
  onChange: <K extends keyof RosterFormValues>(name: K, value: RosterFormValues[K]) => void
  onSubmit: () => void
}) {
  const busy = submitting || loading
  function toggleDay(value: number) {
    const next = values.weeklyOffDays.includes(value)
      ? values.weeklyOffDays.filter((item) => item !== value)
      : [...values.weeklyOffDays, value].sort()
    onChange("weeklyOffDays", next)
  }
  return (
    <HrFormDialog
      open={open}
      title={mode === "create" ? "Assign roster" : mode === "edit" ? "Edit roster" : "Roster"}
      description={mode === "view" ? APP_RECORD_VIEW_DESCRIPTION : "একজন কর্মীকে নির্দিষ্ট তারিখ থেকে একটি শিফট আর সাপ্তাহিক ছুটির দিন দিন। একই কর্মীর দুটি রোস্টারের সময় মিলে যেতে পারবে না।"}
      values={{}}
      submitting={busy}
      error={error}
      submitLabel={mode === "create" ? "Save roster" : "Save changes"}
      onOpenChange={onOpenChange}
      onChange={() => undefined}
      onSubmit={onSubmit}
      view={mode === "view" ? { onAddNew, onEdit } : undefined}
    >
      <div className="min-w-0 space-y-0.5 sm:col-span-2">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Employee *</label>
          <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />
        </div>
        <AppCombobox
          value={values.employee}
          onValueChange={(employee) => onChange("employee", employee)}
          loadItems={loadEmployees}
          placeholder="Pick employee"
          disabled={busy}
          inputClassName="h-7"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-1">
          <label className={HR_FIELD_LABEL_CLASS}>Shift *</label>
          <AppListPageLink href={SHIFT_LIST_PAGE.href} label={SHIFT_LIST_PAGE.label} />
        </div>
        <AppCombobox
          value={values.shift}
          onValueChange={(shift) => onChange("shift", shift)}
          loadItems={loadShifts}
          placeholder="Pick shift"
          disabled={busy}
          inputClassName="h-7"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Weekly-off days *</label>
        <div className="flex flex-wrap gap-1">
          {WEEK_DAYS.map((label, value) => {
            const on = values.weeklyOffDays.includes(value)
            return (
              <Button
                key={label}
                type="button"
                size="sm"
                variant={on ? "default" : "outline"}
                aria-pressed={on}
                disabled={busy}
                className={cn("h-7 min-w-11 rounded-lg px-2 text-xs")}
                onClick={() => toggleDay(value)}
              >
                {label}
              </Button>
            )
          })}
        </div>
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective from *</label>
        <AppDatePicker
          value={values.effectiveFrom}
          onValueChange={(effectiveFrom) => onChange("effectiveFrom", effectiveFrom)}
          required
          disabled={busy}
          className="h-7 w-full"
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <label className={HR_FIELD_LABEL_CLASS}>Effective to</label>
        <AppDatePicker
          value={values.effectiveTo}
          onValueChange={(effectiveTo) => onChange("effectiveTo", effectiveTo)}
          min={values.effectiveFrom || undefined}
          disabled={busy}
          placeholder="Open ended"
          className="h-7 w-full"
        />
        <p className="text-[11px] text-slate-500 dark:text-slate-400">খালি রাখলে: পরের রোস্টার না আসা পর্যন্ত চলবে।</p>
      </div>
    </HrFormDialog>
  )
}
