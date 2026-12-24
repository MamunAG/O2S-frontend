"use client"

import { useState } from "react"
import { toast } from "sonner"

import { AppDatePicker } from "@/components/app-date-picker"
import { APP_FORM_SECTION_BUTTON_CLASS } from "@/components/app-form-section"
import { appGridCell } from "@/components/app-grid-keyboard"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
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
import { useHrLoad } from "../../shared/use-hr-load"
import { addDays, money, period, structureLabel, type StructureRow } from "../../salary-structure/salary-structure.types"

const BASE = "/api/v1/hr/salary-assignment/bulk"
const GRID = "hr-salary-bulk"

type BulkRow = HrBulkEmployee & {
  /** The salary the new one ends; none = a first salary. */
  currentAssignmentId?: string | null
  currentStructure?: string | null
  currentBaseAmount?: number | null
  currentCurrency?: string | null
  currentFrom?: string | null
  currentTo?: string | null
  currentOverrides?: Record<string, number> | null
}

const NO_EMPLOYEES: HrBulkList<BulkRow> = { total: 0, limit: 0, employees: [] }

/**
 * One salary structure for many employees, picked by department, designation, grade, pay group and company. Each has their own
 * base amount. Someone who already has a salary is not ticked at first; ticked, it is a revision (the old one ends the day
 * before). All are saved together, or none. Mounted only while open.
 */
export function SalaryBulkDialog({
  apiUrl,
  organizationId,
  structures,
  context,
  handleError,
  onClose,
  onSaved,
}: {
  apiUrl: string
  organizationId: string
  structures: StructureRow[]
  context: () => HrRequestContext
  handleError: (error: unknown, fallback: string, showToast?: boolean) => string
  onClose: () => void
  onSaved: () => void
}) {
  const [salaryStructureId, setSalaryStructureId] = useState("")
  const [effectiveFrom, setEffectiveFrom] = useState("")
  const [effectiveTo, setEffectiveTo] = useState("")
  const [currency, setCurrency] = useState("")
  const [keepOverrides, setKeepOverrides] = useState(true)
  const [filters, setFilters] = useState(EMPTY_BULK_FILTERS)
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [fill, setFill] = useState("")
  const [reload, setReload] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  // Who may get it depends on the day, so the list waits for it.
  const query = {
    ...bulkFilterQuery(filters),
    effectiveFrom,
    effectiveTo: effectiveTo || undefined,
    salaryStructureId: salaryStructureId || undefined,
    keepOverrides,
  }
  const { data: list, loading, error: loadError } = useHrLoad<HrBulkList<BulkRow>>(
    organizationId && effectiveFrom ? JSON.stringify([organizationId, query, reload]) : null,
    () => hrRequest<HrBulkList<BulkRow>>(context(), `${BASE}/employees`, { query }),
    NO_EMPLOYEES,
    (caught) => handleError(caught, "Unable to load the employees."),
  )
  const ticks = useBulkTicks(list.employees, (row) => !row.currentAssignmentId)
  const amountOf = (row: BulkRow) => amounts[row.employeeId] ?? (row.currentBaseAmount != null ? String(row.currentBaseAmount) : "")
  const options = structures.filter((item) => item.isActive).map((item) => ({ value: item.id, label: structureLabel(item) }))
  const hasOverrides = list.employees.some((row) => Object.keys(row.currentOverrides ?? {}).length > 0)

  function fillTicked() {
    if (!fill || loading) return
    setAmounts((current) => ({ ...current, ...Object.fromEntries(ticks.ticked.map((row) => [row.employeeId, fill])) }))
  }

  async function submit() {
    if (!salaryStructureId) return setError("Pick an active salary structure.")
    if (!effectiveFrom) return setError("Pick the effective from date.")
    if (effectiveTo && effectiveTo < effectiveFrom) return setError("Effective to cannot be before effective from.")
    if (loading) return setError("The employees are still loading. Try again in a moment.")
    if (loadError) return setError(loadError)
    if (!ticks.ticked.length) return setError("Tick at least one employee.")
    const missing = ticks.ticked.filter((row) => {
      const amount = amountOf(row)
      return !amount || !Number.isFinite(Number(amount)) || Number(amount) < 0
    })
    if (missing.length)
      return setError(`Enter the base amount of ${missing.length === 1 ? missing[0].employeeName : `${missing.length} ticked employees (first: ${missing[0].employeeName})`}.`)
    setSubmitting(true)
    setError("")
    try {
      const saved = await hrRequest<{ assigned: number; revised: number }>(context(), BASE, {
        method: "POST",
        body: JSON.stringify({
          salaryStructureId,
          effectiveFrom,
          effectiveTo: effectiveTo || null,
          currency: currency.trim().toUpperCase() || null,
          keepOverrides,
          employees: ticks.ticked.map((row) => ({
            employeeId: row.employeeId,
            baseAmount: Number(amountOf(row)),
            currentAssignmentId: row.currentAssignmentId || null,
          })),
        }),
      })
      toast.success(`Salaries saved: ${saved.assigned} assigned, ${saved.revised} revised.`)
      onSaved()
    } catch (caught) {
      setError(handleError(caught, "Unable to save the salaries.", false))
      setReload((current) => current + 1)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <HrFormDialog
      open
      title="Bulk assign salary"
      description="একসাথে অনেক কর্মীকে একই বেতন কাঠামো দিন: Department, Designation, Grade বা Pay group দিয়ে বেছে নিয়ে প্রত্যেকের মূল বেতন লিখুন।"
      contentClassName="sm:max-w-6xl"
      values={{}}
      submitting={submitting}
      error={error}
      submitLabel={ticks.ticked.length ? `Save ${ticks.ticked.length} salaries` : "Save salaries"}
      onOpenChange={(open) => (open ? undefined : onClose())}
      onChange={() => undefined}
      onSubmit={() => void submit()}
    >
      <div className="grid min-w-0 gap-x-3 gap-y-1.5 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="min-w-0 space-y-0.5 sm:col-span-2">
          <div className="flex items-center gap-1">
            <label className={HR_FIELD_LABEL_CLASS}>Salary structure *</label>
            <AppListPageLink href="/hr-payroll/salary-structure" label="salary structure" />
          </div>
          <AppSelect
            value={salaryStructureId}
            onValueChange={setSalaryStructureId}
            options={options}
            placeholder={options.length ? "Pick an active structure" : "No active structure yet"}
            disabled={submitting}
            triggerClassName="h-7 w-full"
          />
        </div>
        <div className="min-w-0 space-y-0.5">
          <label className={HR_FIELD_LABEL_CLASS}>Effective from *</label>
          <AppDatePicker value={effectiveFrom} onValueChange={setEffectiveFrom} required disabled={submitting} className="h-7 w-full" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <label className={HR_FIELD_LABEL_CLASS}>Effective to</label>
          <AppDatePicker value={effectiveTo} onValueChange={setEffectiveTo} min={effectiveFrom || undefined} disabled={submitting} className="h-7 w-full" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <label htmlFor="salary-bulk-currency" className={HR_FIELD_LABEL_CLASS}>Currency</label>
          <Input id="salary-bulk-currency" value={currency} placeholder="From HR settings" maxLength={3} disabled={submitting} onChange={(event) => setCurrency(event.target.value)} />
        </div>
      </div>
      <div className="min-w-0 sm:col-span-2">
        <HrBulkEmployeeFilters apiUrl={apiUrl} organizationId={organizationId} filters={filters} disabled={submitting} onChange={setFilters} />
      </div>
      {hasOverrides ? (
        <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl border bg-slate-50/70 px-3 py-2 sm:col-span-2 dark:bg-white/[0.03]">
          <div className="min-w-0">
            <p className="text-sm font-medium">Keep component overrides</p>
            <p className="text-xs text-muted-foreground">যাদের বেতনে কোনো উপাদানের নির্দিষ্ট অঙ্ক দেওয়া আছে, নতুন বেতনেও সেই অঙ্ক থাকবে। বন্ধ করলে সব উপাদান ফর্মুলা থেকে হিসাব হবে।</p>
          </div>
          <Switch checked={keepOverrides} onCheckedChange={setKeepOverrides} disabled={submitting} aria-label="Keep component overrides" />
        </div>
      ) : null}
      <div className="min-w-0 sm:col-span-2">
        {effectiveFrom ? (
          <HrBulkEmployeeGrid
            gridId={GRID}
            list={list}
            loading={loading}
            disabled={submitting}
            ticks={ticks}
            actions={
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={fill}
                  placeholder="Same amount"
                  aria-label="Base amount for every ticked employee"
                  disabled={submitting}
                  className="h-6 w-32 text-right text-xs"
                  onChange={(event) => setFill(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return
                    event.preventDefault() // fills, never saves the form
                    fillTicked()
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={APP_FORM_SECTION_BUTTON_CLASS}
                  disabled={submitting || loading || !fill || !ticks.ticked.length}
                  onClick={fillTicked}
                >
                  Fill ticked
                </Button>
              </div>
            }
            columns={[
              { id: "current", header: "Current salary", width: 210, render: (row) => <CurrentSalary row={row} /> },
              {
                id: "amount",
                header: "New base amount",
                width: 140,
                align: "right",
                render: (row, index) =>
                  row.problem ? (
                    "-"
                  ) : (
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={amountOf(row)}
                      aria-label={`Base amount of ${row.employeeName}`}
                      disabled={submitting}
                      className="h-7 text-right text-xs"
                      onChange={(event) => setAmounts((current) => ({ ...current, [row.employeeId]: event.target.value }))}
                      {...appGridCell(GRID, index, 0)}
                    />
                  ),
              },
              {
                id: "result",
                header: "On save",
                width: 210,
                render: (row) =>
                  row.problem ? (
                    <span className="text-amber-700 dark:text-amber-300">{row.problem}</span>
                  ) : !ticks.isTicked(row) ? (
                    <span className="text-slate-500 dark:text-slate-400">No change</span>
                  ) : row.currentAssignmentId ? (
                    `Revised: the current one ends ${addDays(effectiveFrom, -1)}`
                  ) : (
                    "First salary"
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

function CurrentSalary({ row }: { row: BulkRow }) {
  if (!row.currentStructure) return <span className="text-slate-500 dark:text-slate-400">None</span>
  const overrides = Object.entries(row.currentOverrides ?? {})
  return (
    <>
      <p className="tabular-nums">
        {row.currentCurrency} {money(row.currentBaseAmount)}
      </p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {row.currentStructure} · {period(row.currentFrom, row.currentTo)}
      </p>
      {overrides.length ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Overrides: {overrides.map(([code, amount]) => `${code} ${money(amount)}`).join(", ")}</p>
      ) : null}
    </>
  )
}
