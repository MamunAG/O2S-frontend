"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { EMPLOYEE_LIST_PAGE } from "../../../shared/hr-options"
import type { HrOption } from "../../../shared/hr.types"
import { ConfigField, ConfigToggle, HrMasterDataDialog } from "../../../shared/hr-master-data-dialog"
import { settingText, type HrMasterDataFormProps } from "../../../shared/hr-master-data-page"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export function PolicyAssignmentEntryForm({
  form,
  employee,
  policies,
  loadEmployees,
  onEmployeeChange,
}: {
  form: HrMasterDataFormProps
  employee: AppComboboxOption | null
  policies: HrOption[]
  loadEmployees: Loader
  onEmployeeChange: (employee: AppComboboxOption | null) => void
}) {
  const { values, onValuesChange } = form
  const busy = form.submitting || form.loading
  const settings = values.settings
  const setting = (key: string, value: unknown) => onValuesChange({ ...values, settings: { ...settings, [key]: value } })
  return (
    <HrMasterDataDialog
      form={form}
      label="policy assignment"
      description="কর্মীকে তারিখ অনুযায়ী একটি ছুটির নীতি দিন। একই কর্মীর দুটি অ্যাসাইনমেন্টের তারিখ মিলতে পারবে না।"
      codePlaceholder="POL-ASG-001"
      namePlaceholder="Employee policy assignment"
    >
      <ConfigField
        wide
        label={
          <span className="flex items-center gap-1">
            Employee *
            <AppListPageLink href={EMPLOYEE_LIST_PAGE.href} label={EMPLOYEE_LIST_PAGE.label} />
          </span>
        }
      >
        <AppCombobox
          value={employee}
          onValueChange={(next) => {
            onEmployeeChange(next)
            setting("employeeId", next?.value ?? "")
          }}
          loadItems={loadEmployees}
          placeholder="Pick employee"
          disabled={busy}
          inputClassName="h-7"
        />
      </ConfigField>
      <ConfigField
        wide
        label={
          <span className="flex items-center gap-1">
            Leave policy *
            <AppListPageLink href="/hr-payroll/leave/policies" label="leave policy" />
          </span>
        }
      >
        <AppSelect value={settingText(settings.policyId)} onValueChange={(value) => setting("policyId", value)} options={policies} placeholder="Pick policy" disabled={busy} triggerClassName="h-7 w-full" />
      </ConfigField>
      <ConfigField label="Effective from *">
        <AppDatePicker value={settingText(settings.effectiveFrom)} onValueChange={(value) => setting("effectiveFrom", value)} required disabled={busy} className="h-7 w-full" />
      </ConfigField>
      <ConfigField label="Effective to">
        <AppDatePicker value={settingText(settings.effectiveTo)} min={settingText(settings.effectiveFrom) || undefined} onValueChange={(value) => setting("effectiveTo", value)} disabled={busy} className="h-7 w-full" />
      </ConfigField>
      <div className="min-w-0 sm:col-span-2">
        <ConfigToggle label="Assignment in force" hint="বন্ধ করলে এই নীতি কর্মীর ছুটিতে খাটবে না।" checked={settings.active !== false} disabled={busy} onChange={(checked) => setting("active", checked)} />
      </div>
    </HrMasterDataDialog>
  )
}
