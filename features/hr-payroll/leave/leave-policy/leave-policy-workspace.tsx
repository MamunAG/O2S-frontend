"use client"

import type { MasterDataRecord } from "../../master-data/master-data.types"
import type { HrDisplayColumn } from "../../shared/hr-records-section"
import type { HrOption } from "../../shared/hr.types"
import { useHrLoad } from "../../shared/use-hr-load"
import { useHrWorkspace } from "../../shared/use-hr-workspace"
import { identityColumn, isRecordActive, HrMasterDataPage, settingText, StatusBadge } from "../../shared/hr-master-data-page"
import { loadConfigOptions } from "../configuration/leave-lookups"
import { LeavePolicyEntryForm } from "./component/leave-policy-entry-form"

const EMPTY_OPTIONS: HrOption[] = []
const today = () => new Date().toISOString().slice(0, 10)

const columns: HrDisplayColumn<MasterDataRecord>[] = [
  identityColumn("Policy"),
  {
    id: "effective",
    header: "Effective period",
    render: (row) => <span className="text-xs">{settingText(row.settings.effectiveFrom) || "-"} – {settingText(row.settings.effectiveTo) || "Open ended"}</span>,
  },
  { id: "rules", header: "Rules", render: (row) => <span className="text-xs">{Array.isArray(row.settings.rules) ? row.settings.rules.length : 0} leave type rule(s)</span> },
  {
    id: "status",
    header: "Status",
    render: (row) => <StatusBadge active={row.settings.status === "ACTIVE" && isRecordActive(row)} label={settingText(row.settings.status) || (row.isActive ? "ACTIVE" : "INACTIVE")} />,
  },
]

export function LeavePolicyWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion } = useHrWorkspace(apiUrl)
  const { data: leaveTypes } = useHrLoad<HrOption[]>(
    organizationId ? JSON.stringify([organizationId, refreshVersion]) : null,
    () => loadConfigOptions(context(), "leave-types", true),
    EMPTY_OPTIONS,
    (caught) => handleError(caught, "Unable to load the leave types."),
  )
  return (
    <HrMasterDataPage
      apiUrl={apiUrl}
      apiPath="leave-policies"
      label="leave policy"
      plural="leave policies"
      title="Leave Policies"
      description="তারিখ অনুযায়ী প্রাপ্য ছুটি, জমা, যোগ্যতা, নোটিশ আর প্রমাণপত্রের নিয়ম রাখুন।"
      createLabel="New policy"
      emptyValues={{ code: "", name: "", nameBn: "", isActive: true, settings: { effectiveFrom: today(), effectiveTo: "", status: "DRAFT", rules: [] } }}
      columns={columns}
      nameLabel="Policy"
      deletedNote="আগের অ্যাসাইনমেন্ট আর আবেদন থেকে যায়।"
      validate={(values) => (settingText(values.settings.effectiveFrom) ? null : "Pick the effective from date.")}
      renderForm={(form) => <LeavePolicyEntryForm form={form} leaveTypes={leaveTypes} />}
    />
  )
}
