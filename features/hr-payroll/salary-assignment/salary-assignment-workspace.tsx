"use client"

import { useCallback, useState } from "react"
import { Users } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"
import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { SalaryAssignmentDialog } from "./component/salary-assignment-dialog"
import { SalaryAssignmentsSection } from "./component/salary-assignments-section"
import { SalaryBulkDialog } from "./component/salary-bulk-dialog"
import {
  assignmentPayload,
  assignmentValuesOf,
  emptyAssignmentValues,
  type AssignmentFormValues,
  type AssignmentMode,
  type AssignmentRow,
  type StructureRow,
} from "../salary-structure/salary-structure.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { loadEmployeeOptions, loadSalaryStructureOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

// Menu "Salary Assignment" (split from Salary Structure): its own routes under /hr/salary-assignment.
const BASE = "/api/v1/hr/salary-assignment"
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
  // The header's count of active structures; the dialogs' picker loads its own (`loadStructures`).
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

  const loadStructures = useCallback(
    (params: AppComboboxLoadParams) => loadSalaryStructureOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- dialog: assign, edit or revise; after Save the saved one, read only, with Add New | Edit (R32) ---
  const [open, setOpen] = useState(false)
  const [viewing, setViewing] = useState(false)
  const [mode, setMode] = useState<AssignmentMode>("assign")
  const [current, setCurrent] = useState<AssignmentRow | null>(null)
  const [values, setValues] = useState<AssignmentFormValues>(emptyAssignmentValues)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  function openAssign() {
    setViewing(false)
    setMode("assign")
    setCurrent(null)
    setValues(emptyAssignmentValues())
    setError("")
    setOpen(true)
  }

  // The record by id says until when a payroll paid it (`paidUntil`): what may change, and when a raise can start.
  async function openRow(row: AssignmentRow, next: "edit" | "revise") {
    try {
      const fresh = await hrRequest<AssignmentRow>(context(), `${BASE}/${row.id}`)
      setViewing(false)
      setMode(next)
      setCurrent(fresh)
      setValues(assignmentValuesOf(fresh, next))
      setError("")
      setOpen(true)
    } catch (caught) {
      handleError(caught, "Unable to load the salary assignment.")
    }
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
      const path = mode === "assign" || !current ? BASE : mode === "revise" ? `${BASE}/${current.id}/revise` : `${BASE}/${current.id}`
      const row = await hrRequest<AssignmentRow>(context(), path, { method: mode === "edit" ? "PUT" : "POST", body: JSON.stringify(body) })
      toast.success(mode === "assign" ? "Salary assigned successfully." : mode === "revise" ? "Salary revised. The previous one ends the day before." : "Salary assignment updated.")
      triggerRefresh()
      // read back by id: it says until when a payroll paid it, which decides what Edit may change
      const fresh = await hrRequest<AssignmentRow>(context(), `${BASE}/${row.id}`).catch(() => row)
      setViewing(true)
      setMode("edit")
      setCurrent(fresh)
      setValues(assignmentValuesOf(fresh, "edit"))
    } catch (caught) {
      setError(handleError(caught, "Unable to save the salary.", false))
    } finally {
      setSubmitting(false)
    }
  }

  const [bulkOpen, setBulkOpen] = useState(false)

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
        description="কর্মীকে তারিখ অনুযায়ী বেতন কাঠামো আর মূল বেতন দিন; বেতন বাড়লে সারির মেনু থেকে Revise salary দিন।"
        badges={[
          { label: `${assignments.length} assignments`, variant: "secondary" },
          { label: `${structures.length} active structures` },
        ]}
        onRefresh={triggerRefresh}
        actions={
          <AppActionButton icon={<Users />} disabled={!organizationId} onClick={() => setBulkOpen(true)}>
            Bulk assign
          </AppActionButton>
        }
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
        onRevise={(row) => void openRow(row, "revise")}
        onEdit={(row) => void openRow(row, "edit")}
        onDelete={setDeleteTarget}
      />
      <SalaryAssignmentDialog
        open={open}
        mode={mode}
        current={current}
        values={values}
        submitting={submitting}
        error={error}
        loadEmployees={loadEmployees}
        loadStructures={loadStructures}
        onOpenChange={setOpen}
        onValuesChange={setValues}
        onSubmit={submit}
        view={
          viewing
            ? {
                onAddNew: openAssign,
                onEdit: () => {
                  setError("")
                  setViewing(false)
                },
              }
            : undefined
        }
      />
      {bulkOpen ? (
        <SalaryBulkDialog
          apiUrl={apiUrl}
          organizationId={organizationId}
          loadStructures={loadStructures}
          context={context}
          handleError={handleError}
          onClose={() => setBulkOpen(false)}
          onSaved={() => {
            setBulkOpen(false)
            triggerRefresh()
          }}
        />
      ) : null}
      <HrConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete salary assignment?"
        description={`${deleteTarget?.employeeName || deleteTarget?.employeeCode || "এই কর্মী"}-এর ${deleteTarget?.structureCode ?? ""} v${deleteTarget?.structureVersion ?? ""} অ্যাসাইনমেন্ট স্থায়ীভাবে মুছে যাবে। পর্যালোচনায় থাকা, অনুমোদিত বা লক করা পে-রোল এটি ব্যবহার করলে মোছা যাবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleting}
        onOpenChange={(next) => (next ? null : setDeleteTarget(null))}
        onConfirm={remove}
      />
    </HrWorkspaceLayout>
  )
}
