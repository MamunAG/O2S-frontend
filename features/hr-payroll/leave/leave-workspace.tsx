"use client"

import { usePathname, useRouter, useSearchParams } from "@/lib/navigation"
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react"
import { Scale } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import type { AppDataFilterField } from "@/components/app-data-filter-form"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { downloadAttachment, saveBlob, uploadFile } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { isGlobalAdmin, parseStoredAuthUser } from "@/lib/auth-session"
import { cn } from "@/lib/utils"

import { LeaveActionDialog, type LeaveActionValues } from "./component/leave-action-dialog"
import { LeaveAdjustmentDialog, type LeaveAdjustmentResult } from "./component/leave-adjustment-dialog"
import { LeaveDetailsDialog } from "./component/leave-details-dialog"
import { LeaveFormDialog } from "./component/leave-form-dialog"
import { LeaveLedgerSection, type LedgerFilters } from "./component/leave-ledger-section"
import { LeaveBalanceCards, LeaveCalendarView, LeaveConfigurationView, LeaveDashboardView } from "./component/leave-overview-views"
import { LeaveRequestsSection } from "./component/leave-requests-section"
import {
  EMPTY_LEAVE_FILTERS,
  EMPTY_LEAVE_FORM,
  LEAVE_VIEWS,
  durationOptions,
  employeeOf,
  isPartialDay,
  leaveFormOf,
  leavePayload,
  leaveTypeOptions,
  leaveViewOf,
  monthRange,
  todayIso,
  type LeaveAdjustmentValues,
  type LeaveFilters,
  type LeaveFormValues,
  type LeaveTypeRecord,
  type LeaveView,
} from "./leave.types"
import type {
  LeaveBalanceRecord,
  LeaveDashboard,
  LeaveLedgerRecord,
  LeavePreview,
  LeaveRequestRecord,
} from "../operations/operations.types"
import { hrRequest } from "../shared/hr-api"
import { loadEmployeeOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import type { HrPaginatedResponse } from "../shared/hr.types"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

type Page<T> = HrPaginatedResponse<T>
const EMPTY_PAGE = { items: [], meta: { total: 0, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false } }
const EMPTY_TYPES: LeaveTypeRecord[] = []
const EMPTY_BALANCES: LeaveBalanceRecord[] = []
const EMPTY_ACTION: LeaveActionValues = { decision: "APPROVED", comment: "" }
const LIST_PATHS: Partial<Record<LeaveView, string>> = {
  applications: "/api/v1/hr/leave/my-applications",
  approvals: "/api/v1/hr/leave/approval-inbox",
  administration: "/api/v1/hr/leave",
}
// The calendar's statuses: leave that is taken or may be.
const CALENDAR_STATUSES = ["APPROVED", "PENDING", "CANCELLATION_PENDING"]

function monthOptions() {
  const now = new Date()
  return Array.from({ length: 24 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 12 + index, 1)
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
    return { value, label: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }) }
  })
}

export function LeaveWorkspace({ apiUrl }: { apiUrl: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const view = leaveViewOf(searchParams.get("view"))
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  // Read once the organization is known (after mount), so the server render and the first client render agree.
  const isAdmin = useMemo(
    () => Boolean(organizationId) && isGlobalAdmin(parseStoredAuthUser(window.localStorage.getItem("auth_user"))),
    [organizationId],
  )

  // A leave notification (approved, rejected ...) reloads what is on screen.
  useEffect(() => {
    window.addEventListener("leave-notification", triggerRefresh)
    return () => window.removeEventListener("leave-notification", triggerRefresh)
  }, [triggerRefresh])

  function selectView(next: LeaveView, event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" })
    const params = new URLSearchParams(searchParams.toString())
    params.set("view", next)
    params.delete("apply")
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const loadEmployees = useCallback(
    (params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- lookups: leave types (with their settings, for the durations they allow) and the caller's dashboard ---
  const { data: leaveTypeRows } = useHrLoad<LeaveTypeRecord[]>(
    organizationId ? JSON.stringify(["types", organizationId, refreshVersion]) : null,
    async () =>
      (await hrRequest<{ items: LeaveTypeRecord[] }>(context(), "/api/v1/hr/master-data/leave-types", { query: { page: 1, limit: 100, isActive: "true" } }))
        .items ?? [],
    EMPTY_TYPES,
    (caught) => handleError(caught, "Unable to load the leave types."),
  )
  const leaveTypes = useMemo(() => leaveTypeOptions(leaveTypeRows), [leaveTypeRows])
  const { data: dashboard, loading: dashboardLoading } = useHrLoad<LeaveDashboard | null>(
    organizationId ? JSON.stringify(["dashboard", organizationId, refreshVersion]) : null,
    () => hrRequest<LeaveDashboard>(context(), "/api/v1/hr/leave/dashboard"),
    null,
    (caught) => handleError(caught, "Unable to load the leave dashboard."),
  )
  // Anyone but an admin works on the employee linked to their login (the API refuses another).
  const ownEmployee = useMemo<AppComboboxOption | null>(() => {
    const id = dashboard?.employeeId
    if (!id) return null
    const mine = dashboard.recentApplications.find((item) => item.employeeId === id)
    return { value: id, label: mine ? employeeOf(mine) : "My employee profile" }
  }, [dashboard])

  // --- the list views (My applications, Approval inbox, Administration) ---
  const [filters, setFilters] = useState<LeaveFilters>(EMPTY_LEAVE_FILTERS)
  const [employeeFilter, setEmployeeFilter] = useState<AppComboboxOption | null>(null)
  const [pageBy, setPageBy] = useState<Partial<Record<LeaveView, number>>>({})
  const [limit, setLimit] = useState(10)
  const page = pageBy[view] ?? 1
  const setPage = (next: number) => setPageBy((current) => ({ ...current, [view]: next }))
  const listPath = LIST_PATHS[view]
  const listQuery = useMemo(
    () => ({
      page,
      limit,
      search: filters.search,
      leaveTypeId: filters.leaveTypeId,
      fromDate: filters.fromDate,
      toDate: filters.toDate,
      status: view === "approvals" ? "" : filters.status,
      employeeId: view === "administration" ? filters.employeeId : "",
    }),
    [filters, limit, page, view],
  )
  const { data: list, loading: listLoading } = useHrLoad<Page<LeaveRequestRecord>>(
    organizationId && listPath ? JSON.stringify([listPath, organizationId, listQuery, refreshVersion]) : null,
    () => hrRequest<Page<LeaveRequestRecord>>(context(), listPath!, { query: listQuery }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load leave applications."),
  )

  // --- Balance: the balances and the ledger of one employee ---
  const thisYear = new Date().getFullYear()
  const years = useMemo(() => [thisYear + 1, thisYear, thisYear - 1, thisYear - 2, thisYear - 3].map(String), [thisYear])
  const [pickedEmployee, setPickedEmployee] = useState<AppComboboxOption | null>(null)
  const [ledgerFilters, setLedgerFilters] = useState<LedgerFilters>({ leaveTypeId: "", year: String(thisYear) })
  const [ledgerPage, setLedgerPage] = useState(1)
  const [ledgerLimit, setLedgerLimit] = useState(10)
  const balanceEmployee = isAdmin ? pickedEmployee : ownEmployee
  const balanceId = view === "balance" && organizationId ? (balanceEmployee?.value ?? "") : ""
  const { data: balances, loading: balancesLoading } = useHrLoad<LeaveBalanceRecord[]>(
    balanceId ? JSON.stringify(["balances", balanceId, ledgerFilters.year, refreshVersion]) : null,
    () => hrRequest<LeaveBalanceRecord[]>(context(), `/api/v1/hr/leave/balances/${balanceId}`, { query: { year: ledgerFilters.year } }),
    EMPTY_BALANCES,
    (caught) => handleError(caught, "Unable to load leave balances."),
  )
  const { data: ledger, loading: ledgerLoading } = useHrLoad<Page<LeaveLedgerRecord>>(
    balanceId ? JSON.stringify(["ledger", balanceId, ledgerFilters, ledgerPage, ledgerLimit, refreshVersion]) : null,
    () =>
      hrRequest<Page<LeaveLedgerRecord>>(context(), `/api/v1/hr/leave/ledger/${balanceId}`, {
        query: { page: ledgerPage, limit: ledgerLimit, leaveTypeId: ledgerFilters.leaveTypeId, year: ledgerFilters.year },
      }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load the leave ledger."),
  )

  // --- Team calendar: a month of approved and pending leave ---
  const months = useMemo(() => monthOptions(), [])
  const [calendar, setCalendar] = useState({ month: todayIso().slice(0, 7), leaveTypeId: "" })
  const [calendarEmployee, setCalendarEmployee] = useState<AppComboboxOption | null>(null)
  const calendarQuery = useMemo(
    () => ({ page: 1, limit: 200, ...monthRange(calendar.month), leaveTypeId: calendar.leaveTypeId, employeeId: calendarEmployee?.value ?? "" }),
    [calendar, calendarEmployee],
  )
  const { data: calendarPage, loading: calendarLoading } = useHrLoad<Page<LeaveRequestRecord>>(
    view === "calendar" && organizationId ? JSON.stringify(["calendar", organizationId, calendarQuery, refreshVersion]) : null,
    () => hrRequest<Page<LeaveRequestRecord>>(context(), "/api/v1/hr/leave", { query: calendarQuery }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load the team calendar."),
  )
  const calendarRecords = useMemo(() => calendarPage.items.filter((item) => CALENDAR_STATUSES.includes(item.status)), [calendarPage])
  const calendarFields: AppDataFilterField[] = [
    {
      id: "calendar-month",
      label: "Month",
      kind: "select",
      value: calendar.month,
      options: months,
      onValueChange: (month) => setCalendar((current) => ({ ...current, month })),
    },
    ...(isAdmin
      ? [
          {
            id: "calendar-employee",
            label: "Employee",
            kind: "custom" as const,
            control: (
              <AppCombobox
                value={calendarEmployee}
                onValueChange={setCalendarEmployee}
                loadItems={loadEmployees}
                placeholder="All employees"
                showClear
                inputClassName="h-7 text-xs"
              />
            ),
          },
        ]
      : []),
    {
      id: "calendar-type",
      label: "Leave type",
      kind: "select",
      value: calendar.leaveTypeId || "ALL",
      options: [{ value: "ALL", label: "All leave types" }, ...leaveTypes],
      onValueChange: (value) => setCalendar((current) => ({ ...current, leaveTypeId: value === "ALL" ? "" : value })),
    },
  ]

  // --- files ---
  const upload = useCallback(async (file: File) => {
    const saved = await uploadFile(context(), file)
    return { id: saved.id, name: saved.fileName || file.name }
  }, [context])
  const download = useCallback(
    async (record: LeaveRequestRecord) => {
      if (!record.fileAttachmentId) return
      try {
        saveBlob(await downloadAttachment(context(), record.fileAttachmentId), record.fileName || "attachment")
      } catch (caught) {
        handleError(caught, "The file could not be downloaded.")
      }
    },
    [context, handleError],
  )

  // --- details ---
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [details, setDetails] = useState<LeaveRequestRecord | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const openDetails = useCallback(
    async (record: LeaveRequestRecord) => {
      setDetails(record)
      setDetailsOpen(true)
      setDetailsLoading(true)
      try {
        setDetails(await hrRequest<LeaveRequestRecord>(context(), `/api/v1/hr/leave/${record.id}`))
      } catch (caught) {
        handleError(caught, "Unable to load the leave application.")
      } finally {
        setDetailsLoading(false)
      }
    },
    [context, handleError],
  )

  // --- apply (?apply=1 opens it, for the notification bell / home links) ---
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<LeaveFormValues>(EMPTY_LEAVE_FORM)
  // The returned application being corrected (Edit and resubmit); null = a new application.
  const [editing, setEditing] = useState<LeaveRequestRecord | null>(null)
  const [saved, setSaved] = useState<LeaveRequestRecord | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState("")
  const applyRequested = searchParams.get("apply") === "1"
  const applyOpen = formOpen || (applyRequested && Boolean(organizationId))
  // The employee: an admin picks one; anyone else applies for their own.
  const formValues = useMemo(() => (isAdmin || editing ? form : { ...form, employee: ownEmployee }), [editing, form, isAdmin, ownEmployee])

  // Its leave types are those of the employee's company, whichever company is selected (their own leave needs no company).
  const formEmployeeId = applyOpen ? (formValues.employee?.value ?? "") : ""
  const { data: formTypeRows } = useHrLoad<LeaveTypeRecord[]>(
    organizationId && formEmployeeId ? JSON.stringify(["form-types", organizationId, formEmployeeId, refreshVersion]) : null,
    async () =>
      (
        await hrRequest<{ items: LeaveTypeRecord[] }>(context(), "/api/v1/hr/master-data/leave-types", {
          query: { page: 1, limit: 100, isActive: "true", employeeId: formEmployeeId },
        })
      ).items ?? [],
    EMPTY_TYPES,
    (caught) => handleError(caught, "Unable to load the leave types."),
  )
  const formLeaveTypes = useMemo(() => leaveTypeOptions(formTypeRows), [formTypeRows])

  function openApply() {
    setForm(EMPTY_LEAVE_FORM)
    setEditing(null)
    setSaved(null)
    setFormError("")
    setFormOpen(true)
  }
  const openEdit = useCallback(
    async (record: LeaveRequestRecord) => {
      try {
        const current = await hrRequest<LeaveRequestRecord>(context(), `/api/v1/hr/leave/${record.id}`)
        setForm(leaveFormOf(current))
        setEditing(current)
        setSaved(null)
        setFormError("")
        setFormOpen(true)
      } catch (caught) {
        handleError(caught, "Unable to load the leave application.")
      }
    },
    [context, handleError],
  )
  function changeForm<K extends keyof LeaveFormValues>(name: K, value: LeaveFormValues[K]) {
    setFormOpen(true)
    setForm((current) => {
      const next = { ...current, [name]: value }
      if (name === "leaveTypeId") {
        const allowed = durationOptions(formTypeRows.find((item) => item.id === next.leaveTypeId)?.settings)
        if (!allowed.some((option) => option.value === next.durationType)) next.durationType = "FULL_DAY"
      }
      // half a day or some hours are of one day
      if (isPartialDay(next.durationType)) next.endDate = next.startDate
      return next
    })
  }
  function closeApply(next: boolean) {
    if (next) return
    setFormOpen(false)
    setEditing(null)
    setSaved(null)
    if (applyRequested) {
      const params = new URLSearchParams(searchParams.toString())
      params.delete("apply")
      router.replace(params.size ? `${pathname}?${params.toString()}` : pathname, { scroll: false })
    }
  }

  const formType = formTypeRows.find((item) => item.id === formValues.leaveTypeId)
  const formDurations = useMemo(() => durationOptions(formType?.settings), [formType])
  const previewBody = leavePayload(formValues)
  const previewReady =
    applyOpen &&
    !saved &&
    Boolean(previewBody.employeeId && previewBody.leaveTypeId && previewBody.startDate && previewBody.endDate) &&
    (previewBody.durationType !== "HOURLY" || previewBody.hours !== null)
  const previewKey = previewReady
    ? JSON.stringify([
        previewBody.employeeId,
        previewBody.leaveTypeId,
        previewBody.startDate,
        previewBody.endDate,
        previewBody.durationType,
        previewBody.hours,
        previewBody.fileAttachmentId,
      ])
    : null
  const {
    data: previewData,
    loading: previewing,
    error: previewError,
  } = useHrLoad<LeavePreview | null>(
    previewKey,
    () => hrRequest<LeavePreview>(context(), "/api/v1/hr/leave/preview", { method: "POST", body: JSON.stringify(previewBody) }),
    null,
    (caught) => handleError(caught, "Unable to calculate the leave.", false),
  )
  const preview = previewKey && !previewError ? previewData : null

  async function submitLeave() {
    if (!preview) return
    setSubmitting(true)
    setFormError("")
    try {
      const body = leavePayload(formValues)
      const created = await hrRequest<LeaveRequestRecord>(context(), editing ? `/api/v1/hr/leave/${editing.id}/resubmit` : "/api/v1/hr/leave", {
        method: "POST",
        body: JSON.stringify(editing ? { ...body, rowVersion: editing.rowVersion ?? 1 } : body),
      })
      toast.success(`Leave application ${created.applicationNumber ?? ""} ${editing ? "resubmitted" : "submitted"}.`)
      triggerRefresh()
      setSaved(created)
      setSaved(await hrRequest<LeaveRequestRecord>(context(), `/api/v1/hr/leave/${created.id}`))
    } catch (caught) {
      setFormError(handleError(caught, "Unable to submit the leave application.", false))
    } finally {
      setSubmitting(false)
    }
  }

  // --- decide / cancel ---
  const [actionMode, setActionMode] = useState<"decision" | "cancel" | null>(null)
  const [target, setTarget] = useState<LeaveRequestRecord | null>(null)
  const [action, setAction] = useState<LeaveActionValues>(EMPTY_ACTION)
  const [actionError, setActionError] = useState("")
  const [acting, setActing] = useState(false)
  const openAction = useCallback((record: LeaveRequestRecord, mode: "decision" | "cancel") => {
    setTarget(record)
    setActionMode(mode)
    setAction(EMPTY_ACTION)
    setActionError("")
  }, [])
  async function performAction() {
    if (!target || !actionMode) return
    const comment = action.comment.trim()
    if (actionMode === "decision" && ["REJECTED", "RETURNED"].includes(action.decision) && !comment) {
      setActionError("A reason is required to reject or return an application.")
      return
    }
    setActing(true)
    setActionError("")
    try {
      const body = { comment: comment || undefined, rowVersion: target.rowVersion ?? 1 }
      if (actionMode === "decision")
        await hrRequest(context(), `/api/v1/hr/leave/${target.id}/decision`, { method: "POST", body: JSON.stringify({ ...body, decision: action.decision }) })
      else await hrRequest(context(), `/api/v1/hr/leave/${target.id}/cancel`, { method: "POST", body: JSON.stringify(body) })
      toast.success(actionMode === "decision" ? "Leave decision recorded." : "Leave application cancelled.")
      setActionMode(null)
      triggerRefresh()
    } catch (caught) {
      setActionError(handleError(caught, "Unable to update the leave application.", false))
    } finally {
      setActing(false)
    }
  }
  const decide = useCallback((record: LeaveRequestRecord) => openAction(record, "decision"), [openAction])
  const cancel = useCallback((record: LeaveRequestRecord) => openAction(record, "cancel"), [openAction])

  // --- balance adjustment (admins) ---
  const emptyAdjustment = (): LeaveAdjustmentValues => ({
    employee: pickedEmployee,
    leaveTypeId: ledgerFilters.leaveTypeId,
    amount: "",
    effectiveDate: todayIso(),
    reason: "",
    reference: "",
  })
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [adjustment, setAdjustment] = useState<LeaveAdjustmentValues>(emptyAdjustment)
  const [adjustResult, setAdjustResult] = useState<LeaveAdjustmentResult | null>(null)
  const [adjustError, setAdjustError] = useState("")
  const [adjusting, setAdjusting] = useState(false)
  const adjustBalance =
    adjustment.employee?.value === balanceEmployee?.value
      ? (balances.find((item) => item.leaveTypeId === adjustment.leaveTypeId)?.available ?? null)
      : null
  async function submitAdjustment() {
    const amount = Number(adjustment.amount)
    if (!adjustment.employee || !adjustment.leaveTypeId || !Number.isFinite(amount) || amount === 0 || !adjustment.reason.trim() || !adjustment.effectiveDate) {
      setAdjustError("Employee, leave type, a non-zero adjustment, the date and a reason are required.")
      return
    }
    setAdjusting(true)
    setAdjustError("")
    try {
      const result = await hrRequest<LeaveBalanceRecord>(context(), "/api/v1/hr/leave/balances/adjust", {
        method: "POST",
        body: JSON.stringify({
          employeeId: adjustment.employee.value,
          leaveTypeId: adjustment.leaveTypeId,
          amount,
          effectiveDate: adjustment.effectiveDate,
          reason: adjustment.reason.trim(),
          reference: adjustment.reference.trim() || null,
        }),
      })
      toast.success("Leave balance adjusted.")
      setAdjustResult({ previousBalance: result.available - amount, available: result.available })
      setPickedEmployee(adjustment.employee)
      triggerRefresh()
    } catch (caught) {
      setAdjustError(handleError(caught, "Unable to adjust the leave balance.", false))
    } finally {
      setAdjusting(false)
    }
  }

  const badges =
    listPath
      ? [{ label: `${list.meta.total} application${list.meta.total === 1 ? "" : "s"}`, variant: "secondary" as const }]
      : [
          { label: `${leaveTypes.length} leave types`, variant: "secondary" as const },
          { label: `${dashboard?.returned.length ?? 0} returned to you` },
        ]

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        eyebrow="HR & Payroll · Leave"
        title="Leave Management"
        description="ছুটির আবেদন, ব্যালান্স, অনুমোদন আর দলের ছুটির ক্যালেন্ডার এক জায়গায়।"
        badges={badges}
        onRefresh={triggerRefresh}
        onCreate={openApply}
        createLabel="Apply leave"
        actions={
          view === "balance" && isAdmin ? (
            <AppActionButton
              icon={<Scale />}
              onClick={() => {
                setAdjustment(emptyAdjustment())
                setAdjustResult(null)
                setAdjustError("")
                setAdjustOpen(true)
              }}
            >
              Adjust balance
            </AppActionButton>
          ) : undefined
        }
      />

      <ScrollArea type="auto" className="w-full">
        <div role="tablist" aria-label="Leave management views" className="flex w-max gap-1 pb-3">
          {LEAVE_VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === view}
              onClick={(event) => selectView(item.id, event)}
              className={cn(
                "h-7 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors",
                item.id === view
                  ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950"
                  : "border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {view === "dashboard" ? (
        <LeaveDashboardView
          dashboard={dashboard}
          loading={dashboardLoading}
          onApply={openApply}
          onOpenApplications={() => router.replace(`${pathname}?view=applications`, { scroll: false })}
          onView={openDetails}
        />
      ) : null}

      {listPath ? (
        <LeaveRequestsSection
          view={view}
          data={list.items}
          loading={listLoading}
          page={page}
          totalPages={Math.max(1, list.meta.totalPages)}
          limit={limit}
          filters={filters}
          employeeFilter={employeeFilter}
          leaveTypes={leaveTypes}
          loadEmployees={loadEmployees}
          onFilterChange={(next, employee) => {
            setFilters(next)
            if (employee !== undefined) setEmployeeFilter(employee)
            setPageBy({})
          }}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next)
            setPageBy({})
          }}
          onView={openDetails}
          onDecide={decide}
          onResubmit={openEdit}
          onCancel={cancel}
        />
      ) : null}

      {view === "balance" ? (
        <div className="space-y-4">
          {balanceEmployee ? (
            balancesLoading && !balances.length ? null : <LeaveBalanceCards balances={balances} detailed />
          ) : !isAdmin ? (
            <p className="rounded-xl border px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No employee profile is linked to your login. Ask HR to link your profile.
            </p>
          ) : null}
          <LeaveLedgerSection
            data={balanceEmployee ? ledger.items : []}
            loading={Boolean(balanceEmployee) && ledgerLoading}
            page={ledgerPage}
            totalPages={Math.max(1, ledger.meta.totalPages)}
            limit={ledgerLimit}
            isAdmin={isAdmin}
            employee={balanceEmployee}
            filters={ledgerFilters}
            years={years}
            leaveTypes={leaveTypes}
            loadEmployees={loadEmployees}
            onEmployeeChange={(employee) => {
              setPickedEmployee(employee)
              setLedgerPage(1)
            }}
            onFilterChange={(next) => {
              setLedgerFilters(next)
              setLedgerPage(1)
            }}
            onPageChange={setLedgerPage}
            onLimitChange={(next) => {
              setLedgerLimit(next)
              setLedgerPage(1)
            }}
          />
        </div>
      ) : null}

      {view === "calendar" ? (
        <LeaveCalendarView
          records={calendarRecords}
          loading={calendarLoading}
          filterFields={calendarFields}
          onReset={() => {
            setCalendar({ month: todayIso().slice(0, 7), leaveTypeId: "" })
            setCalendarEmployee(null)
          }}
          onView={openDetails}
        />
      ) : null}

      {view === "configuration" ? <LeaveConfigurationView /> : null}

      <LeaveFormDialog
        open={applyOpen}
        values={formValues}
        isAdmin={isAdmin}
        editing={editing}
        leaveTypes={formLeaveTypes}
        durationOptions={formDurations}
        preview={preview}
        previewing={Boolean(previewKey) && previewing}
        previewError={previewKey ? previewError : ""}
        saved={saved}
        submitting={submitting}
        error={formError}
        loadEmployees={loadEmployees}
        onUploadFile={upload}
        onOpenChange={closeApply}
        onChange={changeForm}
        onSubmit={() => void submitLeave()}
        onApplyAgain={openApply}
        onDownload={download}
      />
      <LeaveDetailsDialog open={detailsOpen} loading={detailsLoading} record={details} onOpenChange={setDetailsOpen} onDownload={download} />
      <LeaveActionDialog
        open={Boolean(actionMode)}
        mode={actionMode ?? "decision"}
        values={action}
        submitting={acting}
        error={actionError}
        onOpenChange={(next) => {
          if (!next) setActionMode(null)
        }}
        onChange={(name, value) => setAction((current) => ({ ...current, [name]: String(value ?? "") }))}
        onSubmit={() => void performAction()}
      />
      <LeaveAdjustmentDialog
        open={adjustOpen}
        values={adjustment}
        leaveTypes={leaveTypes}
        currentBalance={adjustBalance}
        result={adjustResult}
        submitting={adjusting}
        error={adjustError}
        loadEmployees={loadEmployees}
        onOpenChange={setAdjustOpen}
        onChange={(name, value) => setAdjustment((current) => ({ ...current, [name]: value }))}
        onSubmit={() => void submitAdjustment()}
      />
    </HrWorkspaceLayout>
  )
}
