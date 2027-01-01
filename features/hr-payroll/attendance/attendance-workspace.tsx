"use client"

import { usePathname, useRouter, useSearchParams } from "@/lib/navigation"
import { useCallback, useMemo, useState, type MouseEvent } from "react"
import { ListChecks, ListPlus } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"
import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

import { AttendanceActionDialog } from "./component/attendance-action-dialog"
import { AttendancePullIntegrationDialog, draftFromIntegration, emptyPullDraft, pullDraftPayload, type AttendancePullDraft } from "./component/attendance-pull-integration-dialog"
import { AttendancePullIntegrationsSection } from "./component/attendance-pull-integrations-section"
import {
  AttendanceCorrectionsSection,
  AttendanceDaysSection,
  AttendanceOvertimeSection,
  AttendancePunchesSection,
  DeviceKeysSection,
} from "./component/attendance-sections"
import {
  deleteAttendancePullIntegration,
  listAttendancePullIntegrations,
  saveAttendancePullIntegration,
  syncAttendancePullIntegration,
  testAttendancePullIntegration,
  type AttendancePullIntegration,
  type AttendancePullTestResult,
} from "./attendance-pull.service"
import {
  ATTENDANCE_LIST_PATHS,
  ATTENDANCE_VIEWS,
  EMPTY_ATTENDANCE_FILTERS,
  EMPTY_ATTENDANCE_FORM,
  attendanceFormFor,
  attendanceQuery,
  attendanceViewOf,
  correctionValues,
  type AttendanceCorrectionRecord,
  type AttendanceDayRecord,
  type AttendanceFilters,
  type AttendanceFormValues,
  type AttendanceMode,
  type AttendancePunchRecord,
  type AttendanceResult,
  type AttendanceTarget,
  type AttendanceView,
  type DeviceKeyRecord,
  type OvertimeRecord,
} from "./attendance.types"
import { hrRequest } from "../shared/hr-api"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { HrSetupFileMenu } from "../shared/hr-setup-file-menu"
import { loadEmployeeOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import type { HrPaginatedResponse } from "../shared/hr.types"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

type ListRecord = AttendanceDayRecord | AttendancePunchRecord | AttendanceCorrectionRecord | OvertimeRecord | DeviceKeyRecord
const EMPTY_PAGE: HrPaginatedResponse<ListRecord> = {
  items: [],
  meta: { total: 0, page: 1, limit: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
}
const EMPTY_INTEGRATIONS: AttendancePullIntegration[] = []
const BASE = "/api/v1/hr/attendance"

// The New button of each view (none on Corrections: a correction is asked from its attendance day).
const CREATE: Partial<Record<AttendanceView, { mode: AttendanceMode | "vendor-api"; label: string }>> = {
  days: { mode: "derive", label: "Derive attendance" },
  punches: { mode: "punch", label: "Manual punch" },
  overtime: { mode: "overtime", label: "Request overtime" },
  "device-keys": { mode: "device-key", label: "New device key" },
  "vendor-apis": { mode: "vendor-api", label: "Add vendor API" },
}

type ActionState = {
  open: boolean
  mode: AttendanceMode
  target: AttendanceTarget
  values: AttendanceFormValues
  submitting: boolean
  error: string
  result: AttendanceResult | null
}
const CLOSED_ACTION: ActionState = {
  open: false,
  mode: "derive",
  target: null,
  values: EMPTY_ATTENDANCE_FORM,
  submitting: false,
  error: "",
  result: null,
}

type PullState = {
  open: boolean
  editing: AttendancePullIntegration | null
  draft: AttendancePullDraft
  saving: boolean
  testing: boolean
  error: string
  /** R32: the saved integration, read only. */
  viewing: boolean
  /** Counts the saves, so the dialog starts again from the saved integration. */
  version: number
}
const CLOSED_PULL: PullState = { open: false, editing: null, draft: emptyPullDraft(), saving: false, testing: false, error: "", viewing: false, version: 0 }

type Confirm = { kind: "revoke"; record: DeviceKeyRecord } | { kind: "delete-api"; record: AttendancePullIntegration } | null

/** What is wrong with the dialog's dates ("" = nothing): the API works on at most 31 days at a time. */
function rangeProblem(values: AttendanceFormValues) {
  if (!values.dateFrom || !values.dateTo) return "Choose the first and the last date."
  return daysBetween(values.dateFrom, values.dateTo) > 31 ? "Choose at most 31 days at a time." : ""
}
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1

export function AttendanceWorkspace({ apiUrl }: { apiUrl: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const view = attendanceViewOf(searchParams.get("view"))
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)

  function selectView(next: AttendanceView, event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" })
    const params = new URLSearchParams(searchParams.toString())
    params.set("view", next)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const loadEmployees = useCallback(
    (params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  // --- the lists: one filter set for every view (each sends only what its list reads), a page per view ---
  const [filters, setFilters] = useState<AttendanceFilters>(EMPTY_ATTENDANCE_FILTERS)
  const [employeeFilter, setEmployeeFilter] = useState<AppComboboxOption | null>(null)
  const [pageBy, setPageBy] = useState<Partial<Record<AttendanceView, number>>>({})
  const [limit, setLimit] = useState(10)
  const page = pageBy[view] ?? 1
  const setPage = (next: number) => setPageBy((current) => ({ ...current, [view]: next }))
  const onFilterChange = (next: AttendanceFilters, employee?: AppComboboxOption | null) => {
    setFilters(next)
    if (employee !== undefined) setEmployeeFilter(employee)
    setPageBy({})
  }
  const onLimitChange = (size: number) => {
    setLimit(size)
    setPageBy({})
  }

  const listPath = view === "vendor-apis" ? null : `${BASE}/${ATTENDANCE_LIST_PATHS[view]}`
  const listQuery = useMemo(() => ({ ...attendanceQuery(view, filters), page, limit }), [filters, limit, page, view])
  const { data: list, loading: listLoading } = useHrLoad<HrPaginatedResponse<ListRecord>>(
    organizationId && listPath ? JSON.stringify([listPath, organizationId, listQuery, refreshVersion]) : null,
    () => hrRequest<HrPaginatedResponse<ListRecord>>(context(), listPath!, { query: listQuery }),
    EMPTY_PAGE,
    (caught) => handleError(caught, "Unable to load the attendance list."),
  )
  const { data: integrations, loading: integrationsLoading } = useHrLoad<AttendancePullIntegration[]>(
    organizationId && view === "vendor-apis" ? JSON.stringify(["vendor-apis", organizationId, refreshVersion]) : null,
    () => listAttendancePullIntegrations(context()),
    EMPTY_INTEGRATIONS,
    (caught) => handleError(caught, "Unable to load the vendor APIs."),
  )
  const items = list.items ?? []
  const totalPages = Math.max(1, list.meta?.totalPages ?? 1)
  const listProps = { loading: listLoading, page, totalPages, limit, onPageChange: setPage, onLimitChange }
  const filterProps = { filters, employeeFilter, loadEmployees, onFilterChange }

  // --- the action dialog: derive, punch, correction, overtime, decisions, device key ---
  const [action, setAction] = useState<ActionState>(CLOSED_ACTION)
  const openAction = useCallback((mode: AttendanceMode, target: AttendanceTarget = null) => {
    setAction({ ...CLOSED_ACTION, open: true, mode, target, values: attendanceFormFor(mode, target) })
  }, [])
  const onCorrection = useCallback((record: AttendanceDayRecord) => openAction("correction", { kind: "day", record }), [openAction])
  const onOvertime = useCallback((record: AttendanceDayRecord) => openAction("overtime", { kind: "day", record }), [openAction])
  const onDecideCorrection = useCallback(
    (record: AttendanceCorrectionRecord) => openAction("correction-decision", { kind: "correction", record }),
    [openAction],
  )
  const onDecideOvertime = useCallback((record: OvertimeRecord) => openAction("overtime-decision", { kind: "overtime", record }), [openAction])

  function actionRequest(state: ActionState): { path: string; body: unknown } | string {
    const { mode, values, target } = state
    switch (mode) {
      case "derive":
        if (rangeProblem(values)) return rangeProblem(values)
        return {
          path: "derive",
          body: { dateFrom: values.dateFrom, dateTo: values.dateTo, employeeId: values.employee?.value ?? null, finalize: values.finalize },
        }
      case "punch":
        if (!values.employee) return "Choose the employee."
        if (!values.punchDate || !values.punchTime) return "Enter the punch date and time."
        if (!values.externalEventId.trim()) return "Enter an external event ID."
        return {
          path: "punches/manual",
          body: {
            punches: [
              {
                employeeId: values.employee.value,
                externalEventId: values.externalEventId.trim(),
                // no offset: the API reads it in the organization's HR timezone
                punchedAt: `${values.punchDate}T${values.punchTime}:00`,
                direction: values.direction,
                deviceIdentifier: values.deviceIdentifier.trim() || null,
              },
            ],
          },
        }
      case "correction": {
        if (target?.kind !== "day") return "Open the correction from an attendance day."
        if (!values.reason.trim()) return "Enter the reason for the correction."
        const requestedValues = correctionValues(values, target.record)
        if (typeof requestedValues === "string") return requestedValues
        return { path: "corrections", body: { attendanceDayId: target.record.id, requestedValues, reason: values.reason.trim() } }
      }
      case "overtime": {
        const requested = Number(values.requestedMinutes)
        if (!values.employee) return "Choose the employee."
        if (!values.workDate) return "Choose the work date."
        if (!Number.isInteger(requested) || requested < 1) return "Requested minutes must be a whole number of at least 1."
        return {
          path: "overtime",
          body: { employeeId: values.employee.value, workDate: values.workDate, requestedMinutes: requested, reason: values.reason.trim() || null },
        }
      }
      case "overtime-range":
      case "overtime-range-decision": {
        if (rangeProblem(values)) return rangeProblem(values)
        const range = { dateFrom: values.dateFrom, dateTo: values.dateTo, employeeId: values.employee?.value ?? null }
        return mode === "overtime-range"
          ? { path: "overtime/worked-out", body: { ...range, reason: values.reason.trim() || null } }
          : { path: "overtime/decisions", body: { ...range, decision: values.decision, comment: values.comment.trim() || null } }
      }
      case "correction-decision":
      case "overtime-decision": {
        if (!target || target.kind === "day") return "Open the decision from its request."
        const approved = values.approvedMinutes.trim()
        if (mode === "overtime-decision" && values.decision === "APPROVED" && approved && (!Number.isInteger(Number(approved)) || Number(approved) < 1))
          return "Approved minutes must be a whole number of at least 1."
        return {
          path: `${mode === "correction-decision" ? "corrections" : "overtime"}/${target.record.id}/decision`,
          body: {
            decision: values.decision,
            rowVersion: target.record.rowVersion,
            comment: values.comment.trim() || null,
            approvedMinutes: mode === "overtime-decision" && values.decision === "APPROVED" && approved ? Number(approved) : null,
          },
        }
      }
      case "device-key":
        if (!values.source.trim()) return "Enter the source name."
        return {
          path: "integration-credentials",
          body: {
            source: values.source.trim(),
            allowedIps: values.allowedIps
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          },
        }
    }
  }

  async function submitAction() {
    const request = actionRequest(action)
    if (typeof request === "string") {
      setAction((current) => ({ ...current, error: request }))
      return
    }
    setAction((current) => ({ ...current, submitting: true, error: "" }))
    try {
      const data = await hrRequest<unknown>(context(), `${BASE}/${request.path}`, { method: "POST", body: JSON.stringify(request.body) })
      setAction((current) => ({ ...current, submitting: false, result: { mode: current.mode, data } as AttendanceResult }))
      toast.success("Saved.")
      triggerRefresh()
    } catch (caught) {
      const message = handleError(caught, "Unable to save.", false)
      setAction((current) => ({ ...current, submitting: false, error: message }))
    }
  }

  // --- confirmations: revoke a device key, delete a vendor API ---
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [confirming, setConfirming] = useState(false)
  const onRevoke = useCallback((record: DeviceKeyRecord) => setConfirm({ kind: "revoke", record }), [])
  async function runConfirm() {
    if (!confirm) return
    setConfirming(true)
    try {
      if (confirm.kind === "revoke") {
        await hrRequest(context(), `${BASE}/integration-credentials/${confirm.record.id}/revoke`, { method: "POST" })
        toast.success("Device key revoked.")
      } else {
        await deleteAttendancePullIntegration(context(), confirm.record.id)
        toast.success("Vendor API deleted.")
      }
      setConfirm(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, confirm.kind === "revoke" ? "Unable to revoke the key." : "Unable to delete the vendor API.")
    } finally {
      setConfirming(false)
    }
  }

  // --- vendor APIs ---
  const [pull, setPull] = useState<PullState>(CLOSED_PULL)
  const [syncingId, setSyncingId] = useState("")
  const onEditApi = useCallback(
    (record: AttendancePullIntegration) => setPull({ ...CLOSED_PULL, open: true, editing: record, draft: draftFromIntegration(record) }),
    [],
  )
  const onDeleteApi = useCallback((record: AttendancePullIntegration) => setConfirm({ kind: "delete-api", record }), [])
  const onSyncApi = useCallback(
    async (record: AttendancePullIntegration) => {
      setSyncingId(record.id)
      try {
        const result = await syncAttendancePullIntegration(context(), record.id)
        const summary = `Sync finished: fetched ${result.fetched ?? 0}, added ${result.inserted ?? 0}, already there ${result.duplicates ?? 0}, refused ${result.rejected ?? 0}.`
        if (result.rejected) toast.warning(summary)
        else toast.success(summary)
      } catch (caught) {
        handleError(caught, "Unable to sync the vendor API.")
      } finally {
        setSyncingId("")
        triggerRefresh()
      }
    },
    [context, handleError, triggerRefresh],
  )
  async function savePull(draft: AttendancePullDraft) {
    setPull((current) => ({ ...current, saving: true, error: "" }))
    try {
      const saved = await saveAttendancePullIntegration(context(), pullDraftPayload(draft), pull.editing?.id)
      // R32: the dialog stays open on the saved integration
      setPull((current) => ({
        ...current,
        saving: false,
        editing: saved,
        draft: draftFromIntegration(saved),
        viewing: true,
        version: current.version + 1,
      }))
      toast.success("Vendor API saved.")
      triggerRefresh()
    } catch (caught) {
      const message = handleError(caught, "Unable to save the vendor API.", false)
      setPull((current) => ({ ...current, saving: false, error: message }))
    }
  }
  async function testPull(draft: AttendancePullDraft): Promise<AttendancePullTestResult | null> {
    setPull((current) => ({ ...current, testing: true, error: "" }))
    try {
      const result = await testAttendancePullIntegration(context(), pullDraftPayload(draft, pull.editing?.id))
      toast.success("Vendor API answered.")
      return result
    } catch (caught) {
      const message = handleError(caught, "Unable to test the vendor API.", false)
      setPull((current) => ({ ...current, error: message }))
      return null
    } finally {
      setPull((current) => ({ ...current, testing: false }))
    }
  }

  const create = CREATE[view]
  const total = view === "vendor-apis" ? integrations.length : (list.meta?.total ?? 0)
  const countLabel = ATTENDANCE_VIEWS.find((item) => item.id === view)?.label.toLowerCase() ?? "records"

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        eyebrow="HR & Payroll · Attendance"
        title="Attendance Management"
        description="পাঞ্চ থেকে দিনের হাজিরা, সংশোধন, ওভারটাইম এবং ডিভাইস ও ভেন্ডর API পরিচালনা করুন।"
        badges={[{ label: `${total} ${countLabel}`, variant: "secondary" }]}
        leadingActions={
          view === "punches" ? (
            <HrSetupFileMenu
              apiUrl={apiUrl}
              resource={`${BASE}/punches`}
              plural="punches"
              canExport={false}
              saveNote="তারিখ ও সময় ঠিক পড়া হয়েছে কি না Details কলামে দেখে নিন। সেভের পর হাজিরায় আনতে Attendance days ট্যাবে Derive attendance চালান।"
              onSaved={triggerRefresh}
            />
          ) : undefined
        }
        onRefresh={triggerRefresh}
        onCreate={
          create
            ? () => (create.mode === "vendor-api" ? setPull({ ...CLOSED_PULL, open: true, draft: emptyPullDraft() }) : openAction(create.mode))
            : undefined
        }
        createLabel={create?.label}
        actions={
          view === "overtime" ? (
            <>
              <AppActionButton icon={<ListPlus />} onClick={() => openAction("overtime-range")}>
                Request worked-out
              </AppActionButton>
              <AppActionButton icon={<ListChecks />} onClick={() => openAction("overtime-range-decision")}>
                Decide pending
              </AppActionButton>
            </>
          ) : undefined
        }
      />

      <ScrollArea type="auto" className="w-full">
        <div role="tablist" aria-label="Attendance views" className="flex w-max gap-1 pb-3">
          {ATTENDANCE_VIEWS.map((item) => (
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

      {view === "days" ? (
        <AttendanceDaysSection
          data={items as AttendanceDayRecord[]}
          onCorrection={onCorrection}
          onOvertime={onOvertime}
          {...listProps}
          {...filterProps}
        />
      ) : view === "punches" ? (
        <AttendancePunchesSection data={items as AttendancePunchRecord[]} {...listProps} {...filterProps} />
      ) : view === "corrections" ? (
        <AttendanceCorrectionsSection data={items as AttendanceCorrectionRecord[]} onDecide={onDecideCorrection} {...listProps} {...filterProps} />
      ) : view === "overtime" ? (
        <AttendanceOvertimeSection data={items as OvertimeRecord[]} onDecide={onDecideOvertime} {...listProps} {...filterProps} />
      ) : view === "device-keys" ? (
        <DeviceKeysSection data={items as DeviceKeyRecord[]} onRevoke={onRevoke} {...listProps} />
      ) : (
        <AttendancePullIntegrationsSection
          data={integrations}
          loading={integrationsLoading}
          syncingId={syncingId}
          onSync={(record) => void onSyncApi(record)}
          onEdit={onEditApi}
          onDelete={onDeleteApi}
        />
      )}

      <AttendanceActionDialog
        open={action.open}
        mode={action.mode}
        target={action.target}
        values={action.values}
        submitting={action.submitting}
        error={action.error}
        result={action.result}
        loadEmployees={loadEmployees}
        onValuesChange={(patch) => setAction((current) => ({ ...current, values: { ...current.values, ...patch } }))}
        onOpenChange={(open) => setAction((current) => (open ? current : { ...current, open: false }))}
        onSubmit={() => void submitAction()}
      />

      {pull.open ? (
        <AttendancePullIntegrationDialog
          key={`${pull.editing?.id ?? "new"}-${pull.version}`}
          open
          integration={pull.editing}
          initialDraft={pull.draft}
          saving={pull.saving}
          testing={pull.testing}
          error={pull.error}
          viewing={pull.viewing}
          onAddNew={() => setPull({ ...CLOSED_PULL, open: true, draft: emptyPullDraft() })}
          onEdit={() => setPull((current) => ({ ...current, viewing: false }))}
            onOpenChange={(open) => setPull((current) => (open ? current : CLOSED_PULL))}
          onSave={(draft) => void savePull(draft)}
          onTest={testPull}
        />
      ) : null}

      <HrConfirmDialog
        open={confirm !== null}
        title={confirm?.kind === "revoke" ? "Revoke device key?" : "Delete vendor API?"}
        description={
          confirm?.kind === "revoke"
            ? `"${confirm.record.source}" কী-টি আর কাজ করবে না; এটি ফেরানো যায় না। আগে আসা পাঞ্চ থেকে যাবে।`
            : confirm?.kind === "delete-api"
              ? `"${confirm.record.name}" মুছে যাবে; আগে আনা পাঞ্চ থেকে যাবে।`
              : ""
        }
        confirmLabel={confirm?.kind === "revoke" ? "Revoke" : "Delete"}
        destructive
        working={confirming}
        onOpenChange={(open) => (open ? undefined : setConfirm(null))}
        onConfirm={() => void runConfirm()}
      />
    </HrWorkspaceLayout>
  )
}
