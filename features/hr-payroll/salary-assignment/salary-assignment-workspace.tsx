"use client"

import { useCallback, useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { SalaryAssignmentDialog } from "./component/salary-assignment-dialog"
import { SalaryAssignmentsSection } from "./component/salary-assignments-section"
import {
  assignmentPayload,
  emptyAssignmentValues,
  type AssignmentFormValues,
  type AssignmentRow,
  type StructureRow,
} from "../compensation/compensation.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { loadEmployeeOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

// Menu "Salary Assignment" (split from Compensation Setup): its own routes under /hr/compensation/salary-assignments.
const BASE = "/api/v1/hr/compensation/salary-assignments"
const NO_STRUCTURES: StructureRow[] = []
const NO_ASSIGNMENTS: AssignmentRow[] = []

function pageOf<T>(rows: T[], page: number, size: number) {
  return rows.slice((page - 1) * size, page * size)
}

export function SalaryAssignmentWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const [employee, setEmployee] = useState<AppComboboxOption | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)

  // The list comes whole from the API (at most 2 000) and is paged here.
  const assignmentKey = organizationId ? JSON.stringify([organizationId, employee?.value ?? "", refreshVersion]) : null
  const { data: assignments, loading } = useHrLoad<AssignmentRow[]>(
    assignmentKey,
    () => hrRequest<AssignmentRow[]>(context(), BASE, { query: { employeeId: employee?.value } }),
    NO_ASSIGNMENTS,
    (caught) => handleError(caught, "Unable to load the salary assignments."),
  )
  // The dialog's picker: the active structures (Read on this menu is enough).
  const structureKey = organizationId ? JSON.stringify([organizationId, refreshVersion]) : null
  const { data: structures } = useHrLoad<StructureRow[]>(
    structureKey,
    () => hrRequest<StructureRow[]>(context(), `${BASE}/structure-options`),
    NO_STRUCTURES,
    (caught) => handleError(caught, "Unable to load the salary structures."),
  )

  const loadEmployees = useCallback(
    (params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- dialog: assign, then (R32) the saved assignment ---
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<AssignmentFormValues>(emptyAssignmentValues)
  const [saved, setSaved] = useState<AssignmentRow | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  function openAssign() {
    setValues(emptyAssignmentValues())
    setSaved(null)
    setError("")
    setOpen(true)
  }

  async function submit() {
    const body = assignmentPayload(values)
    if (typeof body === "string") {
      setError(body)
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const row = await hrRequest<AssignmentRow>(context(), BASE, { method: "POST", body: JSON.stringify(body) })
      toast.success("Salary assigned successfully.")
      triggerRefresh()
      setSaved(row)
    } catch (caught) {
      setError(handleError(caught, "Unable to assign the salary.", false))
    } finally {
      setSubmitting(false)
    }
  }

  // --- delete (hard: the API has no soft delete for assignments) ---
  const [deleteTarget, setDeleteTarget] = useState<AssignmentRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  async function remove() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await hrRequest(context(), `${BASE}/${deleteTarget.id}`, { method: "DELETE" })
      toast.success("Salary assignment deleted.")
      setDeleteTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to delete the salary assignment.")
    } finally {
      setDeleting(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(assignments.length / limit))
  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Salary Assignment"
        description="কর্মীকে তারিখ অনুযায়ী বেতন কাঠামো আর মূল বেতন দিন; বদলাতে নতুন তারিখ থেকে নতুন অ্যাসাইনমেন্ট দিন।"
        badges={[
          { label: `${assignments.length} assignments`, variant: "secondary" },
          { label: `${structures.length} active structures` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={openAssign}
        createLabel="Assign salary"
      />
      <SalaryAssignmentsSection
        data={pageOf(assignments, Math.min(page, totalPages), limit)}
        loading={loading}
        page={Math.min(page, totalPages)}
        totalPages={totalPages}
        limit={limit}
        employee={employee}
        loadEmployees={loadEmployees}
        onEmployeeChange={(next) => {
          setEmployee(next)
          setPage(1)
        }}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onDelete={setDeleteTarget}
      />
      <SalaryAssignmentDialog
        open={open}
        values={values}
        saved={saved}
        structures={structures}
        submitting={submitting}
        error={error}
        loadEmployees={loadEmployees}
        onOpenChange={setOpen}
        onValuesChange={setValues}
        onSubmit={submit}
      />
      <HrConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete salary assignment?"
        description={`${deleteTarget?.employeeName || deleteTarget?.employeeCode || "এই কর্মী"}-এর ${deleteTarget?.structureCode ?? ""} v${deleteTarget?.structureVersion ?? ""} অ্যাসাইনমেন্ট স্থায়ীভাবে মুছে যাবে। কোনো হিসাব করা পে-রোল এটি ব্যবহার করলে মোছা যাবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleting}
        onOpenChange={(next) => (next ? null : setDeleteTarget(null))}
        onConfirm={remove}
      />
    </HrWorkspaceLayout>
  )
}
