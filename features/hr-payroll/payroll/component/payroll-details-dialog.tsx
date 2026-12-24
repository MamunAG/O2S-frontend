"use client"

import { Fragment, useMemo, useState } from "react"
import { AlertTriangle, ChevronRight, Landmark, Loader2, ReceiptText, Users } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { AppReportToolbar } from "@/components/app-report-toolbar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

import type { PayrollEmployeeRecord, PayrollRunRecord } from "../../operations/operations.types"
import {
  HR_CANCEL_BUTTON_CLASS,
  HR_DIALOG_BUTTONS_CLASS,
  HR_DIALOG_ERROR_CLASS,
  HR_DIALOG_FOOTER_CLASS,
  HR_DIALOG_HEADER_CLASS,
  HR_SCROLL_AREA_CLASS,
  HR_SCROLL_VIEWPORT_CLASS,
} from "../../shared/hr-form-dialog"
import { STEP_LABELS, WARNING_LABELS, day, label, money, scopeLabel } from "../payroll.types"

function numberOf(value: unknown) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function textOf(snapshot: Record<string, unknown> | null | undefined, key: string) {
  const value = snapshot?.[key]
  return typeof value === "string" && value.trim() ? value : ""
}

function objectOf(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

/** What a salary was worked out from; null for a bonus, arrears or adjustment (an amount, not a salary) and a reversal's failed rows. */
function calculationOf(record: PayrollEmployeeRecord) {
  return objectOf(record.inputSnapshot?.calculationContext)
}

/** A sheet amount: two decimals, no currency (the toolbar names it once). */
function amount(value: unknown) {
  return numberOf(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const SECTION_TITLE_CLASS = "text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
const TH_CLASS = "border-b border-slate-200/70 bg-slate-50 px-2 py-1.5 text-left align-bottom font-medium dark:border-white/10 dark:bg-slate-900"
const TD_CLASS = "border-b border-slate-200/70 px-2 py-1 align-top dark:border-white/10"
const NUM_CLASS = "text-right tabular-nums"
const GROUP_TH_CLASS = "border-b border-l border-slate-200/70 bg-slate-100/80 px-2 py-1 text-center text-[11px] font-semibold tracking-wide text-slate-600 uppercase dark:border-white/10 dark:bg-slate-800 dark:text-slate-300"
// The row toggle, SL and Employee stay on the left while the components scroll sideways (R28: the columns before the
// last pinned one keep their width, so the offsets hold).
const PIN_TOGGLE = "sticky left-0 z-10"
const PIN_SL = "sticky left-[28px] z-10"
const PIN_EMPLOYEE = "sticky left-[72px] z-10 border-r"
const ROW_BG = "bg-white dark:bg-slate-950"

const TYPE_ORDER = ["EARNING", "DEDUCTION", "EMPLOYER_CONTRIBUTION", "INFORMATIONAL"]
const GROUP_LABELS: Record<string, string> = {
  EARNING: "Earnings",
  DEDUCTION: "Deductions",
  EMPLOYER_CONTRIBUTION: "Employer contributions",
  INFORMATIONAL: "Information",
}
const typeRank = (type: string) => (TYPE_ORDER.includes(type) ? TYPE_ORDER.indexOf(type) : TYPE_ORDER.length)

type ComponentColumn = { id: string; code: string; type: string; name: string; sortOrder: number }

/** Every salary component the loaded employees have, by type, then Salary Component Setup's order (the export's order too). */
function componentColumns(employees: PayrollEmployeeRecord[]) {
  const columns = new Map<string, ComponentColumn>()
  for (const record of employees) {
    for (const line of record.lines ?? []) {
      const code = line.componentCode.toUpperCase()
      const id = `c:${line.type}:${code}`
      if (!columns.has(id))
        columns.set(id, { id, code, type: line.type, name: line.componentName || code, sortOrder: line.sortOrder ?? Number.MAX_SAFE_INTEGER })
    }
  }
  return [...columns.values()].sort((a, b) => typeRank(a.type) - typeRank(b.type) || a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
}

/** Each employee's amount per component column (absent = the employee's structure has no such component). */
function componentAmounts(record: PayrollEmployeeRecord) {
  const amounts = new Map<string, number>()
  for (const line of record.lines ?? []) {
    const id = `c:${line.type}:${line.componentCode.toUpperCase()}`
    amounts.set(id, (amounts.get(id) ?? 0) + numberOf(line.amount))
  }
  return amounts
}

/** An employee's failure and warnings as one sentence (the Notes cell's hover text). */
function notesOf(record: PayrollEmployeeRecord) {
  return [record.error ? `Calculation failed: ${record.error}` : "", ...(record.warnings ?? []).map((warning) => WARNING_LABELS[warning] ?? label(warning))]
    .filter(Boolean)
    .join(" · ")
}

/** How the period's tax and provident fund came out of the rule pack; nothing when the pack has none. */
function StatutoryWorking({ snapshot, currency }: { snapshot: PayrollEmployeeRecord["inputSnapshot"]; currency: string }) {
  const tax = objectOf(snapshot?.tax)
  const fund = objectOf(snapshot?.providentFund)
  if (!tax && !fund) return null
  const money2 = (value: unknown) => money(numberOf(value), currency)
  const rows: Array<[string, string]> = tax
    ? [
        [`Taxable income paid before (from ${day(textOf(tax, "yearStart"))})`, money2(tax.earlierIncome)],
        ["This period", money2(tax.thisPeriod)],
        [`${numberOf(tax.periodsLeft)} more period(s) × ${money2(tax.regularPeriod)}`, money2(numberOf(tax.periodsLeft) * numberOf(tax.regularPeriod))],
        ["Estimated income of the tax year", money2(tax.annualIncome)],
        ["Exempt part of the salary", `− ${money2(tax.exemption)}`],
        ["Tax-free limit", `− ${money2(tax.taxFreeLimit)}`],
        ["Tax of the year", money2(tax.annualTax)],
        ["Withheld before", `− ${money2(tax.withheld)}`],
        [`Tax this period (the rest ÷ ${numberOf(tax.periodsLeft) + 1})`, money2(tax.deduction)],
      ]
    : []
  return (
    <div className="min-w-0 space-y-3">
      {tax ? (
        <div>
          <h4 className={SECTION_TITLE_CLASS}>Income tax</h4>
          <dl className="mt-1.5 space-y-0.5">
            {rows.map(([name, value], index) => (
              <div key={name} className={cn("flex items-start justify-between gap-3", (index === 3 || index === 6 || index === 8) && "border-t pt-0.5 font-semibold")}>
                <dt className="min-w-0 wrap-break-word text-slate-600 dark:text-slate-300">{name}</dt>
                <dd className="shrink-0 tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
      {fund ? (
        <div>
          <h4 className={SECTION_TITLE_CLASS}>Provident fund</h4>
          <p className="mt-1 wrap-break-word">
            {fund.member === true
              ? `Employee ${money2(fund.employee)} · employer ${money2(fund.employer)}, on ${textOf(fund, "basis")} ${money2(fund.basisAmount)}`
              : "Not a member yet (Provident fund eligible is off on Employee Setup, or the service is too short)."}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/** One employee's working, opened from the row's arrow: attendance and loans, tax and provident fund, each formula. */
function EmployeeWorking({ record, currency }: { record: PayrollEmployeeRecord; currency: string }) {
  const calculation = calculationOf(record)
  return (
    <div className="grid max-w-[1100px] gap-4 py-1 lg:grid-cols-[0.8fr_1.2fr]">
      <div className="min-w-0 space-y-3">
        <div>
          <h4 className={SECTION_TITLE_CLASS}>{calculation ? "Attendance, leave and loans" : "Note"}</h4>
          {calculation ? (
            <dl className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
              {[
                ["Employed / calendar days", `${numberOf(calculation.EMPLOYED_DAYS ?? calculation.CALENDAR_DAYS)} / ${numberOf(calculation.CALENDAR_DAYS)}`],
                ["Loan deduction", money(record.inputSnapshot?.loanDeducted ?? calculation.LOAN_DEDUCTION, currency)],
                ["Loan outstanding", money(calculation.LOAN_OUTSTANDING, currency)],
                ["Employer contribution", money(record.employerContributionAmount, currency)],
              ].map(([name, value]) => (
                <div key={name} className="flex min-w-0 justify-between gap-3">
                  <dt className="min-w-0 truncate text-slate-500">{name}</dt>
                  <dd className="shrink-0 font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-1.5 wrap-break-word">{textOf(record.inputSnapshot, "note") || "-"}</p>
          )}
        </div>
        <StatutoryWorking snapshot={record.inputSnapshot} currency={currency} />
      </div>
      <div className="min-w-0">
        <h4 className={SECTION_TITLE_CLASS}>Formulas</h4>
        <dl className="mt-1.5 space-y-1">
          {(record.lines ?? []).map((line) => (
            <div key={line.id} className="grid min-w-0 grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-baseline gap-2">
              <dt className="truncate font-medium" title={`${line.componentName} (${line.componentCode})`}>
                {line.componentName}
              </dt>
              <dd className="truncate font-mono text-[10px] text-slate-500" title={line.formula}>
                {line.formula || "-"}
              </dd>
              <dd className={cn("tabular-nums", line.type === "DEDUCTION" && "text-amber-700 dark:text-amber-300")}>{amount(line.amount)}</dd>
            </div>
          ))}
          {!record.lines?.length ? <p className="text-slate-500">No component lines.</p> : null}
        </dl>
      </div>
    </div>
  )
}

/** The employees the calculation left out, each with why. */
function SkippedNote({ run }: { run: PayrollRunRecord }) {
  const skipped = run.snapshotMetadata?.skipped ?? []
  if (!skipped.length) return null
  return (
    <section className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <h3 className="font-semibold">{skipped.length} employee(s) not in this run</h3>
      <ul className="space-y-0.5">
        {skipped.map((item) => (
          <li key={item.employeeId} className="wrap-break-word">
            <span className="font-medium">{[item.employeeCode, item.employeeName].filter(Boolean).join(" · ")}</span>: {item.message}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Every step of the run with its comment. */
function RunHistory({ run }: { run: PayrollRunRecord }) {
  const history = run.history ?? []
  if (!history.length) return null
  return (
    <section className="rounded-lg border p-3">
      <h3 className={SECTION_TITLE_CLASS}>History</h3>
      <ol className="mt-2 space-y-1.5">
        {history.map((step) => (
          <li key={step.id} className="min-w-0">
            <p>
              <span className="font-medium">{STEP_LABELS[step.action] ?? label(step.action)}</span>
              {step.fromStatus && step.fromStatus !== step.toStatus ? ` (${label(step.fromStatus)} → ${label(step.toStatus)})` : ""}
              <span className="text-slate-500 dark:text-slate-400">
                {" "}· {step.actorName || "-"} · {formatAuditDateTime(step.actionDate)}
              </span>
            </p>
            {step.comment ? <p className="wrap-break-word text-slate-600 dark:text-slate-300">{step.comment}</p> : null}
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A run's salary sheet (R20 report): a row per employee, a column per salary component, totals; each row opens its working. */
export function PayrollDetailsDialog({
  open,
  run,
  employees,
  loading,
  error,
  total,
  hasMore,
  loadingMore,
  exporting,
  onShowMore,
  onExportExcel,
  onOpenChange,
}: {
  open: boolean
  run: PayrollRunRecord | null
  employees: PayrollEmployeeRecord[]
  loading: boolean
  error: string
  /** The run's employees; the dialog has the first ones until "Show more". */
  total: number
  hasMore: boolean
  loadingMore: boolean
  exporting: boolean
  onShowMore: () => void
  /** The API's .xlsx of the whole sheet (every employee). */
  onExportExcel: () => void
  onOpenChange: (open: boolean) => void
}) {
  const totals = run?.totals
  const currency = run?.currency || "BDT"

  // The opened rows belong to one run: another run starts with every row closed (no reset effect, R2).
  const [expanded, setExpanded] = useState<{ runId: string; ids: string[] }>({ runId: "", ids: [] })
  const openIds = expanded.runId === run?.id ? expanded.ids : []
  const toggle = (id: string) =>
    setExpanded({ runId: run?.id ?? "", ids: openIds.includes(id) ? openIds.filter((item) => item !== id) : [...openIds, id] })

  const sheet = useMemo(() => {
    const components = componentColumns(employees)
    const rows = employees.map((record) => ({ record, amounts: componentAmounts(record) }))
    const hasAttendance = employees.some((record) => calculationOf(record))
    const hasEmployer =
      components.some((column) => column.type === "EMPLOYER_CONTRIBUTION") || employees.some((record) => numberOf(record.employerContributionAmount) !== 0)
    const hasNotes = employees.some((record) => record.error || record.warnings?.length)
    const byType = (type: string) => components.filter((column) => column.type === type)
    const sum = (pick: (row: (typeof rows)[number]) => number) => rows.reduce((result, row) => result + pick(row), 0)
    const componentTotals = new Map(components.map((column) => [column.id, sum((row) => row.amounts.get(column.id) ?? 0)]))

    const gridColumns: AppGridColumn[] = [
      { id: "toggle", width: 28, resizable: false },
      { id: "sl", width: 44, resizable: false },
      { id: "employee", width: 190 },
      { id: "placement", width: 160 },
      ...(hasAttendance
        ? [
            { id: "payableDays", width: 72 },
            { id: "unpaidLeave", width: 72 },
            { id: "overtime", width: 72 },
            { id: "late", width: 72 },
          ]
        : []),
      ...byType("EARNING").map((column) => ({ id: column.id, width: 110 })),
      { id: "gross", width: 120 },
      ...byType("DEDUCTION").map((column) => ({ id: column.id, width: 110 })),
      { id: "deductions", width: 120 },
      { id: "net", width: 130 },
      ...(hasEmployer ? [...byType("EMPLOYER_CONTRIBUTION").map((column) => ({ id: column.id, width: 110 })), { id: "employer", width: 120 }] : []),
      ...byType("INFORMATIONAL").map((column) => ({ id: column.id, width: 110 })),
      ...(hasNotes ? [{ id: "notes", width: 220 }] : []),
    ]

    return {
      rows,
      gridColumns,
      hasAttendance,
      hasEmployer,
      hasNotes,
      earnings: byType("EARNING"),
      deductions: byType("DEDUCTION"),
      employer: byType("EMPLOYER_CONTRIBUTION"),
      informational: byType("INFORMATIONAL"),
      componentTotals,
      gross: sum((row) => numberOf(row.record.grossAmount)),
      deductionTotal: sum((row) => numberOf(row.record.deductionAmount)),
      net: sum((row) => numberOf(row.record.netAmount)),
      employerTotal: sum((row) => numberOf(row.record.employerContributionAmount)),
    }
  }, [employees])

  const componentHeader = (column: ComponentColumn, first: boolean) => (
    <AppGridTh key={column.id} column={column.id} className={cn(TH_CLASS, NUM_CLASS, first && "border-l")} title={`${column.name} (${column.code})`}>
      <span className="block truncate">{column.name}</span>
      <span className="block truncate font-mono text-[10px] font-normal text-slate-500">{column.code}</span>
    </AppGridTh>
  )
  const componentCells = (columns: ComponentColumn[], amounts: Map<string, number>, deduction = false) =>
    columns.map((column, index) => {
      const value = amounts.get(column.id)
      return (
        <td
          key={column.id}
          className={cn(TD_CLASS, NUM_CLASS, index === 0 && "border-l", deduction && value ? "text-amber-700 dark:text-amber-300" : "")}
        >
          {value === undefined ? <span className="text-slate-300 dark:text-slate-600">–</span> : amount(value)}
        </td>
      )
    })
  const componentTotalCells = (columns: ComponentColumn[]) =>
    columns.map((column, index) => (
      <td key={column.id} className={cn(TD_CLASS, NUM_CLASS, index === 0 && "border-l")}>
        {amount(sheet.componentTotals.get(column.id))}
      </td>
    ))

  const shown = employees.length
  const summary = loading
    ? "Loading salary details…"
    : shown
      ? `${shown === total ? `${total}` : `${shown} of ${total}`} employee${total === 1 ? "" : "s"} · amounts in ${currency}${hasMore ? " · Print prints the employees shown; Export Excel has every employee" : ""}`
      : "Calculate this run to see its salary sheet."
  const runTitle = run ? `${run.companyName ?? ""} · ${day(run.periodStart)} – ${day(run.periodEnd)}` : ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl p-0 sm:w-[min(1400px,calc(100vw-2rem))] sm:max-w-[min(1400px,calc(100vw-2rem))]">
        {/* A wide sheet prints across the page. */}
        {open ? <style>{"@media print { @page { size: landscape } }"}</style> : null}
        <div className="flex max-h-[90dvh] min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]">
          <div className={HR_DIALOG_HEADER_CLASS}>
            <DialogHeader className="gap-0.5">
              <DialogTitle>Salary details{runTitle ? ` · ${runTitle}` : ""}</DialogTitle>
              <DialogDescription>
                প্রত্যেক কর্মীর এক সারি, প্রতিটি বেতন উপাদান এক কলামে; সারির তীর চিহ্নে চাপলে সেই কর্মীর হিসাব আর ফর্মুলা দেখা যাবে।
              </DialogDescription>
            </DialogHeader>
            {error ? <p className={HR_DIALOG_ERROR_CLASS}>{error}</p> : null}
          </div>

          {/* R20: the report's toolbar stays above the scrolling sheet. */}
          <AppReportToolbar
            className="px-4"
            summary={summary}
            disabled={loading || !shown}
            exporting={exporting}
            onExportExcel={onExportExcel}
          />

          <ScrollArea className={cn("app-print-area", HR_SCROLL_AREA_CLASS)} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
            <div className="min-w-0 space-y-3 px-3 py-3 text-xs sm:px-4">
              {run ? (
                <>
                  <h2 className="hidden text-base font-semibold print:block">Salary details · {runTitle}</h2>
                  <p className="text-slate-500 dark:text-slate-400">
                    {run.payGroupName} · {scopeLabel(run)} · {label(run.runType)} · {label(run.status)} · pay {day(run.paymentDate)}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    {[
                      { label: "Employees", value: String(totals?.employees ?? total), icon: Users },
                      { label: "Gross", value: money(totals?.gross, currency), icon: Landmark },
                      { label: "Deductions", value: money(totals?.deductions, currency), icon: AlertTriangle },
                      { label: "Net pay", value: money(totals?.net, currency), icon: ReceiptText },
                      { label: "Failed", value: String(totals?.failed ?? employees.filter((item) => item.error).length), icon: AlertTriangle },
                    ].map((item) => (
                      <div key={item.label} className="min-w-0 rounded-lg border bg-slate-50/70 px-3 py-2 dark:bg-white/[0.03]">
                        <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <item.icon className="size-3.5" />
                          {item.label}
                        </p>
                        <p className="mt-0.5 truncate text-sm font-semibold tabular-nums">{item.value}</p>
                      </div>
                    ))}
                  </div>
                  <SkippedNote run={run} />
                </>
              ) : null}

              {loading ? (
                <div className="flex min-h-40 items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="size-5 animate-spin" />
                  Loading salary details…
                </div>
              ) : null}
              {!loading && !shown && !error ? (
                <p className="rounded-lg border border-dashed p-8 text-center text-slate-500">Calculate this run to work out each employee&apos;s pay.</p>
              ) : null}

              {!loading && shown ? (
                <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                  <AppGridTable gridId="payroll-salary-sheet" columns={sheet.gridColumns} className="border-separate border-spacing-0 text-xs">
                    <thead>
                      <tr>
                        <th rowSpan={2} className={cn(TH_CLASS, PIN_TOGGLE, "z-20 px-0")}>
                          <span className="sr-only">Show working</span>
                        </th>
                        <AppGridTh column="sl" rowSpan={2} className={cn(TH_CLASS, PIN_SL, "z-20", NUM_CLASS)}>
                          SL
                        </AppGridTh>
                        <AppGridTh column="employee" rowSpan={2} className={cn(TH_CLASS, PIN_EMPLOYEE, "z-20")}>
                          Employee
                        </AppGridTh>
                        <AppGridTh column="placement" rowSpan={2} className={TH_CLASS}>
                          Department / Designation
                        </AppGridTh>
                        {sheet.hasAttendance ? (
                          <th colSpan={4} className={GROUP_TH_CLASS}>
                            Attendance
                          </th>
                        ) : null}
                        <th colSpan={sheet.earnings.length + 1} className={GROUP_TH_CLASS}>
                          {GROUP_LABELS.EARNING}
                        </th>
                        <th colSpan={sheet.deductions.length + 1} className={GROUP_TH_CLASS}>
                          {GROUP_LABELS.DEDUCTION}
                        </th>
                        <AppGridTh column="net" rowSpan={2} className={cn(TH_CLASS, NUM_CLASS, "border-l")}>
                          Net pay
                        </AppGridTh>
                        {sheet.hasEmployer ? (
                          <th colSpan={sheet.employer.length + 1} className={GROUP_TH_CLASS}>
                            {GROUP_LABELS.EMPLOYER_CONTRIBUTION}
                          </th>
                        ) : null}
                        {sheet.informational.length ? (
                          <th colSpan={sheet.informational.length} className={GROUP_TH_CLASS}>
                            {GROUP_LABELS.INFORMATIONAL}
                          </th>
                        ) : null}
                        {sheet.hasNotes ? (
                          <AppGridTh column="notes" rowSpan={2} className={cn(TH_CLASS, "border-l")}>
                            Notes
                          </AppGridTh>
                        ) : null}
                      </tr>
                      <tr>
                        {sheet.hasAttendance ? (
                          <>
                            <AppGridTh column="payableDays" className={cn(TH_CLASS, NUM_CLASS, "border-l")} title="Payable days">
                              Payable days
                            </AppGridTh>
                            <AppGridTh column="unpaidLeave" className={cn(TH_CLASS, NUM_CLASS)} title="Unpaid leave days">
                              Unpaid leave
                            </AppGridTh>
                            <AppGridTh column="overtime" className={cn(TH_CLASS, NUM_CLASS)} title="Approved overtime hours">
                              OT hours
                            </AppGridTh>
                            <AppGridTh column="late" className={cn(TH_CLASS, NUM_CLASS)} title="Late minutes">
                              Late min
                            </AppGridTh>
                          </>
                        ) : null}
                        {sheet.earnings.map((column, index) => componentHeader(column, index === 0))}
                        <AppGridTh column="gross" className={cn(TH_CLASS, NUM_CLASS, !sheet.earnings.length && "border-l", "font-semibold")}>
                          Gross
                        </AppGridTh>
                        {sheet.deductions.map((column, index) => componentHeader(column, index === 0))}
                        <AppGridTh column="deductions" className={cn(TH_CLASS, NUM_CLASS, !sheet.deductions.length && "border-l", "font-semibold")}>
                          Total deductions
                        </AppGridTh>
                        {sheet.hasEmployer ? (
                          <>
                            {sheet.employer.map((column, index) => componentHeader(column, index === 0))}
                            <AppGridTh column="employer" className={cn(TH_CLASS, NUM_CLASS, !sheet.employer.length && "border-l", "font-semibold")}>
                              Total
                            </AppGridTh>
                          </>
                        ) : null}
                        {sheet.informational.map((column, index) => componentHeader(column, index === 0))}
                      </tr>
                    </thead>
                    <tbody>
                      {sheet.rows.map(({ record, amounts }, index) => {
                        const employee = record.employeeSnapshot
                        const calculation = calculationOf(record)
                        const isOpen = openIds.includes(record.id)
                        const name = textOf(employee, "employeeName") || "Employee"
                        return (
                          <Fragment key={record.id}>
                            <tr className={cn("group/row", record.error && "bg-red-50/60 dark:bg-red-500/5")}>
                              <td className={cn(TD_CLASS, PIN_TOGGLE, ROW_BG, "px-0 text-center")}>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-6 rounded-md print:invisible"
                                  aria-expanded={isOpen}
                                  aria-label={`${isOpen ? "Hide" : "Show"} the working of ${name}`}
                                  title={isOpen ? "Hide the working" : "Show the working and formulas"}
                                  onClick={() => toggle(record.id)}
                                >
                                  <ChevronRight className={cn("size-3.5 transition-transform", isOpen && "rotate-90")} />
                                </Button>
                              </td>
                              <td className={cn(TD_CLASS, PIN_SL, ROW_BG, NUM_CLASS, "text-slate-500")}>{index + 1}</td>
                              <td className={cn(TD_CLASS, PIN_EMPLOYEE, ROW_BG)}>
                                <p className="truncate font-medium" title={name}>
                                  {name}
                                </p>
                                <p className="truncate font-mono text-[10px] text-slate-500">{textOf(employee, "employeeCode") || "-"}</p>
                              </td>
                              <td className={TD_CLASS}>
                                <p className="truncate">{[textOf(employee, "departmentName"), textOf(employee, "sectionName")].filter(Boolean).join(" · ") || "-"}</p>
                                <p className="truncate text-[11px] text-slate-500">{textOf(employee, "designationName") || "-"}</p>
                              </td>
                              {sheet.hasAttendance ? (
                                <>
                                  <td className={cn(TD_CLASS, NUM_CLASS, "border-l")}>{calculation ? numberOf(calculation.PAYABLE_DAYS) : "–"}</td>
                                  <td className={cn(TD_CLASS, NUM_CLASS)}>{calculation ? numberOf(calculation.UNPAID_LEAVE_DAYS) : "–"}</td>
                                  <td className={cn(TD_CLASS, NUM_CLASS)}>{calculation ? numberOf(calculation.OVERTIME_HOURS).toFixed(2) : "–"}</td>
                                  <td className={cn(TD_CLASS, NUM_CLASS)}>{calculation ? numberOf(calculation.LATE_MINUTES) : "–"}</td>
                                </>
                              ) : null}
                              {componentCells(sheet.earnings, amounts)}
                              <td className={cn(TD_CLASS, NUM_CLASS, !sheet.earnings.length && "border-l", "bg-slate-50/70 font-semibold dark:bg-white/[0.03]")}>
                                {amount(record.grossAmount)}
                              </td>
                              {componentCells(sheet.deductions, amounts, true)}
                              <td
                                className={cn(
                                  TD_CLASS,
                                  NUM_CLASS,
                                  !sheet.deductions.length && "border-l",
                                  "bg-slate-50/70 font-semibold text-amber-700 dark:bg-white/[0.03] dark:text-amber-300",
                                )}
                              >
                                {amount(record.deductionAmount)}
                              </td>
                              <td className={cn(TD_CLASS, NUM_CLASS, "border-l bg-emerald-50/60 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300")}>
                                {amount(record.netAmount)}
                              </td>
                              {sheet.hasEmployer ? (
                                <>
                                  {componentCells(sheet.employer, amounts)}
                                  <td className={cn(TD_CLASS, NUM_CLASS, !sheet.employer.length && "border-l", "bg-slate-50/70 font-semibold dark:bg-white/[0.03]")}>
                                    {amount(record.employerContributionAmount)}
                                  </td>
                                </>
                              ) : null}
                              {componentCells(sheet.informational, amounts)}
                              {sheet.hasNotes ? (
                                <td className={cn(TD_CLASS, "border-l")}>
                                  {/* One line, cut with "…": the whole note shows on hover (widen the column to read more). */}
                                  <p className="truncate whitespace-nowrap" title={notesOf(record)}>
                                    {record.error ? <span className="font-medium text-red-700 dark:text-red-300">Calculation failed: {record.error}</span> : null}
                                    {record.error && record.warnings?.length ? " · " : null}
                                    {record.warnings?.length ? (
                                      <span className="text-amber-700 dark:text-amber-300">
                                        {record.warnings.map((warning) => WARNING_LABELS[warning] ?? label(warning)).join(" · ")}
                                      </span>
                                    ) : null}
                                  </p>
                                </td>
                              ) : null}
                            </tr>
                            {isOpen ? (
                              <tr>
                                <td colSpan={sheet.gridColumns.length} className={cn(TD_CLASS, "bg-slate-50/70 px-3 py-2 dark:bg-white/[0.03]")}>
                                  <div className="sticky left-3 w-fit max-w-[min(1100px,calc(100vw-4rem))]">
                                    <EmployeeWorking record={record} currency={currency} />
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="font-semibold">
                        <td className={cn(TD_CLASS, PIN_TOGGLE, "bg-slate-100 dark:bg-slate-800")} />
                        <td className={cn(TD_CLASS, PIN_SL, "bg-slate-100 dark:bg-slate-800")} />
                        <td className={cn(TD_CLASS, PIN_EMPLOYEE, "bg-slate-100 dark:bg-slate-800")}>{hasMore ? `Total of ${shown} shown` : "Total"}</td>
                        <td colSpan={sheet.hasAttendance ? 5 : 1} className={cn(TD_CLASS, "bg-slate-100 dark:bg-slate-800")} />
                        {componentTotalCells(sheet.earnings)}
                        <td className={cn(TD_CLASS, NUM_CLASS, "bg-slate-100 dark:bg-slate-800", !sheet.earnings.length && "border-l")}>{amount(sheet.gross)}</td>
                        {componentTotalCells(sheet.deductions)}
                        <td className={cn(TD_CLASS, NUM_CLASS, "bg-slate-100 text-amber-700 dark:bg-slate-800 dark:text-amber-300", !sheet.deductions.length && "border-l")}>
                          {amount(sheet.deductionTotal)}
                        </td>
                        <td className={cn(TD_CLASS, NUM_CLASS, "border-l bg-emerald-100/70 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200")}>{amount(sheet.net)}</td>
                        {sheet.hasEmployer ? (
                          <>
                            {componentTotalCells(sheet.employer)}
                            <td className={cn(TD_CLASS, NUM_CLASS, "bg-slate-100 dark:bg-slate-800", !sheet.employer.length && "border-l")}>{amount(sheet.employerTotal)}</td>
                          </>
                        ) : null}
                        {componentTotalCells(sheet.informational)}
                        {sheet.hasNotes ? <td className={cn(TD_CLASS, "border-l bg-slate-100 dark:bg-slate-800")} /> : null}
                      </tr>
                    </tfoot>
                  </AppGridTable>
                </div>
              ) : null}

              {!loading && hasMore ? (
                <div className="flex flex-wrap items-center justify-center gap-2 print:hidden">
                  <span className="text-slate-500">
                    {shown} of {total} employees
                  </span>
                  <Button type="button" variant="outline" size="sm" className="rounded-lg" disabled={loadingMore} onClick={onShowMore}>
                    {loadingMore ? <Loader2 className="size-3 animate-spin" /> : null}
                    Show more
                  </Button>
                </div>
              ) : null}

              {run ? <RunHistory run={run} /> : null}
            </div>
          </ScrollArea>
          <div className={cn(HR_DIALOG_FOOTER_CLASS, "print:hidden")}>
            <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
              <Button type="button" variant="outline" className={HR_CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
