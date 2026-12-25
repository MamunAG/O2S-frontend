"use client"

import { useCallback, useState } from "react"
import { Users } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"
import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { PayGroupAssignmentDialog } from "./component/pay-group-assignment-dialog"
import { PayGroupAssignmentsSection } from "./component/pay-group-assignments-section"
import { PayGroupBulkDialog } from "./component/pay-group-bulk-dialog"
import {
  DEFAULT_PAY_GROUP_FILTERS,
  emptyPayGroupValues,
  payGroupPayload,
  payGroupPeriod,
  payGroupValuesOf,
  type PayGroupAssignmentMode,
  type PayGroupAssignmentRow,
  type PayGroupAssignmentValues,
} from "./pay-group-assignment.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { loadDepartmentOptions, loadEmployeeOptions, loadPayGroupOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import type { HrPaginatedResponse } from "../shared/hr.types"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

const BASE = "/api/v1/hr/pay-group-assignment"
const EMPTY: HrPaginatedResponse<PayGroupAssignmentRow> = {
  items: [],
  meta: { total: 0, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
}

export function PayGroupAssignmentWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const [filters, setFilters] = useState(DEFAULT_PAY_GROUP_FILTERS)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)

  const query = {
    page,
    limit,
    employeeId: filters.employee?.value,
    payGroupId: filters.payGroup?.value,
    departmentId: filters.department?.value,
    status: filters.status,
  }
  const { data: list, loading } = useHrLoad<HrPaginatedResponse<PayGroupAssignmentRow>>(
    organizationId ? JSON.stringify([organizationId, query, refreshVersion]) : null,
    () => hrRequest<HrPaginatedResponse<PayGroupAssignmentRow>>(context(), BASE, { query }),
    EMPTY,
    (caught) => handleError(caught, "Unable to load the pay group assignments."),
  )

  const loadEmployees = useCallback((params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params), [apiUrl, organizationId])
  const loadPayGroups = useCallback((params: AppComboboxLoadParams) => loadPayGroupOptions({ apiUrl, organizationId }, params), [apiUrl, organizationId])
  const loadDepartments = useCallback((params: AppComboboxLoadParams) => loadDepartmentOptions({ apiUrl, organizationId }, params), [apiUrl, organizationId])

  // --- dialog: assign (a first pay group or a change) or edit; after Save the saved row, read only, with Add New | Edit (R32) ---
  const [open, setOpen] = useState(false)
  const [viewing, setViewing] = useState(false)
  const [mode, setMode] = useState<PayGroupAssignmentMode>("assign")
  const [current, setCurrent] = useState<PayGroupAssignmentRow | null>(null)
  const [values, setValues] = useState<PayGroupAssignmentValues>(emptyPayGroupValues)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  function openAssign(row: PayGroupAssignmentRow | null) {
    setViewing(false)
    setMode("assign")
    setCurrent(row)
    setValues(emptyPayGroupValues(row ?? undefined))
    setError("")
    setOpen(true)
  }

  // The record by id says until when payroll was made since it started (`paidUntil`).
  async function openEdit(row: PayGroupAssignmentRow) {
    try {
      const fresh = await hrRequest<PayGroupAssignmentRow>(context(), `${BASE}/${row.id}`)
      setViewing(false)
      setMode("edit")
      setCurrent(fresh)
      setValues(payGroupValuesOf(fresh))
      setError("")
      setOpen(true)
    } catch (caught) {
      handleError(caught, "Unable to load the pay group assignment.")
    }
  }

  async function submit() {
    const editing = mode === "edit" ? current : null
    const body = payGroupPayload(values, Boolean(editing) && !editing?.effectiveFrom)
    if (typeof body === "string") {
      setError(body)
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const row = await hrRequest<PayGroupAssignmentRow>(context(), editing ? `${BASE}/${editing.id}` : BASE, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(body),
      })
      toast.success(editing ? "Pay group assignment updated." : "Pay group assigned successfully.")
      triggerRefresh()
      // read back by id: it says until when payroll was made, which decides what Edit may change
      const fresh = await hrRequest<PayGroupAssignmentRow>(context(), `${BASE}/${row.id}`).catch(() => row)
      setViewing(true)
      setMode("edit")
      setCurrent(fresh)
      setValues(payGroupValuesOf(fresh))
    } catch (caught) {
      setError(handleError(caught, "Unable to save the pay group.", false))
    } finally {
      setSubmitting(false)
    }
  }

  const [bulkOpen, setBulkOpen] = useState(false)

  // --- delete (hard: the API has no soft delete for assignments) ---
  const [deleteTarget, setDeleteTarget] = useState<PayGroupAssignmentRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  async function remove() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await hrRequest(context(), `${BASE}/${deleteTarget.id}`, { method: "DELETE" })
      toast.success("Pay group assignment deleted.")
      setDeleteTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to delete the pay group assignment.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Pay Group Assignment"
        description="কোন কর্মী কোন তারিখ থেকে কোন পে গ্রুপে থাকবেন তা একজন একজন করে বা একসাথে অনেকজনের জন্য দিন।"
        badges={[{ label: `${list.meta.total} assignments`, variant: "secondary" }]}
        onRefresh={triggerRefresh}
        actions={
          <AppActionButton icon={<Users />} disabled={!organizationId} onClick={() => setBulkOpen(true)}>
            Bulk assign
          </AppActionButton>
        }
        onCreate={() => openAssign(null)}
        createLabel="Assign pay group"
      />
      <PayGroupAssignmentsSection
        data={list.items}
        meta={list.meta}
        loading={loading}
        page={page}
        limit={limit}
        filters={filters}
        loadEmployees={loadEmployees}
        loadPayGroups={loadPayGroups}
        loadDepartments={loadDepartments}
        onFilterChange={(next) => {
          setFilters(next)
          setPage(1)
        }}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onChangeGroup={openAssign}
        onEdit={(row) => void openEdit(row)}
        onDelete={setDeleteTarget}
      />
      <PayGroupAssignmentDialog
        open={open}
        mode={mode}
        current={current}
        values={values}
        submitting={submitting}
        error={error}
        loadEmployees={loadEmployees}
        loadPayGroups={loadPayGroups}
        onOpenChange={setOpen}
        onValuesChange={setValues}
        onSubmit={() => void submit()}
        view={
          viewing
            ? {
                onAddNew: () => openAssign(null),
                onEdit: () => {
                  setError("")
                  setViewing(false)
                },
              }
            : undefined
        }
      />
      {bulkOpen ? (
        <PayGroupBulkDialog
          apiUrl={apiUrl}
          organizationId={organizationId}
          context={context}
          handleError={handleError}
          loadPayGroups={loadPayGroups}
          onClose={() => setBulkOpen(false)}
          onSaved={() => {
            setBulkOpen(false)
            triggerRefresh()
          }}
        />
      ) : null}
      <HrConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete pay group assignment?"
        description={`${deleteTarget?.employeeName || deleteTarget?.employeeCode || "এই কর্মী"}-এর ${deleteTarget?.payGroupName ?? "No pay group"} (${payGroupPeriod(deleteTarget?.effectiveFrom, deleteTarget?.effectiveTo)}) স্থায়ীভাবে মুছে যাবে, আর তার আগের পে গ্রুপ চলতে থাকবে; আগেরটি না থাকলে কর্মীর কোনো পে গ্রুপ থাকবে না। এর মধ্যে পে-রোল হয়ে থাকলে মোছা যাবে না।`}
        confirmLabel="Delete"
        destructive
        working={deleting}
        onOpenChange={(next) => (next ? null : setDeleteTarget(null))}
        onConfirm={remove}
      />
    </HrWorkspaceLayout>
  )
}
