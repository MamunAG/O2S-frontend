"use client"

import { useState } from "react"
import { toast } from "sonner"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { addDays, period } from "../../salary-structure/salary-structure.types"
import { hrRequest, type HrRequestContext } from "../../shared/hr-api"
import {
  bulkFilterQuery,
  EMPTY_BULK_FILTERS,
  HrBulkEmployeeFilters,
  HrBulkEmployeeGrid,
  HrBulkEmployeePanel,
  useBulkTicks,
  type HrBulkEmployee,
  type HrBulkList,
} from "../../shared/hr-bulk-employees"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { SHIFT_LIST_PAGE } from "../../shared/hr-options"
import { useHrLoad } from "../../shared/use-hr-load"
import { WEEK_DAYS } from "../roster.types"
import { WeeklyOffDaysField } from "./weekly-off-days-field"

const BASE = "/api/v1/hr/rosters/bulk"

type BulkRow = HrBulkEmployee & {
  /** The roster the new one ends; none = a first roster. */
  currentRosterId?: string | null
  currentShiftName?: string | null
  currentFrom?: string | null
  currentTo?: string | null
  currentWeeklyOffDays?: number[] | null
}

const NO_EMPLOYEES: HrBulkList<BulkRow> = { total: 0, limit: 0, employees: [] }

/**
 * One shift, period and weekly off for many employees, picked by department, designation, grade and pay group from the
 * URL's company. Those with no roster are ticked at first; ticking someone who has one ends it the day before. All are saved together, or none.
 * Mounted only while open.
 */
export function RosterBulkDialog({
  apiUrl,
  organizationId,
  context,
  handleError,
  loadShifts,
  onClose,
  onSaved,
}: {
  apiUrl: string
  organizationId: string
  context: () => HrRequestContext
  handleError: (error: unknown, fallback: string, showToast?: boolean) => string
  loadShifts: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onClose: () => void
  onSaved: () => void
}) {
  const [shift, setShift] = useState<AppComboboxOption | null>(null)
  const [weeklyOffDays, setWeeklyOffDays] = useState([5])
  const [effectiveFrom, setEffectiveFrom] = useState("")
  const [effectiveTo, setEffectiveTo] = useState("")
  const [filters, setFilters] = useState(EMPTY_BULK_FILTERS)
  const [reload, setReload] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  // Who may get it depends on the period, so the list waits for a valid one.
  const periodProblem = effectiveTo && effectiveTo < effectiveFrom ? "Effective to cannot be before effective from." : ""
  const query = { ...bulkFilterQuery(filters), effectiveFrom, effectiveTo: effectiveTo || undefined }
  const { data: list, loading, error: loadError } = useHrLoad<HrBulkList<BulkRow>>(
    organizationId && effectiveFrom && !periodProblem ? JSON.stringify([organizationId, query, reload]) : null,
    () => hrRequest<HrBulkList<BulkRow>>(context(), `${BASE}/employees`, { query }),
    NO_EMPLOYEES,
    (caught) => handleError(caught, "Unable to load the employees."),
  )
  const ticks = useBulkTicks(list.employees, (row) => !row.currentRosterId)

  async function submit() {
    if (!shift) return setError("Pick the shift.")
    if (!weeklyOffDays.length) return setError("Pick at least one weekly-off day.")
    if (!effectiveFrom) return setError("Pick the effective from date.")
    if (periodProblem) return setError(periodProblem)
    if (loading) return setError("The employees are still loading. Try again in a moment.")
    if (loadError) return setError(loadError)
    if (!ticks.ticked.length) return setError("Tick at least one employee.")
    setSubmitting(true)
    setError("")
    try {
      const saved = await hrRequest<{ assigned: number; changed: number }>(context(), BASE, {
        method: "POST",
        body: JSON.stringify({
          shiftId: shift.value,
          effectiveFrom,
          effectiveTo: effectiveTo || null,
          weeklyOffDays,
          employees: ticks.ticked.map((row) => ({ employeeId: row.employeeId, currentRosterId: row.currentRosterId || null })),
        }),
      })
      toast.success(`${shift.label} rosters saved: ${saved.assigned} assigned, ${saved.changed} changed.`)
      onSaved()
    } catch (caught) {
      setError(handleError(caught, "Unable to save the rosters.", false))
      setReload((current) => current + 1)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <HrFormDialog
      open
      title="Bulk assign roster"
      description="একসাথে অনেক কর্মীকে একটি শিফট আর সাপ্তাহিক ছুটির দিন দিন: Department, Designation, Grade বা Pay group দিয়ে বেছে নিন।"
      contentClassName="sm:max-w-6xl"
      fillHeight
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel={ticks.ticked.length ? `Save ${ticks.ticked.length} employees` : "Save employees"}
      onOpenChange={(open) => (open ? undefined : onClose())}
      onChange={() => undefined}
      onSubmit={() => void submit()}
    >
      <div className="grid min-w-0 gap-x-3 gap-y-1.5 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1">
            <label className={HR_FIELD_LABEL_CLASS}>Shift *</label>
            <AppListPageLink href={SHIFT_LIST_PAGE.href} label={SHIFT_LIST_PAGE.label} />
          </div>
          <AppCombobox value={shift} onValueChange={setShift} loadItems={loadShifts} placeholder="Pick shift" disabled={submitting} inputClassName="h-7" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <label className={HR_FIELD_LABEL_CLASS}>Effective from *</label>
          <AppDatePicker value={effectiveFrom} onValueChange={setEffectiveFrom} required disabled={submitting} className="h-7 w-full" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <label className={HR_FIELD_LABEL_CLASS}>Effective to</label>
          <AppDatePicker
            value={effectiveTo}
            onValueChange={setEffectiveTo}
            min={effectiveFrom || undefined}
            disabled={submitting}
            placeholder="Open ended"
            className="h-7 w-full"
          />
        </div>
        <WeeklyOffDaysField value={weeklyOffDays} disabled={submitting} onChange={setWeeklyOffDays} />
        <p className="text-[11px] text-slate-500 sm:col-span-2 lg:col-span-4 dark:text-slate-400">
          যার আগে থেকেই রোস্টার আছে তাকে টিক দিলে আগের রোস্টারটি Effective from-এর আগের দিন শেষ হবে। পুরোনো তারিখ থেকে দিলে Attendance
          Management-এ Derive attendance আবার চালান।
        </p>
      </div>
      <div className="min-w-0 sm:col-span-2">
        <HrBulkEmployeeFilters apiUrl={apiUrl} organizationId={organizationId} filters={filters} disabled={submitting} onChange={setFilters} />
      </div>
      <HrBulkEmployeePanel effectiveFrom={effectiveFrom}>
        <HrBulkEmployeeGrid
          gridId="hr-roster-bulk"
          list={list}
          loading={loading}
          disabled={submitting}
          ticks={ticks}
          columns={[
            {
              id: "current",
              header: "Current roster",
              width: 210,
              render: (row) =>
                row.currentFrom ? (
                  <>
                    <p>
                      {row.currentShiftName || "-"}
                      {row.currentWeeklyOffDays?.length ? ` · Off ${row.currentWeeklyOffDays.map((day) => WEEK_DAYS[day]).join(", ")}` : ""}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{period(row.currentFrom, row.currentTo)}</p>
                  </>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">None</span>
                ),
            },
            {
              id: "result",
              header: "On save",
              width: 240,
              render: (row) =>
                row.problem ? (
                  <span className="text-amber-700 dark:text-amber-300">{row.problem}</span>
                ) : !ticks.isTicked(row) ? (
                  <span className="text-slate-500 dark:text-slate-400">No change</span>
                ) : row.currentRosterId ? (
                  `Changed: the current one ends ${addDays(effectiveFrom, -1)}`
                ) : (
                  "First roster"
                ),
            },
          ]}
        />
      </HrBulkEmployeePanel>
    </HrFormDialog>
  )
}
