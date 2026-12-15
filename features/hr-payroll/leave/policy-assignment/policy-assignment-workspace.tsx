"use client"

import { useCallback, useState } from "react"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import type { MasterDataRecord } from "../../master-data/master-data.types"
import { loadEmployeeOptions } from "../../shared/hr-options"
import type { HrDisplayColumn } from "../../shared/hr-records-section"
import type { HrOption } from "../../shared/hr.types"
import { useHrLoad } from "../../shared/use-hr-load"
import { useHrWorkspace } from "../../shared/use-hr-workspace"
import { identityColumn, isRecordActive, HrMasterDataPage, settingText, StatusBadge } from "../../shared/hr-master-data-page"
import { loadConfigOptions, optionLabel } from "../configuration/leave-lookups"
import { PolicyAssignmentEntryForm } from "./component/policy-assignment-entry-form"

type Lookups = { employees: HrOption[]; policies: HrOption[] }
const EMPTY_LOOKUPS: Lookups = { employees: [], policies: [] }
const today = () => new Date().toISOString().slice(0, 10)

export function PolicyAssignmentWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion } = useHrWorkspace(apiUrl)
  // Names for the table: the organization's employees (the select-options' first 500) and policies.
  const { data: lookups } = useHrLoad<Lookups>(
    organizationId ? JSON.stringify([organizationId, refreshVersion]) : null,
    async () => {
      const [employees, policies] = await Promise.all([
        loadEmployeeOptions({ apiUrl, organizationId }, { query: "", page: 1, limit: 500 }),
        loadConfigOptions(context(), "leave-policies"),
      ])
      return { employees: employees.items.map((item) => ({ value: item.value, label: item.label })), policies }
    },
    EMPTY_LOOKUPS,
    (caught) => handleError(caught, "Unable to load employees and policies."),
  )
  const loadEmployees = useCallback((params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params), [apiUrl, organizationId])
  // The picked employee's label while the form is open (the combobox shows a label, the record keeps the id).
  const [employee, setEmployee] = useState<AppComboboxOption | null>(null)

  const columns: HrDisplayColumn<MasterDataRecord>[] = [
    {
      id: "employee",
      header: "Employee",
      render: (row) => <span className="text-xs font-medium break-words">{optionLabel(lookups.employees, row.settings.employeeId)}</span>,
    },
    { id: "policy", header: "Policy", render: (row) => <span className="text-xs break-words">{optionLabel(lookups.policies, row.settings.policyId)}</span> },
    {
      id: "effective",
      header: "Effective period",
      render: (row) => <span className="text-xs">{settingText(row.settings.effectiveFrom) || "-"} – {settingText(row.settings.effectiveTo) || "Open ended"}</span>,
    },
    identityColumn("Assignment"),
    { id: "status", header: "Status", render: (row) => <StatusBadge active={isRecordActive(row)} /> },
  ]

  return (
    <HrMasterDataPage
      apiUrl={apiUrl}
      apiPath="leave-policy-assignments"
      label="policy assignment"
      plural="policy assignments"
      title="Policy Assignments"
      description="কর্মীদের তারিখ অনুযায়ী ছুটির নীতি দিন; আগের অ্যাসাইনমেন্টের ইতিহাস থেকে যায়।"
      createLabel="New assignment"
      emptyValues={{ code: "", name: "", nameBn: "", isActive: true, settings: { employeeId: "", policyId: "", effectiveFrom: today(), effectiveTo: "", active: true } }}
      columns={columns}
      nameLabel="Assignment"
      deletedNote="আগের ছুটির আবেদন থেকে যায়।"
      validate={(values) =>
        !settingText(values.settings.employeeId)
          ? "Pick the employee."
          : !settingText(values.settings.policyId)
            ? "Pick the leave policy."
            : !settingText(values.settings.effectiveFrom)
              ? "Pick the effective from date."
              : null
      }
      renderForm={(form) => {
        const id = settingText(form.values.settings.employeeId)
        const shown = id ? (employee?.value === id ? employee : { value: id, label: optionLabel(lookups.employees, id) }) : null
        return <PolicyAssignmentEntryForm form={form} employee={shown} policies={lookups.policies} loadEmployees={loadEmployees} onEmployeeChange={setEmployee} />
      }}
    />
  )
}
