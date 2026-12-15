"use client"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Input } from "@/components/ui/input"
import type { HrOption } from "../../../shared/hr.types"
import { ConfigField, HrMasterDataDialog } from "../../../shared/hr-master-data-dialog"
import { settingText, type HrMasterDataFormProps } from "../../../shared/hr-master-data-page"
import { TARGET_PRIORITY, TARGET_PICKERS, type TargetType } from "../workflow-assignment.types"

type Loader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

export function WorkflowAssignmentEntryForm({
  form,
  workflows,
  target,
  loaders,
  onTargetChange,
}: {
  form: HrMasterDataFormProps
  workflows: HrOption[]
  /** The picked target's label while the form is open. */
  target: AppComboboxOption | null
  loaders: Record<string, Loader>
  onTargetChange: (target: AppComboboxOption | null) => void
}) {
  const { values, onValuesChange } = form
  const busy = form.submitting || form.loading
  const settings = values.settings
  const type = (settingText(settings.targetType) || "ORGANIZATION") as TargetType
  const picker = TARGET_PICKERS[type]
  const setting = (patch: Record<string, unknown>) => onValuesChange({ ...values, settings: { ...settings, ...patch } })
  return (
    <HrMasterDataDialog
      form={form}
      label="workflow assignment"
      description="কর্মীর জন্য দেওয়া অ্যাসাইনমেন্ট সবার আগে খাটে, তারপর পদবি, সেকশন, বিভাগ, ফ্যাক্টরি, শেষে পুরো প্রতিষ্ঠান।"
      codePlaceholder="WF-ASG-001"
      namePlaceholder="Factory workflow"
    >
      <ConfigField label="Target type *">
        <AppSelect
          value={type}
          onValueChange={(next) => {
            onTargetChange(null)
            setting({ targetType: next, targetId: "", priority: TARGET_PRIORITY[next as TargetType] })
          }}
          options={Object.keys(TARGET_PRIORITY).map((value) => ({ value, label: value }))}
          disabled={busy}
          triggerClassName="h-7 w-full"
        />
      </ConfigField>
      <ConfigField label="Resolution priority" htmlFor="workflow-priority">
        <Input id="workflow-priority" value={String(TARGET_PRIORITY[type])} readOnly disabled />
      </ConfigField>
      {type === "ORGANIZATION" ? null : picker ? (
        <ConfigField
          wide
          label={
            <span className="flex items-center gap-1">
              {picker.label} *
              <AppListPageLink href={picker.page.href} label={picker.page.label} />
            </span>
          }
        >
          <AppCombobox
            key={type}
            value={target}
            onValueChange={(next) => {
              onTargetChange(next)
              setting({ targetId: next?.value ?? "" })
            }}
            loadItems={loaders[type]}
            placeholder={`Pick ${picker.label.toLowerCase()}`}
            disabled={busy}
            inputClassName="h-7"
          />
        </ConfigField>
      ) : (
        <ConfigField wide label="Section id *" htmlFor="workflow-target">
          <Input id="workflow-target" value={settingText(settings.targetId)} disabled={busy} className="font-mono" onChange={(event) => setting({ targetId: event.target.value })} />
        </ConfigField>
      )}
      <ConfigField
        wide
        label={
          <span className="flex items-center gap-1">
            Approval workflow *
            <AppListPageLink href="/hr-payroll/leave/workflows" label="approval workflow" />
          </span>
        }
      >
        <AppSelect value={settingText(settings.workflowId)} onValueChange={(workflowId) => setting({ workflowId })} options={workflows} placeholder="Pick workflow" disabled={busy} triggerClassName="h-7 w-full" />
      </ConfigField>
      <ConfigField label="Effective from">
        <AppDatePicker value={settingText(settings.effectiveFrom)} onValueChange={(effectiveFrom) => setting({ effectiveFrom })} disabled={busy} className="h-7 w-full" />
      </ConfigField>
      <ConfigField label="Effective to">
        <AppDatePicker value={settingText(settings.effectiveTo)} min={settingText(settings.effectiveFrom) || undefined} onValueChange={(effectiveTo) => setting({ effectiveTo })} disabled={busy} className="h-7 w-full" />
      </ConfigField>
    </HrMasterDataDialog>
  )
}
