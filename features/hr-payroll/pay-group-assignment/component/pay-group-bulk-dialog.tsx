"use client"

import { useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxLoadResult, AppComboboxOption } from "@/components/app-combobox"
import { AppCombobox } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Input } from "@/components/ui/input"
import {
  bulkFilterQuery,
  EMPTY_BULK_FILTERS,
  HrBulkEmployeeFilters,
  HrBulkEmployeeGrid,
  useBulkTicks,
  type HrBulkEmployee,
  type HrBulkList,
} from "../../shared/hr-bulk-employees"
import { hrRequest, type HrRequestContext } from "../../shared/hr-api"
import { HR_FIELD_LABEL_CLASS, HrFormDialog } from "../../shared/hr-form-dialog"
import { PAY_GROUP_LIST_PAGE } from "../../shared/hr-options"
import { useHrLoad } from "../../shared/use-hr-load"

const BASE = "/api/v1/hr/pay-group-assignment/bulk"

type BulkRow = HrBulkEmployee & {
  /** The pay group on the chosen day. */
  currentPayGroupId?: string | null
  currentPayGroupName?: string | null
  currentFrom?: string | null
}

const NO_EMPLOYEES: HrBulkList<BulkRow> = { total: 0, limit: 0, employees: [] }

/**
 * One pay group for many employees from a day, picked by department, designation, grade, pay group and company. Those with no
 * pay group are ticked at first. All are saved together, or none. Mounted only while open.
 */
export function PayGroupBulkDialog({
  apiUrl,
  organizationId,
  context,
  handleError,
  loadPayGroups,
  onClose,
  onSaved,
}: {
  apiUrl: string
  organizationId: string
  context: () => HrRequestContext
  handleError: (error: unknown, fallback: string, showToast?: boolean) => string
  loadPayGroups: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onClose: () => void
  onSaved: () => void
}) {
  const [payGroup, setPayGroup] = useState<AppComboboxOption | null>(null)
  const [effectiveFrom, setEffectiveFrom] = useState("")
  const [remarks, setRemarks] = useState("")
  const [filters, setFilters] = useState(EMPTY_BULK_FILTERS)
  const [reload, setReload] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const query = { ...bulkFilterQuery(filters), effectiveFrom, newPayGroupId: payGroup?.value }
  const { data: list, loading, error: loadError } = useHrLoad<HrBulkList<BulkRow>>(
    organizationId && effectiveFrom ? JSON.stringify([organizationId, query, reload]) : null,
    () => hrRequest<HrBulkList<BulkRow>>(context(), `${BASE}/employees`, { query }),
    NO_EMPLOYEES,
    (caught) => handleError(caught, "Unable to load the employees."),
  )
  const ticks = useBulkTicks(list.employees, (row) => !row.currentPayGroupId)

  async function submit() {
    if (!payGroup) return setError("Pick the pay group.")
    if (!effectiveFrom) return setError("Pick the effective from date.")
    if (loading) return setError("The employees are still loading. Try again in a moment.")
    if (loadError) return setError(loadError)
    if (!ticks.ticked.length) return setError("Tick at least one employee.")
    setSubmitting(true)
    setError("")
    try {
      const saved = await hrRequest<{ assigned: number }>(context(), BASE, {
        method: "POST",
        body: JSON.stringify({ payGroupId: payGroup.value, effectiveFrom, remarks: remarks.trim() || null, employeeIds: ticks.ticked.map((row) => row.employeeId) }),
      })
      toast.success(`${payGroup.label} assigned to ${saved.assigned} employee${saved.assigned === 1 ? "" : "s"}.`)
      onSaved()
    } catch (caught) {
      setError(handleError(caught, "Unable to save the pay groups.", false))
      setReload((current) => current + 1)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <HrFormDialog
      open
      title="Bulk assign pay group"
      description="একসাথে অনেক কর্মীকে একটি পে গ্রুপে দিন: Department, Designation, Grade বা এখনকার Pay group দিয়ে বেছে নিন।"
      contentClassName="sm:max-w-6xl"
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
            <label className={HR_FIELD_LABEL_CLASS}>New pay group *</label>
            <AppListPageLink href={PAY_GROUP_LIST_PAGE.href} label={PAY_GROUP_LIST_PAGE.label} />
          </div>
          <AppCombobox value={payGroup} onValueChange={setPayGroup} loadItems={loadPayGroups} placeholder="Pick pay group" disabled={submitting} inputClassName="h-7" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <label className={HR_FIELD_LABEL_CLASS}>Effective from *</label>
          <AppDatePicker value={effectiveFrom} onValueChange={setEffectiveFrom} required disabled={submitting} className="h-7 w-full" />
        </div>
        <div className="min-w-0 space-y-0.5 sm:col-span-2">
          <label htmlFor="pay-group-bulk-remarks" className={HR_FIELD_LABEL_CLASS}>Remarks</label>
          <Input id="pay-group-bulk-remarks" value={remarks} maxLength={500} disabled={submitting} onChange={(event) => setRemarks(event.target.value)} />
        </div>
        <p className="text-[11px] text-slate-500 sm:col-span-2 lg:col-span-4 dark:text-slate-400">পে-রোল হয় পিরিয়ডের শেষ দিনের পে গ্রুপ ধরে, তাই মাসের প্রথম দিন থেকে দেওয়া ভালো।</p>
      </div>
      <div className="min-w-0 sm:col-span-2">
        <HrBulkEmployeeFilters apiUrl={apiUrl} organizationId={organizationId} filters={filters} disabled={submitting} onChange={setFilters} />
      </div>
      <div className="min-w-0 sm:col-span-2">
        {effectiveFrom ? (
          <HrBulkEmployeeGrid
            gridId="hr-pay-group-bulk"
            list={list}
            loading={loading}
            disabled={submitting}
            ticks={ticks}
            columns={[
              {
                id: "current",
                header: "Pay group on that day",
                width: 190,
                render: (row) =>
                  row.currentPayGroupId ? (
                    <>
                      <p>{row.currentPayGroupName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.currentFrom ? `From ${row.currentFrom.slice(0, 10)}` : "Since joining"}</p>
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
                  ) : ticks.isTicked(row) ? (
                    `${payGroup?.label ?? "New pay group"} from ${effectiveFrom}`
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">No change</span>
                  ),
              },
            ]}
          />
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Effective from তারিখ দিলে এখানে কর্মীদের তালিকা আসবে। কোনো ফিল্টার না দিলে সব সক্রিয় কর্মী দেখাবে।
          </p>
        )}
      </div>
    </HrFormDialog>
  )
}
