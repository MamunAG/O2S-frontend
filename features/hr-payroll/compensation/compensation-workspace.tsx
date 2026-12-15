"use client"

import { useCallback, useMemo, useState } from "react"
import { UserPlus } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { Button } from "@/components/ui/button"
import { ActiveCompensationSection } from "./component/active-compensation-section"
import { SalaryAssignmentDialog } from "./component/salary-assignment-dialog"
import { SalaryAssignmentsSection } from "./component/salary-assignments-section"
import { SalaryStructureDialog } from "./component/salary-structure-dialog"
import {
  assignmentPayload,
  emptyAssignmentValues,
  emptyStructureValues,
  newVersionValues,
  structurePayload,
  type AssignmentFormValues,
  type AssignmentRow,
  type StructureFormValues,
  type StructureRow,
} from "./compensation.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { loadEmployeeOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

const BASE = "/api/v1/hr/compensation"
const NO_STRUCTURES: StructureRow[] = []
const NO_ASSIGNMENTS: AssignmentRow[] = []
const ASSIGNMENT_PAGE_SIZE = 5

function pageOf<T>(rows: T[], page: number, size: number) {
  return rows.slice((page - 1) * size, page * size)
}

export function CompensationWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [assignmentEmployee, setAssignmentEmployee] = useState<AppComboboxOption | null>(null)
  const [assignmentPage, setAssignmentPage] = useState(1)

  // Both lists come whole from the API (structures: every version; assignments: at most 2 000) and are paged here.
  const structureKey = organizationId ? JSON.stringify([organizationId, refreshVersion]) : null
  const { data: structures, loading } = useHrLoad<StructureRow[]>(
    structureKey,
    () => hrRequest<StructureRow[]>(context(), `${BASE}/salary-structures`),
    NO_STRUCTURES,
    (caught) => handleError(caught, "Unable to load the salary structures."),
  )
  const assignmentKey = organizationId ? JSON.stringify([organizationId, assignmentEmployee?.value ?? "", refreshVersion]) : null
  const { data: assignments, loading: assignmentsLoading } = useHrLoad<AssignmentRow[]>(
    assignmentKey,
    () => hrRequest<AssignmentRow[]>(context(), `${BASE}/salary-assignments`, { query: { employeeId: assignmentEmployee?.value } }),
    NO_ASSIGNMENTS,
    (caught) => handleError(caught, "Unable to load the salary assignments."),
  )
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? structures.filter((item) => `${item.code} ${item.name}`.toLowerCase().includes(term)) : structures
  }, [search, structures])
  const activeCount = useMemo(() => structures.filter((item) => item.isActive).length, [structures])

  const loadEmployees = useCallback(
    (params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- structure dialog: create (or a new version), then (R32) the saved structure; View opens one the same way ---
  const [structureOpen, setStructureOpen] = useState(false)
  const [structureValues, setStructureValues] = useState<StructureFormValues>(emptyStructureValues)
  const [viewed, setViewed] = useState<StructureRow | null>(null)
  const [structureLoading, setStructureLoading] = useState(false)
  const [structureSubmitting, setStructureSubmitting] = useState(false)
  const [structureError, setStructureError] = useState("")

  async function loadStructure(id: string) {
    setStructureLoading(true)
    try {
      return await hrRequest<StructureRow>(context(), `${BASE}/salary-structures/${id}`)
    } catch (caught) {
      setStructureError(handleError(caught, "Unable to load the salary structure.", false))
      return null
    } finally {
      setStructureLoading(false)
    }
  }

  function openNewStructure() {
    setStructureValues(emptyStructureValues())
    setViewed(null)
    setStructureError("")
    setStructureOpen(true)
  }

  async function openView(row: StructureRow) {
    setViewed(row)
    setStructureError("")
    setStructureOpen(true)
    const full = await loadStructure(row.id)
    if (full) setViewed(full)
  }

  async function openNewVersion(row: StructureRow) {
    const full = await loadStructure(row.id)
    if (!full) return
    setStructureValues(newVersionValues(full))
    setViewed(null)
    setStructureError("")
    setStructureOpen(true)
  }

  async function submitStructure() {
    const body = structurePayload(structureValues)
    if (typeof body === "string") {
      setStructureError(body)
      return
    }
    setStructureSubmitting(true)
    setStructureError("")
    try {
      const saved = await hrRequest<StructureRow>(context(), `${BASE}/salary-structures`, { method: "POST", body: JSON.stringify(body) })
      toast.success(`Salary structure ${saved.code} v${saved.version} saved. Activate it to use it in payroll.`)
      triggerRefresh()
      setViewed(saved)
      const full = await loadStructure(saved.id)
      if (full) setViewed(full)
    } catch (caught) {
      setStructureError(handleError(caught, "Unable to save the salary structure.", false))
    } finally {
      setStructureSubmitting(false)
    }
  }

  // --- assignment dialog: assign, then (R32) the saved assignment ---
  const [assignmentOpen, setAssignmentOpen] = useState(false)
  const [assignmentValues, setAssignmentValues] = useState<AssignmentFormValues>(emptyAssignmentValues)
  const [savedAssignment, setSavedAssignment] = useState<AssignmentRow | null>(null)
  const [assignmentSubmitting, setAssignmentSubmitting] = useState(false)
  const [assignmentError, setAssignmentError] = useState("")

  function openAssign() {
    setAssignmentValues(emptyAssignmentValues())
    setSavedAssignment(null)
    setAssignmentError("")
    setAssignmentOpen(true)
  }

  async function submitAssignment() {
    const body = assignmentPayload(assignmentValues)
    if (typeof body === "string") {
      setAssignmentError(body)
      return
    }
    setAssignmentSubmitting(true)
    setAssignmentError("")
    try {
      const saved = await hrRequest<AssignmentRow>(context(), `${BASE}/salary-assignments`, { method: "POST", body: JSON.stringify(body) })
      toast.success("Salary assigned successfully.")
      triggerRefresh()
      setSavedAssignment(saved)
    } catch (caught) {
      setAssignmentError(handleError(caught, "Unable to assign the salary.", false))
    } finally {
      setAssignmentSubmitting(false)
    }
  }

  // --- activation ---
  const [activationTarget, setActivationTarget] = useState<StructureRow | null>(null)
  const [activating, setActivating] = useState(false)
  async function activate() {
    if (!activationTarget) return
    setActivating(true)
    try {
      await hrRequest(context(), `${BASE}/salary-structures/${activationTarget.id}/activate`, { method: "POST" })
      toast.success(`Salary structure ${activationTarget.code} v${activationTarget.version} activated.`)
      setActivationTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to activate the salary structure.")
    } finally {
      setActivating(false)
    }
  }

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Compensation Setup"
        description="ভার্সনসহ বেতন কাঠামো আর ফর্মুলা তৈরি করুন, তারপর তারিখ অনুযায়ী কর্মীদের বেতন দিন।"
        badges={[
          { label: `${structures.length} structures`, variant: "secondary" },
          { label: `${activeCount} active` },
          { label: `${assignments.length} assignments` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={openNewStructure}
        createLabel="New structure"
        actions={
          <Button variant="outline" size="sm" className="rounded-xl" onClick={openAssign}>
            <UserPlus />
            Assign salary
          </Button>
        }
      />
      <ActiveCompensationSection
        data={pageOf(filtered, page, limit)}
        loading={loading}
        page={page}
        totalPages={Math.max(1, Math.ceil(filtered.length / limit))}
        limit={limit}
        search={search}
        onSearchChange={setSearch}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onView={(row) => void openView(row)}
        onNewVersion={(row) => void openNewVersion(row)}
        onActivate={setActivationTarget}
      />
      <SalaryAssignmentsSection
        data={pageOf(assignments, assignmentPage, ASSIGNMENT_PAGE_SIZE)}
        count={assignments.length}
        loading={assignmentsLoading}
        page={assignmentPage}
        totalPages={Math.max(1, Math.ceil(assignments.length / ASSIGNMENT_PAGE_SIZE))}
        employee={assignmentEmployee}
        loadEmployees={loadEmployees}
        onEmployeeChange={(employee) => {
          setAssignmentEmployee(employee)
          setAssignmentPage(1)
        }}
        onPageChange={setAssignmentPage}
      />
      <SalaryStructureDialog
        open={structureOpen}
        values={structureValues}
        structure={viewed}
        loading={structureLoading}
        submitting={structureSubmitting}
        error={structureError}
        onOpenChange={setStructureOpen}
        onValuesChange={setStructureValues}
        onSubmit={submitStructure}
      />
      <SalaryAssignmentDialog
        open={assignmentOpen}
        values={assignmentValues}
        saved={savedAssignment}
        structures={structures}
        submitting={assignmentSubmitting}
        error={assignmentError}
        loadEmployees={loadEmployees}
        onOpenChange={setAssignmentOpen}
        onValuesChange={setAssignmentValues}
        onSubmit={submitAssignment}
      />
      <HrConfirmDialog
        open={Boolean(activationTarget)}
        title="Activate salary structure?"
        description={`${activationTarget?.code ?? ""} v${activationTarget?.version ?? ""} লক হবে আর পেরোলে ব্যবহার করা যাবে। এরপর এই ভার্সন বদলানো যাবে না।`}
        confirmLabel="Activate"
        working={activating}
        onOpenChange={(next) => (next ? null : setActivationTarget(null))}
        onConfirm={activate}
      />
    </HrWorkspaceLayout>
  )
}
