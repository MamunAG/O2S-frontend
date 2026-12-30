"use client"

import { useCallback, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext, LoadParams, Loaded } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { fetchMyCompanies } from "@/features/iam/user-company-permissions/user-company-permission.service"

import { HrConfirmDialog } from "../../shared/hr-confirm-dialog"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import {
  DEPARTMENT_LIST_PAGE,
  DESIGNATION_LIST_PAGE,
  EMPLOYEE_LIST_PAGE,
  loadDepartmentOptions,
  loadDesignationOptions,
  loadEmployeeOptions,
  loadGradeOptions,
  loadMasterOptions,
  loadPayGroupOptions,
} from "../../shared/hr-options"
import { useHrLoad } from "../../shared/use-hr-load"
import { useHrWorkspace } from "../../shared/use-hr-workspace"
import {
  cancelEmployeeLifecycle,
  fetchEmployeeLifecycle,
  saveEmployeeLifecycle,
} from "../employee-lifecycle.service"
import {
  EMPTY_LIFECYCLE_VALUES,
  firstLifecycleDay,
  LIFECYCLE_ACTIONS,
  lifecycleDay,
  lifecycleDetails,
  lifecyclePayload,
  MOVING_ACTIONS,
  SEPARATING_ACTIONS,
  showDay,
  type EmployeeLifecycle,
  type LifecycleAction,
  type LifecycleEvent,
  type LifecycleFormValues,
} from "../employee-lifecycle.types"

const GRID = "hr-employee-lifecycle"
const COLUMNS: AppGridColumn[] = [
  { id: "change", width: 130 },
  { id: "from", width: 110 },
  { id: "details", width: 290 },
  { id: "by", width: 140 },
]
const TH = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
const TD = "border-b border-slate-200/70 px-2 py-1.5 align-top text-xs dark:border-white/10"
const NOTICE = "min-w-0 rounded-xl border px-3 py-2 text-xs sm:col-span-2"
const AMBER = `${NOTICE} border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100`

const loadSeparationReasons = loadMasterOptions("separation-reason")

type Lookup = "company" | "department" | "designation" | "supervisor" | "grade" | "payGroup" | "separationReason"

function statusOf(lifecycle: EmployeeLifecycle) {
  if (lifecycle.isActive) return "Active"
  return lifecycle.separationDate ? "Left" : "Suspended / inactive"
}

function changeLabel(event: LifecycleEvent) {
  return LIFECYCLE_ACTIONS[event.action]?.label ?? event.action
}

/**
 * An employee's status changes (transfer, promote, confirm, suspend, resign, terminate, retire, reactivate, rehire) and
 * their history. The API says which are possible now; one dated ahead waits for its day and can be cancelled. Mount it
 * with a `key` per employee.
 */
export function EmployeeLifecycleDialog({
  apiUrl,
  employee,
  canUpdate,
  onChanged,
  onClose,
}: {
  apiUrl: string
  employee: { id: string; label: string; companyId: string }
  canUpdate: boolean
  /** The employee changed: reload the lists behind the dialog. */
  onChanged: () => void
  onClose: () => void
}) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const key = organizationId ? JSON.stringify([organizationId, employee.id, refreshVersion]) : null
  const { data: lifecycle, loading, error: loadError } = useHrLoad<EmployeeLifecycle | null>(
    key,
    () => fetchEmployeeLifecycle(context(), employee.id),
    null,
    (caught) => handleError(caught, "Unable to load the employee's status.", false),
  )
  const [values, setValues] = useState<LifecycleFormValues>(EMPTY_LIFECYCLE_VALUES)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [cancelTarget, setCancelTarget] = useState<LifecycleEvent | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const set = (patch: Partial<LifecycleFormValues>) => setValues((current) => ({ ...current, ...patch }))
  const action = values.action
  const separating = action !== "" && SEPARATING_ACTIONS.includes(action)
  const moving = action !== "" && MOVING_ACTIONS.includes(action)
  const minDay = lifecycle ? firstLifecycleDay(lifecycle, action) : ""
  const paidUntil = lifecycleDay(lifecycle?.paidUntil)
  const leftOn = lifecycleDay(lifecycle?.separationDate)
  const canRecord = canUpdate && Boolean(lifecycle?.allowedActions.length)
  const disabled = submitting || loading

  // A transfer to another company picks that company's departments, designations, grades and pay groups.
  const companyId = values.company?.value
  const loader = useCallback(
    (load: (ctx: ApiContext, p: LoadParams) => Promise<Loaded>) => (params: AppComboboxLoadParams) =>
      load({ apiUrl, organizationId, companyId }, params),
    [apiUrl, companyId, organizationId],
  )
  // The companies the user may move someone to: their own (not cached, R18).
  const loadCompanies = async ({ query }: AppComboboxLoadParams) => {
    const { accessToken } = context()
    const mine = await fetchMyCompanies({ apiUrl, accessToken, organizationId })
    const search = query.trim().toLowerCase()
    const items = mine.companies
      .map((company) => ({ value: company.id, label: company.displayName?.trim() || company.name?.trim() || "Company" }))
      .filter((company) => company.value !== employee.companyId && company.label.toLowerCase().includes(search))
    return { items, hasNextPage: false }
  }

  async function submit() {
    const payload = lifecyclePayload(values)
    if (typeof payload === "string") {
      setError(payload)
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const saved = await saveEmployeeLifecycle(context(), employee.id, payload)
      const label = LIFECYCLE_ACTIONS[payload.action].label
      onChanged()
      if (payload.companyId && saved.appliedDate) {
        // the lists and this dialog work in the top bar's company, which the employee has just left
        toast.success(`${employee.label} moved to ${values.company?.label ?? "the new company"}. Switch to it in the top bar to see them.`)
        onClose()
        return
      }
      toast.success(saved.appliedDate ? `${label} saved.` : `${label} saved. It is scheduled for ${showDay(saved.effectiveFrom)}.`)
      setValues(EMPTY_LIFECYCLE_VALUES)
      triggerRefresh()
    } catch (caught) {
      setError(handleError(caught, "Unable to save the change.", false))
    } finally {
      setSubmitting(false)
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      await cancelEmployeeLifecycle(context(), employee.id, cancelTarget.id)
      toast.success(`Scheduled ${changeLabel(cancelTarget).toLowerCase()} withdrawn.`)
      setCancelTarget(null)
      onChanged()
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to cancel the scheduled change.")
    } finally {
      setCancelling(false)
    }
  }

  function lookup(
    name: Lookup,
    label: string,
    page: { href: string; label: string },
    load: (params: AppComboboxLoadParams) => Promise<{ items: AppComboboxOption[]; hasNextPage: boolean }>,
    placeholder = "No change",
  ) {
    return (
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-1">
          <label htmlFor={`lifecycle-${name}`} className={HR_FIELD_LABEL_CLASS}>{label}</label>
          <AppListPageLink href={page.href} label={page.label} />
        </div>
        <AppCombobox
          value={values[name]}
          onValueChange={(option) => set(name === "company" ? { company: option, department: null, designation: null, supervisor: null, grade: null, payGroup: null } : { [name]: option })}
          loadItems={load}
          placeholder={placeholder}
          showClear={Boolean(values[name])}
          disabled={disabled}
          inputProps={{ id: `lifecycle-${name}` }}
          inputClassName="h-7"
        />
      </div>
    )
  }

  const scheduled = lifecycle?.scheduled
  return (
    <>
      <HrFormDialog
        open
        title="Status & history"
        description={`${employee.label}: বদলি, পদোন্নতি, স্থায়ীকরণ, চাকরি ছাড়া আর পুনর্নিয়োগ এখানে লিখুন।`}
        values={{}}
        submitting={submitting}
        error={error || loadError}
        submitLabel="Save change"
        readOnly={!canRecord}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        onChange={() => undefined}
        onSubmit={() => {
          if (!disabled) void submit()
        }}
      >
        {!lifecycle ? (
          loadError ? null : (
            <p className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
              <Loader2 className="size-3.5 animate-spin" /> Loading...
            </p>
          )
        ) : (
          <>
            <div className={`${NOTICE} flex flex-wrap items-center gap-x-4 gap-y-1 bg-slate-50/70 dark:bg-white/[0.03]`}>
              <Badge variant={lifecycle.isActive ? "secondary" : "outline"} className="rounded-full px-2 py-0">{statusOf(lifecycle)}</Badge>
              <span>Joined: {showDay(lifecycle.joiningDate)}</span>
              {lifecycle.confirmationDate ? <span>Confirmed: {showDay(lifecycle.confirmationDate)}</span> : null}
              {leftOn ? <span>Last working day: {showDay(leftOn)}</span> : null}
              <span>Paid until: {showDay(paidUntil)}</span>
            </div>

            {scheduled ? (
              <div className={`${AMBER} flex flex-wrap items-center justify-between gap-2`}>
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">
                    {changeLabel(scheduled)} scheduled: {LIFECYCLE_ACTIONS[scheduled.action]?.dateLabel.toLowerCase()} {showDay(scheduled.effectiveFrom)}
                  </p>
                  <p>
                    {lifecycle.isOverdue
                      ? "তারিখ এসে গেছে, কিন্তু পরিবর্তন এখনো কার্যকর হয়নি। প্রতিদিন রাতে আবার চেষ্টা হবে; পরদিনও না হলে Withdraw করে নতুন করে লিখুন।"
                      : "তারিখ এলে নিজে থেকেই কার্যকর হবে। অন্য পরিবর্তন লিখতে আগে এটি Withdraw করুন।"}
                  </p>
                </div>
                {canUpdate ? (
                  <Button type="button" variant="outline" size="sm" className="rounded-lg" disabled={disabled} onClick={() => setCancelTarget(scheduled)}>
                    Withdraw
                  </Button>
                ) : null}
              </div>
            ) : null}

            {canRecord ? (
              <>
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="lifecycle-action" className={HR_FIELD_LABEL_CLASS}>Change *</label>
                  <AppSelect
                    triggerId="lifecycle-action"
                    triggerClassName="h-7 w-full"
                    value={action}
                    onValueChange={(next) => {
                      const picked = next as LifecycleAction
                      const first = firstLifecycleDay(lifecycle, picked)
                      const today = lifecycleDay(lifecycle.today)
                      setError("")
                      // the date starts at today again: another change means another kind of date
                      set({ action: picked, effectiveFrom: first > today ? first : today })
                    }}
                    options={lifecycle.allowedActions.map((item) => ({ value: item, label: LIFECYCLE_ACTIONS[item]?.label ?? item }))}
                    placeholder="Pick the change"
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="lifecycle-date" className={HR_FIELD_LABEL_CLASS}>{action ? LIFECYCLE_ACTIONS[action].dateLabel : "Effective from"} *</label>
                  <AppDatePicker
                    id="lifecycle-date"
                    value={values.effectiveFrom}
                    onValueChange={(effectiveFrom) => set({ effectiveFrom })}
                    min={minDay || undefined}
                    required
                    disabled={disabled || !action}
                    className="h-7 w-full"
                  />
                </div>
                {action ? <p className="text-[11px] text-slate-500 sm:col-span-2 dark:text-slate-400">{LIFECYCLE_ACTIONS[action].help}</p> : null}

                {separating && paidUntil && values.effectiveFrom && values.effectiveFrom < paidUntil ? (
                  <p className={AMBER}>
                    {showDay(paidUntil)} পর্যন্ত বেতন হয়ে গেছে। শেষ কর্মদিবসের পরের দিনগুলোর টাকা ফেরত নিতে Adjustment পে-রোল লাগবে।
                  </p>
                ) : null}
                {action === "REHIRE" && leftOn && (!paidUntil || paidUntil < leftOn) ? (
                  <p className={AMBER}>
                    আগের চাকরির শেষ দিনগুলোর ({showDay(leftOn)} পর্যন্ত) বেতন এখনো হয়নি। পুনর্নিয়োগ কার্যকর হলে সেই দিনগুলো আর হিসাবে আসবে না, তাই আগে Final settlement পে-রোল করুন।
                  </p>
                ) : null}
                {separating && lifecycle.hasLogin ? (
                  <p className={`${NOTICE} text-slate-600 dark:text-slate-300`}>
                    এই কর্মীর লগইন চালু থাকবে। বন্ধ করতে IAM-এর User Setup পেজে তাকে নিষ্ক্রিয় করুন।
                  </p>
                ) : null}

                {moving ? (
                  <>
                    {lookup("company", "New company", { href: "/app-config/core/company", label: "company" }, loadCompanies)}
                    {lookup("department", "New department", DEPARTMENT_LIST_PAGE, loader(loadDepartmentOptions))}
                    {lookup("designation", "New designation", DESIGNATION_LIST_PAGE, loader(loadDesignationOptions))}
                    {lookup("supervisor", "New supervisor", EMPLOYEE_LIST_PAGE, loader(loadEmployeeOptions))}
                    {lookup("grade", "New grade", { href: "/hr-payroll/core/grade", label: "grade" }, loader(loadGradeOptions))}
                    {lookup("payGroup", "New pay group", { href: "/hr-payroll/core/pay-group", label: "pay group" }, loader(loadPayGroupOptions))}
                    {values.company ? (
                      <p className="text-[11px] text-slate-500 sm:col-span-2 dark:text-slate-400">
                        খালি রাখলে নতুন কোম্পানির একই নামের বিভাগ, পদবি, গ্রেড আর পে গ্রুপ বসবে; না থাকলে এখানে বেছে দিতে হবে। ছুটির ব্যালান্সও একই কোডের leave type-এ যাবে।
                      </p>
                    ) : null}
                  </>
                ) : null}
                {separating
                  ? lookup("separationReason", "Separation reason", { href: "/hr-payroll/core/separation-reason", label: "separation reason" }, loader(loadSeparationReasons), "Pick a reason")
                  : null}
                {action ? (
                  <div className="min-w-0 space-y-0.5 sm:col-span-2">
                    <label htmlFor="lifecycle-note" className={HR_FIELD_LABEL_CLASS}>Note</label>
                    <Textarea id="lifecycle-note" rows={2} maxLength={1000} value={values.reason} disabled={disabled} onChange={(event) => set({ reason: event.target.value })} />
                  </div>
                ) : null}
              </>
            ) : null}

            <div className="min-w-0 space-y-1 sm:col-span-2">
              <p className={HR_FIELD_LABEL_CLASS}>History</p>
              {lifecycle.history.length ? (
                <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200/70 [contain:inline-size] dark:border-white/10">
                  <AppGridTable gridId={GRID} columns={COLUMNS} className="w-full">
                    <thead>
                      <tr>
                        <AppGridTh column="change" className={TH}>Change</AppGridTh>
                        <AppGridTh column="from" className={TH}>Date</AppGridTh>
                        <AppGridTh column="details" className={TH}>Details</AppGridTh>
                        <AppGridTh column="by" className={TH}>By</AppGridTh>
                      </tr>
                    </thead>
                    <tbody>
                      {lifecycle.history.map((event) => (
                        <tr key={event.id}>
                          <td className={TD}>
                            <p className="font-medium">{changeLabel(event)}</p>
                            {event.appliedDate ? null : <p className="text-[11px] text-amber-700 dark:text-amber-300">Scheduled</p>}
                          </td>
                          <td className={TD}>{showDay(event.effectiveFrom)}</td>
                          <td className={TD}>
                            {lifecycleDetails(event).map((line, index) => (
                              <p key={index}>{line}</p>
                            ))}
                          </td>
                          <td className={TD}>
                            <p>{event.createdByName || "-"}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{showDay(event.createdDate)}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </AppGridTable>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No changes recorded yet.</p>
              )}
            </div>
          </>
        )}
      </HrFormDialog>

      <HrConfirmDialog
        open={Boolean(cancelTarget)}
        title="Withdraw scheduled change"
        description={cancelTarget ? `${showDay(cancelTarget.effectiveFrom)} তারিখের ${changeLabel(cancelTarget)} বাতিল হবে; কর্মী এখন যেমন আছে তেমনই থাকবে।` : ""}
        confirmLabel="Withdraw"
        destructive
        working={cancelling}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
        onConfirm={() => void confirmCancel()}
      />
    </>
  )
}
