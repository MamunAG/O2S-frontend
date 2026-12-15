"use client"

import { useMemo, useState } from "react"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import type { MasterDataRecord } from "../../master-data/master-data.types"
import { loadDepartmentOptions, loadDesignationOptions, loadEmployeeOptions, loadFactoryOptions } from "../../shared/hr-options"
import type { HrDisplayColumn } from "../../shared/hr-records-section"
import type { HrOption } from "../../shared/hr.types"
import { useHrLoad } from "../../shared/use-hr-load"
import { useHrWorkspace } from "../../shared/use-hr-workspace"
import { identityColumn, isRecordActive, HrMasterDataPage, settingText, StatusBadge } from "../../shared/hr-master-data-page"
import { loadConfigOptions, optionLabel } from "../configuration/leave-lookups"
import { WorkflowAssignmentEntryForm } from "./component/workflow-assignment-entry-form"
import { TARGET_PICKERS, TARGET_PRIORITY, type TargetType } from "./workflow-assignment.types"

type Lookups = { workflows: HrOption[]; targets: HrOption[] }
const EMPTY_LOOKUPS: Lookups = { workflows: [], targets: [] }
const today = () => new Date().toISOString().slice(0, 10)
const FIRST = { query: "", page: 1, limit: 500 }

export function WorkflowAssignmentWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion } = useHrWorkspace(apiUrl)
  const loaders = useMemo(() => {
    const ctx = { apiUrl, organizationId }
    return {
      FACTORY: (p: AppComboboxLoadParams) => loadFactoryOptions(ctx, p),
      DEPARTMENT: (p: AppComboboxLoadParams) => loadDepartmentOptions(ctx, p),
      DESIGNATION: (p: AppComboboxLoadParams) => loadDesignationOptions(ctx, p),
      EMPLOYEE: (p: AppComboboxLoadParams) => loadEmployeeOptions(ctx, p),
    }
  }, [apiUrl, organizationId])
  // Names for the table: the workflows and the first 500 of each target list.
  const { data: lookups } = useHrLoad<Lookups>(
    organizationId ? JSON.stringify([organizationId, refreshVersion]) : null,
    async () => {
      const [workflows, ...lists] = await Promise.all([
        loadConfigOptions(context(), "leave-workflows"),
        loaders.FACTORY(FIRST),
        loaders.DEPARTMENT(FIRST),
        loaders.DESIGNATION(FIRST),
        loaders.EMPLOYEE(FIRST),
      ])
      return { workflows, targets: lists.flatMap((list) => list.items.map((item) => ({ value: item.value, label: item.label }))) }
    },
    EMPTY_LOOKUPS,
    (caught) => handleError(caught, "Unable to load workflows and targets."),
  )
  const [target, setTarget] = useState<AppComboboxOption | null>(null)

  const columns: HrDisplayColumn<MasterDataRecord>[] = [
    {
      id: "target",
      header: "Target",
      render: (row) => {
        const type = settingText(row.settings.targetType) || "ORGANIZATION"
        return (
          <div className="min-w-0">
            <p className="text-xs font-medium">{type}</p>
            <p className="text-[11px] break-words text-slate-500 dark:text-slate-400">
              {type === "ORGANIZATION" ? "Whole organization" : optionLabel(lookups.targets, row.settings.targetId)}
            </p>
          </div>
        )
      },
    },
    { id: "workflow", header: "Workflow", render: (row) => <span className="text-xs break-words">{optionLabel(lookups.workflows, row.settings.workflowId)}</span> },
    {
      id: "effective",
      header: "Effective period",
      render: (row) => <span className="text-xs">{settingText(row.settings.effectiveFrom) || "-"} – {settingText(row.settings.effectiveTo) || "Open ended"}</span>,
    },
    { id: "priority", header: "Priority", render: (row) => <span className="text-xs tabular-nums">{settingText(row.settings.priority) || "-"}</span> },
    identityColumn("Assignment"),
    { id: "status", header: "Status", render: (row) => <StatusBadge active={isRecordActive(row)} /> },
  ]

  return (
    <HrMasterDataPage
      apiUrl={apiUrl}
      apiPath="leave-workflow-assignments"
      label="workflow assignment"
      plural="workflow assignments"
      title="Workflow Assignments"
      description="প্রতিষ্ঠান, ফ্যাক্টরি, বিভাগ, সেকশন, পদবি বা কর্মী অনুযায়ী অনুমোদনের ধাপ দিন।"
      createLabel="New assignment"
      emptyValues={{ code: "", name: "", nameBn: "", isActive: true, settings: { targetType: "ORGANIZATION", targetId: "", workflowId: "", effectiveFrom: today(), effectiveTo: "", priority: TARGET_PRIORITY.ORGANIZATION } }}
      columns={columns}
      nameLabel="Assignment"
      deletedNote="আগের আবেদনের অনুমোদনের ইতিহাস থেকে যায়।"
      validate={(values) => {
        const type = settingText(values.settings.targetType) || "ORGANIZATION"
        if (type !== "ORGANIZATION" && !settingText(values.settings.targetId).trim()) return `Pick the ${type.toLowerCase()}.`
        return settingText(values.settings.workflowId) ? null : "Pick the approval workflow."
      }}
      renderForm={(form) => {
        const type = (settingText(form.values.settings.targetType) || "ORGANIZATION") as TargetType
        const id = settingText(form.values.settings.targetId)
        const shown = id && TARGET_PICKERS[type] ? (target?.value === id ? target : { value: id, label: optionLabel(lookups.targets, id) }) : null
        return <WorkflowAssignmentEntryForm form={form} workflows={lookups.workflows} target={shown} loaders={loaders} onTargetChange={setTarget} />
      }}
    />
  )
}
