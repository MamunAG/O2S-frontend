"use client"

import type { MasterDataRecord } from "../../master-data/master-data.types"
import type { HrDisplayColumn } from "../../shared/hr-records-section"
import { identityColumn, isRecordActive, HrMasterDataPage, settingText, StatusBadge } from "../../shared/hr-master-data-page"
import { ApprovalWorkflowEntryForm, NEW_LEVEL } from "./component/approval-workflow-entry-form"

const levelsOf = (row: MasterDataRecord) => (Array.isArray(row.settings.levels) ? (row.settings.levels as Array<Record<string, unknown>>) : [])

const columns: HrDisplayColumn<MasterDataRecord>[] = [
  identityColumn("Workflow"),
  { id: "levels", header: "Levels", render: (row) => <span className="text-xs">{levelsOf(row).length} level(s)</span> },
  {
    id: "sequence",
    header: "Sequence",
    render: (row) => (
      <span className="text-xs break-words text-slate-600 dark:text-slate-300">
        {levelsOf(row).map((level) => settingText(level.name) || settingText(level.approverType) || "Level").join(" → ") || "-"}
      </span>
    ),
  },
  { id: "status", header: "Status", render: (row) => <StatusBadge active={isRecordActive(row)} /> },
]

export function ApprovalWorkflowWorkspace({ apiUrl }: { apiUrl: string }) {
  return (
    <HrMasterDataPage
      apiUrl={apiUrl}
      apiPath="leave-workflows"
      label="approval workflow"
      plural="approval workflows"
      title="Approval Workflows"
      description="ছুটির আবেদনের জন্য ধাপে ধাপে অনুমোদনের পথ, অনুমোদনকারী আর তাদের করণীয় ঠিক করুন।"
      createLabel="New workflow"
      emptyValues={{ code: "", name: "", nameBn: "", isActive: true, settings: { active: true, levels: [NEW_LEVEL(1)] } }}
      columns={columns}
      nameLabel="Workflow"
      deletedNote="আগের আবেদনের অনুমোদনের ইতিহাস থেকে যায়।"
      validate={(values) => {
        const levels = Array.isArray(values.settings.levels) ? (values.settings.levels as Array<Record<string, unknown>>) : []
        if (!levels.length) return "Add at least one approval level."
        const missing = levels.findIndex((level) => {
          const key = { SPECIFIC_USER: "userId", ROLE: "roleId", DESIGNATION: "designationId" }[settingText(level.approverType)]
          return key ? !settingText(level[key]).trim() : false
        })
        return missing >= 0 ? `Level ${missing + 1} needs the approver's id.` : null
      }}
      renderForm={(form) => <ApprovalWorkflowEntryForm form={form} />}
    />
  )
}
