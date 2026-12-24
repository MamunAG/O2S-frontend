"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { readSelectedCompanyId } from "@/lib/company-selection"

import { PayrollActionDialog, type PayrollActionValues } from "./component/payroll-action-dialog"
import { PayrollDetailsDialog } from "./component/payroll-details-dialog"
import { PayrollEntryForm } from "./component/payroll-entry-form"
import { ClosedRunsSection, PayrollRunsSection } from "./component/payroll-runs-section"
import {
  ACTION_LABELS,
  EMPTY_PAYROLL_FILTERS,
  EMPTY_PAYROLL_VALUES,
  REASON_ACTIONS,
  day,
  payrollPayload,
  type PayrollAction,
  type PayrollFilters,
  type PayrollFormValues,
} from "./payroll.types"
import type { PayrollEmployeeRecord, PayrollRunRecord, PayrollScopeOptions, StatutoryRuleRecord } from "../operations/operations.types"
import { hrDownload, hrRequest, saveBlob } from "../shared/hr-api"
import { loadCompanyOptions, loadPayGroupOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import type { HrOption, HrPaginatedResponse } from "../shared/hr.types"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

type Page<T> = HrPaginatedResponse<T>
const EMPTY_PAGE: Page<PayrollRunRecord> = { items: [], meta: { total: 0, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false } }
const NO_RULE_PACKS: HrOption[] = []
const CLOSED_PAGE_SIZE = 5
const DETAIL_PAGE_SIZE = 100

export function PayrollWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)

  // --- the runs of the company selected in the top bar (the API reads it from x-company-id) ---
  const [filters, setFilters] = useState<PayrollFilters>(EMPTY_PAYROLL_FILTERS)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [closedPage, setClosedPage] = useState(1)
  const listQuery = { page, limit, search: filters.search, status: filters.status, excludeReversed: "true" }
  const { data: runs, loading } = useHrLoad<Page<PayrollRunRecord>>(
    organizationId ? JSON.stringify(["runs", organizationId, listQuery, refreshVersion]) : null,
    () => hrRequest<Page<PayrollRunRecord>>(context(), "/api/v1/hr/payroll-runs", { query: listQuery }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load payroll runs."),
  )
  const { data: closed, loading: closedLoading } = useHrLoad<Page<PayrollRunRecord>>(
    organizationId ? JSON.stringify(["closed", organizationId, closedPage, refreshVersion]) : null,
    () =>
      hrRequest<Page<PayrollRunRecord>>(context(), "/api/v1/hr/payroll-runs", {
        query: { page: closedPage, limit: CLOSED_PAGE_SIZE, closedOnly: "true" },
      }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load the reversed and cancelled payroll runs."),
  )

  // --- lookups for the create dialog: approved statutory rule packs, companies and active pay groups ---
  const { data: rulePacks } = useHrLoad<HrOption[]>(
    organizationId ? JSON.stringify(["rule-packs", organizationId, refreshVersion]) : null,
    async () =>
      (await hrRequest<StatutoryRuleRecord[]>(context(), "/api/v1/hr/statutory-rules"))
        .filter((item) => item.reviewStatus === "APPROVED")
        .map((item) => ({ value: item.id, label: `${item.code} · ${item.name} v${item.version}` })),
    NO_RULE_PACKS,
    (caught) => handleError(caught, "Unable to load the rule packs."),
  )
  const loadCompanies = useCallback(
    (params: AppComboboxLoadParams) => loadCompanyOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  const loadPayGroups = useCallback(
    (params: AppComboboxLoadParams) => loadPayGroupOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- create (R32: the dialog then shows the new run) ---
  const [dialogOpen, setDialogOpen] = useState(false)
  const [values, setValues] = useState<PayrollFormValues>(EMPTY_PAYROLL_VALUES)
  const [created, setCreated] = useState<PayrollRunRecord | null>(null)
  const [companyLocked, setCompanyLocked] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  async function openCreate() {
    const companyId = readSelectedCompanyId(organizationId) ?? ""
    setValues({ ...EMPTY_PAYROLL_VALUES, company: companyId ? { value: companyId, label: "Selected company" } : null })
    setCompanyLocked(Boolean(companyId))
    setCreated(null)
    setError("")
    setDialogOpen(true)
    if (!companyId) return
    // the top bar's company by name
    try {
      const result = await loadCompanies({ query: "", page: 1, limit: 100 })
      const items = Array.isArray(result) ? result : result.items
      const company = items.find((item) => item.value === companyId)
      if (company) setValues((current) => (current.company?.value === companyId ? { ...current, company } : current))
    } catch {
      // the id stays; the label is only a label
    }
  }

  // Who can be paid depends on the period and the run type too: someone who left stays until their last day, a final
  // settlement pays only them, and a bonus may go to anyone.
  const scopeQuery = {
    companyId: values.company?.value ?? "",
    payGroupId: values.payGroup?.value ?? "",
    runType: values.runType,
    periodStart: values.periodStart && values.periodEnd ? values.periodStart : undefined,
    periodEnd: values.periodStart && values.periodEnd ? values.periodEnd : undefined,
  }
  const scopeKey = dialogOpen && !created && scopeQuery.companyId && scopeQuery.payGroupId ? JSON.stringify(["scope", scopeQuery]) : null
  const { data: scopeOptions, loading: scopeLoading } = useHrLoad<PayrollScopeOptions | null>(
    scopeKey,
    () =>
      hrRequest<PayrollScopeOptions>(context(), "/api/v1/hr/payroll-runs/scope-options", {
        query: scopeQuery,
      }),
    null,
    (caught) => handleError(caught, "Unable to load the employees of this company and pay group."),
  )

  function changeValue<K extends keyof PayrollFormValues>(name: K, value: PayrollFormValues[K]) {
    setValues((current) => {
      const next = { ...current, [name]: value }
      // a different company, pay group or mode: the scope picked from the old one no longer applies
      if (name === "company" || name === "payGroup" || name === "processingMode")
        Object.assign(next, { employeeId: "", departmentId: "", designationId: "", sectionName: "" })
      if (name === "processingMode") next.includeAllEligible = value === "BULK"
      if (name === "includeAllEligible" && value === true) Object.assign(next, { departmentId: "", designationId: "", sectionName: "" })
      return next
    })
  }

  async function submit() {
    const body = payrollPayload(values, scopeKey ? (scopeOptions?.employees ?? []) : [])
    if (typeof body === "string") {
      setError(body)
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const run = await hrRequest<PayrollRunRecord>(context(), "/api/v1/hr/payroll-runs", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify(body),
      })
      toast.success("Payroll run created.")
      setCreated(run)
      triggerRefresh()
    } catch (caught) {
      setError(handleError(caught, "Unable to create the payroll run.", false))
    } finally {
      setSubmitting(false)
    }
  }

  // --- status moves ---
  const [target, setTarget] = useState<PayrollRunRecord | null>(null)
  const [action, setAction] = useState<PayrollAction>("calculate")
  const [actionValues, setActionValues] = useState<PayrollActionValues>({ comment: "", paidStatus: "PAID" })
  const [actionError, setActionError] = useState("")
  const [acting, setActing] = useState(false)
  const openAction = useCallback((run: PayrollRunRecord, next: PayrollAction) => {
    setTarget(run)
    setAction(next)
    setActionValues({ comment: "", paidStatus: run.paidStatus || "PAID" })
    setActionError("")
  }, [])

  async function runAction() {
    if (!target) return
    if (REASON_ACTIONS.includes(action) && !actionValues.comment.trim()) {
      setActionError(action === "cancel" ? "Give the reason for cancelling the run." : "Give the reason for sending the run back.")
      return
    }
    setActing(true)
    setActionError("")
    try {
      let result: PayrollRunRecord | null = null
      if (action === "paid") {
        await hrRequest(context(), `/api/v1/hr/payroll-runs/${target.id}/paid-status/${actionValues.paidStatus}`, { method: "POST" })
      } else {
        result = await hrRequest<PayrollRunRecord>(context(), `/api/v1/hr/payroll-runs/${target.id}/${action}`, {
          method: "POST",
          headers: action === "calculate" || action === "reverse" ? { "Idempotency-Key": crypto.randomUUID() } : undefined,
          body: JSON.stringify({ rowVersion: target.rowVersion ?? 1, comment: actionValues.comment.trim() || undefined }),
        })
      }
      const failed = action === "calculate" ? (result?.totals?.failed ?? 0) : 0
      const skipped = action === "calculate" ? (result?.snapshotMetadata?.skipped?.length ?? 0) : 0
      if (failed) toast.error(`${failed} employee(s) could not be calculated. Open the salary details for the reasons, correct them, then calculate again.`)
      else toast.success(action === "paid" ? "Paid status saved." : `${ACTION_LABELS[action]}: done.`)
      if (skipped) toast.warning(`${skipped} employee(s) are left out of this run. The salary details name them and why.`)
      setTarget(null)
      triggerRefresh()
    } catch (caught) {
      setActionError(handleError(caught, "Unable to change the payroll run.", false))
    } finally {
      setActing(false)
    }
  }

  // --- salary details ---
  const [detailRun, setDetailRun] = useState<PayrollRunRecord | null>(null)
  const [detailEmployees, setDetailEmployees] = useState<PayrollEmployeeRecord[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState("")
  const [detailPage, setDetailPage] = useState({ page: 1, total: 0, hasNextPage: false, loading: false })
  const loadDetailPage = useCallback(
    (id: string, next: number) =>
      hrRequest<Page<PayrollEmployeeRecord>>(context(), `/api/v1/hr/payroll-runs/${id}/details`, { query: { page: next, limit: DETAIL_PAGE_SIZE } }),
    [context],
  )
  const showDetails = useCallback(
    async (run: PayrollRunRecord) => {
      setDetailRun(run)
      setDetailEmployees([])
      setDetailError("")
      setDetailLoading(true)
      try {
        const [fresh, details] = await Promise.all([
          hrRequest<PayrollRunRecord>(context(), `/api/v1/hr/payroll-runs/${run.id}`),
          loadDetailPage(run.id, 1),
        ])
        setDetailRun(fresh)
        setDetailEmployees(details.items)
        setDetailPage({ page: 1, total: details.meta.total, hasNextPage: details.meta.hasNextPage, loading: false })
      } catch (caught) {
        setDetailError(handleError(caught, "Unable to load the salary details.", false))
      } finally {
        setDetailLoading(false)
      }
    },
    [context, handleError, loadDetailPage],
  )
  // R20: the API's .xlsx of the whole sheet, every employee (not only the ones loaded in the dialog).
  const [exportingSheet, setExportingSheet] = useState(false)
  async function exportSheet() {
    if (!detailRun) return
    setExportingSheet(true)
    try {
      const blob = await hrDownload(context(), `/api/v1/hr/payroll-runs/${detailRun.id}/details/export`)
      saveBlob(blob, `salary-sheet-${day(detailRun.periodStart)}-to-${day(detailRun.periodEnd)}.xlsx`)
      toast.success("Salary sheet downloaded.")
    } catch (caught) {
      handleError(caught, "Unable to export the salary sheet.")
    } finally {
      setExportingSheet(false)
    }
  }

  async function showMoreEmployees() {
    if (!detailRun) return
    const next = detailPage.page + 1
    setDetailPage((current) => ({ ...current, loading: true }))
    try {
      const details = await loadDetailPage(detailRun.id, next)
      setDetailEmployees((current) => [...current, ...details.items])
      setDetailPage({ page: next, total: details.meta.total, hasNextPage: details.meta.hasNextPage, loading: false })
    } catch (caught) {
      setDetailError(handleError(caught, "Unable to load more employees.", false))
      setDetailPage((current) => ({ ...current, loading: false }))
    }
  }

  const lockedOnPage = useMemo(() => runs.items.filter((run) => run.status === "LOCKED").length, [runs])

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Salary Processing"
        description="বেতনের রান তৈরি, হিসাব, পর্যালোচনা, অনুমোদন, লক আর পরিশোধ — নির্বাচিত কোম্পানির।"
        badges={[
          { label: `${runs.meta.total} run${runs.meta.total === 1 ? "" : "s"}`, variant: "secondary" },
          { label: `${lockedOnPage} locked` },
          { label: `${closed.meta.total} reversed or cancelled` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={() => void openCreate()}
        createLabel="New payroll run"
      />
      <PayrollRunsSection
        data={runs.items}
        loading={loading}
        page={page}
        totalPages={Math.max(1, runs.meta.totalPages)}
        limit={limit}
        filters={filters}
        onFilterChange={(next) => {
          setFilters(next)
          setPage(1)
        }}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onView={showDetails}
        onAction={openAction}
      />
      <ClosedRunsSection
        data={closed.items}
        total={closed.meta.total}
        loading={closedLoading}
        page={closedPage}
        totalPages={Math.max(1, closed.meta.totalPages)}
        onPageChange={setClosedPage}
        onView={showDetails}
      />
      <PayrollEntryForm
        open={dialogOpen}
        values={values}
        created={created}
        companyLocked={companyLocked}
        rulePacks={rulePacks}
        scopeOptions={scopeKey ? scopeOptions : null}
        scopeLoading={Boolean(scopeKey) && scopeLoading}
        submitting={submitting}
        error={error}
        loadCompanies={loadCompanies}
        loadPayGroups={loadPayGroups}
        onOpenChange={setDialogOpen}
        onChange={changeValue}
        onSubmit={() => void submit()}
      />
      <PayrollActionDialog
        open={Boolean(target)}
        action={action}
        values={actionValues}
        submitting={acting}
        error={actionError}
        onOpenChange={(next) => {
          if (!next) setTarget(null)
        }}
        onChange={(name, value) => setActionValues((current) => ({ ...current, [name]: String(value ?? "") }))}
        onSubmit={() => void runAction()}
      />
      <PayrollDetailsDialog
        open={Boolean(detailRun)}
        run={detailRun}
        employees={detailEmployees}
        loading={detailLoading}
        error={detailError}
        total={detailPage.total}
        hasMore={detailPage.hasNextPage}
        loadingMore={detailPage.loading}
        exporting={exportingSheet}
        onShowMore={() => void showMoreEmployees()}
        onExportExcel={() => void exportSheet()}
        onOpenChange={(next) => {
          if (!next) setDetailRun(null)
        }}
      />
    </HrWorkspaceLayout>
  )
}
