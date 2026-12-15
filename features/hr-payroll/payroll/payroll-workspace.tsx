"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { readSelectedFactoryId } from "@/lib/factory-selection"

import { PayrollActionDialog, type PayrollActionValues } from "./component/payroll-action-dialog"
import { PayrollDetailsDialog } from "./component/payroll-details-dialog"
import { PayrollEntryForm } from "./component/payroll-entry-form"
import { PayrollRunsSection, ReversedRunsSection } from "./component/payroll-runs-section"
import {
  ACTION_LABELS,
  EMPTY_PAYROLL_FILTERS,
  EMPTY_PAYROLL_VALUES,
  payrollPayload,
  type PayrollAction,
  type PayrollFilters,
  type PayrollFormValues,
} from "./payroll.types"
import type { PayrollEmployeeRecord, PayrollRunRecord, PayrollScopeOptions, StatutoryRuleRecord } from "../operations/operations.types"
import { hrRequest } from "../shared/hr-api"
import { loadFactoryOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import type { HrOption, HrPaginatedResponse } from "../shared/hr.types"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

type Page<T> = HrPaginatedResponse<T>
type Lookups = { payGroups: HrOption[]; rulePacks: HrOption[] }
const EMPTY_PAGE: Page<PayrollRunRecord> = { items: [], meta: { total: 0, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false } }
const EMPTY_LOOKUPS: Lookups = { payGroups: [], rulePacks: [] }
const REVERSED_PAGE_SIZE = 5

export function PayrollWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)

  // --- the runs of the factory selected in the top bar (the API reads it from x-factory-id) ---
  const [filters, setFilters] = useState<PayrollFilters>(EMPTY_PAYROLL_FILTERS)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [reversedPage, setReversedPage] = useState(1)
  const listQuery = { page, limit, search: filters.search, status: filters.status, excludeReversed: "true" }
  const { data: runs, loading } = useHrLoad<Page<PayrollRunRecord>>(
    organizationId ? JSON.stringify(["runs", organizationId, listQuery, refreshVersion]) : null,
    () => hrRequest<Page<PayrollRunRecord>>(context(), "/api/v1/hr/payroll-runs", { query: listQuery }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load payroll runs."),
  )
  const { data: reversed, loading: reversedLoading } = useHrLoad<Page<PayrollRunRecord>>(
    organizationId ? JSON.stringify(["reversed", organizationId, reversedPage, refreshVersion]) : null,
    () =>
      hrRequest<Page<PayrollRunRecord>>(context(), "/api/v1/hr/payroll-runs", {
        query: { page: reversedPage, limit: REVERSED_PAGE_SIZE, status: "REVERSED" },
      }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load reversed payroll runs."),
  )

  // --- lookups for the create dialog: active pay groups and approved statutory rule packs ---
  const { data: lookups } = useHrLoad<Lookups>(
    organizationId ? JSON.stringify(["lookups", organizationId, refreshVersion]) : null,
    async () => {
      const [payGroups, rulePacks] = await Promise.all([
        hrRequest<{ items: Array<{ id: string; code?: string; name?: string }> }>(context(), "/api/v1/hr/master-data/pay-groups", {
          query: { page: 1, limit: 100, isActive: "true" },
        }),
        hrRequest<StatutoryRuleRecord[]>(context(), "/api/v1/hr/statutory-rules"),
      ])
      return {
        payGroups: (payGroups.items ?? []).map((item) => ({ value: item.id, label: [item.code, item.name].filter(Boolean).join(" · ") })),
        rulePacks: rulePacks
          .filter((item) => item.reviewStatus === "APPROVED")
          .map((item) => ({ value: item.id, label: `${item.code} · ${item.name} v${item.version}` })),
      }
    },
    EMPTY_LOOKUPS,
    (caught) => handleError(caught, "Unable to load pay groups and rule packs."),
  )
  const loadFactories = useCallback(
    (params: AppComboboxLoadParams) => loadFactoryOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- create (R32: the dialog then shows the new run) ---
  const [dialogOpen, setDialogOpen] = useState(false)
  const [values, setValues] = useState<PayrollFormValues>(EMPTY_PAYROLL_VALUES)
  const [created, setCreated] = useState<PayrollRunRecord | null>(null)
  const [factoryLocked, setFactoryLocked] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  async function openCreate() {
    const factoryId = readSelectedFactoryId(organizationId) ?? ""
    setValues({ ...EMPTY_PAYROLL_VALUES, factory: factoryId ? { value: factoryId, label: "Selected factory" } : null })
    setFactoryLocked(Boolean(factoryId))
    setCreated(null)
    setError("")
    setDialogOpen(true)
    if (!factoryId) return
    // the top bar's factory by name
    try {
      const result = await loadFactories({ query: "", page: 1, limit: 100 })
      const items = Array.isArray(result) ? result : result.items
      const factory = items.find((item) => item.value === factoryId)
      if (factory) setValues((current) => (current.factory?.value === factoryId ? { ...current, factory } : current))
    } catch {
      // the id stays; the label is only a label
    }
  }

  const scopeKey =
    dialogOpen && !created && values.factory && values.payGroupId ? JSON.stringify(["scope", values.factory.value, values.payGroupId]) : null
  const { data: scopeOptions, loading: scopeLoading } = useHrLoad<PayrollScopeOptions | null>(
    scopeKey,
    () =>
      hrRequest<PayrollScopeOptions>(context(), "/api/v1/hr/payroll-runs/scope-options", {
        query: { factoryId: values.factory?.value ?? "", payGroupId: values.payGroupId },
      }),
    null,
    (caught) => handleError(caught, "Unable to load the employees of this factory and pay group."),
  )

  function changeValue<K extends keyof PayrollFormValues>(name: K, value: PayrollFormValues[K]) {
    setValues((current) => {
      const next = { ...current, [name]: value }
      // a different factory, pay group or mode: the scope picked from the old one no longer applies
      if (name === "factory" || name === "payGroupId" || name === "processingMode")
        Object.assign(next, { employeeId: "", departmentId: "", designationId: "", sectionName: "" })
      if (name === "processingMode") next.includeAllEligible = value === "BULK"
      if (name === "includeAllEligible" && value === true) Object.assign(next, { departmentId: "", designationId: "", sectionName: "" })
      return next
    })
  }

  async function submit() {
    const body = payrollPayload(values)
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
    if (action === "reject" && !actionValues.comment.trim()) {
      setActionError("Give the reason for sending the run back.")
      return
    }
    setActing(true)
    setActionError("")
    try {
      if (action === "paid") {
        await hrRequest(context(), `/api/v1/hr/payroll-runs/${target.id}/paid-status/${actionValues.paidStatus}`, { method: "POST" })
      } else {
        await hrRequest(context(), `/api/v1/hr/payroll-runs/${target.id}/${action}`, {
          method: "POST",
          headers: action === "calculate" || action === "reverse" ? { "Idempotency-Key": crypto.randomUUID() } : undefined,
          body: JSON.stringify({ rowVersion: target.rowVersion ?? 1, comment: actionValues.comment.trim() || undefined }),
        })
      }
      toast.success(action === "paid" ? "Paid status saved." : `${ACTION_LABELS[action]}: done.`)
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
  const showDetails = useCallback(
    async (run: PayrollRunRecord) => {
      setDetailRun(run)
      setDetailEmployees([])
      setDetailError("")
      setDetailLoading(true)
      try {
        const [fresh, details] = await Promise.all([
          hrRequest<PayrollRunRecord>(context(), `/api/v1/hr/payroll-runs/${run.id}`),
          hrRequest<Page<PayrollEmployeeRecord>>(context(), `/api/v1/hr/payroll-runs/${run.id}/details`, { query: { page: 1, limit: 200 } }),
        ])
        setDetailRun(fresh)
        setDetailEmployees(details.items)
      } catch (caught) {
        setDetailError(handleError(caught, "Unable to load the salary details.", false))
      } finally {
        setDetailLoading(false)
      }
    },
    [context, handleError],
  )

  const lockedOnPage = useMemo(() => runs.items.filter((run) => run.status === "LOCKED").length, [runs])

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Salary Processing"
        description="বেতনের রান তৈরি, হিসাব, পর্যালোচনা, অনুমোদন, লক আর পরিশোধ — নির্বাচিত ফ্যাক্টরির।"
        badges={[
          { label: `${runs.meta.total} run${runs.meta.total === 1 ? "" : "s"}`, variant: "secondary" },
          { label: `${lockedOnPage} locked` },
          { label: `${reversed.meta.total} reversed` },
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
      <ReversedRunsSection
        data={reversed.items}
        total={reversed.meta.total}
        loading={reversedLoading}
        page={reversedPage}
        totalPages={Math.max(1, reversed.meta.totalPages)}
        onPageChange={setReversedPage}
        onView={showDetails}
      />
      <PayrollEntryForm
        open={dialogOpen}
        values={values}
        created={created}
        factoryLocked={factoryLocked}
        payGroups={lookups.payGroups}
        rulePacks={lookups.rulePacks}
        scopeOptions={scopeKey ? scopeOptions : null}
        scopeLoading={Boolean(scopeKey) && scopeLoading}
        submitting={submitting}
        error={error}
        loadFactories={loadFactories}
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
        onOpenChange={(next) => {
          if (!next) setDetailRun(null)
        }}
      />
    </HrWorkspaceLayout>
  )
}
