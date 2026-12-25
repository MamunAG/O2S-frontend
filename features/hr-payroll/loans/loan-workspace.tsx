"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { ActiveLoansSection } from "./component/active-loans-section"
import { ClosedLoansSection } from "./component/deleted-loans-section"
import { LoanEntryForm } from "./component/loan-entry-form"
import {
  CLOSED_LOAN_STATUSES,
  EMPTY_LOAN_FILTERS,
  EMPTY_LOAN_VALUES,
  loanPayload,
  type LoanFilters,
  type LoanFormValues,
  type LoanRow,
} from "./loan.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { loadEmployeeOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

const EMPTY: LoanRow[] = []
const CLOSED_PAGE_SIZE = 5

function pageOf<T>(rows: T[], page: number, size: number) {
  return rows.slice((page - 1) * size, page * size)
}

export function LoanWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const [filters, setFilters] = useState<LoanFilters>(EMPTY_LOAN_FILTERS)
  const [employeeFilter, setEmployeeFilter] = useState<AppComboboxOption | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [closedPage, setClosedPage] = useState(1)

  // The API answers every loan that matches (at most 2 000), newest first; the two lists are paged here.
  const key = organizationId ? JSON.stringify([organizationId, filters.search, filters.employeeId, refreshVersion]) : null
  const { data: loans, loading } = useHrLoad<LoanRow[]>(
    key,
    () => hrRequest<LoanRow[]>(context(), "/api/v1/hr/loans", { query: { search: filters.search, employeeId: filters.employeeId } }),
    EMPTY,
    (caught) => handleError(caught, "Unable to load loans."),
  )
  const open = useMemo(
    () => loans.filter((item) => !CLOSED_LOAN_STATUSES.includes(item.status) && (!filters.status || item.status === filters.status)),
    [filters.status, loans],
  )
  const closed = useMemo(() => loans.filter((item) => CLOSED_LOAN_STATUSES.includes(item.status)), [loans])

  const loadEmployees = useCallback(
    (params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- the dialog: create, then (R32) the saved loan with its schedule; View opens a loan the same way ---
  const [dialogOpen, setDialogOpen] = useState(false)
  const [values, setValues] = useState<LoanFormValues>(EMPTY_LOAN_VALUES)
  const [viewed, setViewed] = useState<LoanRow | null>(null)
  const [dialogLoading, setDialogLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  async function view(id: string) {
    setDialogLoading(true)
    try {
      setViewed(await hrRequest<LoanRow>(context(), `/api/v1/hr/loans/${id}`))
    } catch (caught) {
      setError(handleError(caught, "Unable to load the loan.", false))
    } finally {
      setDialogLoading(false)
    }
  }

  function openCreate() {
    setValues(EMPTY_LOAN_VALUES)
    setViewed(null)
    setError("")
    setDialogOpen(true)
  }

  function openView(row: LoanRow) {
    setViewed(row)
    setError("")
    setDialogOpen(true)
    void view(row.id)
  }

  async function submit() {
    const body = loanPayload(values)
    if (typeof body === "string") {
      setError(body)
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const saved = await hrRequest<LoanRow>(context(), "/api/v1/hr/loans", { method: "POST", body: JSON.stringify(body) })
      toast.success("Loan created successfully.")
      triggerRefresh()
      setViewed(saved)
      await view(saved.id)
    } catch (caught) {
      setError(handleError(caught, "Unable to create the loan.", false))
    } finally {
      setSubmitting(false)
    }
  }

  // --- status moves ---
  const [statusTarget, setStatusTarget] = useState<{ row: LoanRow; status: string; label: string } | null>(null)
  const [statusWorking, setStatusWorking] = useState(false)
  async function confirmStatus() {
    if (!statusTarget) return
    setStatusWorking(true)
    try {
      await hrRequest(context(), `/api/v1/hr/loans/${statusTarget.row.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: statusTarget.status, rowVersion: statusTarget.row.rowVersion ?? 0 }),
      })
      toast.success(`Loan ${statusTarget.row.loanNumber} is now ${statusTarget.status.toLowerCase()}.`)
      setStatusTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to change the loan's status.")
    } finally {
      setStatusWorking(false)
    }
  }

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Loan Management"
        description="কর্মীদের ঋণ দিন, বাকি অঙ্ক দেখুন আর বেতন থেকে কিস্তি কাটার অবস্থা নিয়ন্ত্রণ করুন।"
        badges={[
          { label: `${loans.length} total`, variant: "secondary" },
          { label: `${loans.length - closed.length} open` },
          { label: `${closed.length} closed` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={openCreate}
        createLabel="New loan"
      />
      <ActiveLoansSection
        data={pageOf(open, page, limit)}
        loading={loading}
        page={page}
        totalPages={Math.max(1, Math.ceil(open.length / limit))}
        limit={limit}
        filters={filters}
        employeeFilter={employeeFilter}
        loadEmployees={loadEmployees}
        onFilterChange={(next, employee) => {
          setFilters(next)
          if (employee !== undefined) setEmployeeFilter(employee)
          setPage(1)
          setClosedPage(1)
        }}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onView={openView}
        onStatus={(row, status, label) => setStatusTarget({ row, status, label })}
      />
      <ClosedLoansSection
        data={pageOf(closed, closedPage, CLOSED_PAGE_SIZE)}
        loading={loading}
        page={closedPage}
        totalPages={Math.max(1, Math.ceil(closed.length / CLOSED_PAGE_SIZE))}
        onPageChange={setClosedPage}
        onView={openView}
      />
      <LoanEntryForm
        open={dialogOpen}
        values={values}
        loan={viewed}
        loading={dialogLoading}
        submitting={submitting}
        error={error}
        loadEmployees={loadEmployees}
        onOpenChange={setDialogOpen}
        onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
        onSubmit={submit}
        onAddNew={openCreate}
      />
      <HrConfirmDialog
        open={Boolean(statusTarget)}
        title={`${statusTarget?.label ?? ""}?`}
        description={`ঋণ ${statusTarget?.row.loanNumber ?? ""}-এর অবস্থা ${statusTarget?.row.status ?? ""} থেকে ${statusTarget?.status ?? ""} হবে।`}
        confirmLabel={statusTarget?.label ?? "Confirm"}
        destructive={statusTarget?.status === "CANCELLED"}
        working={statusWorking}
        onOpenChange={(next) => (next ? null : setStatusTarget(null))}
        onConfirm={confirmStatus}
      />
    </HrWorkspaceLayout>
  )
}
