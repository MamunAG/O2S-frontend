"use client"

import { Fragment, useMemo, useState } from "react"
import { ChevronRight } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import {
  APP_REPORT_GROUP_TH_CLASS,
  APP_REPORT_NUM_CLASS,
  APP_REPORT_RULE_CLASS,
  APP_REPORT_TABLE_CLASS,
  APP_REPORT_TABLE_WRAPPER_CLASS,
  APP_REPORT_TD_CLASS,
  APP_REPORT_TH_CLASS,
  APP_REPORT_TOTAL_CLASS,
  APP_REPORT_TOTAL_ROW_CLASS,
} from "@/components/app-report-document"
import { cn } from "@/lib/utils"

import type { PayrollEmployeeRecord, PayrollRunRecord } from "../../operations/operations.types"
import { STEP_LABELS, WARNING_LABELS, day, label, money } from "../payroll.types"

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

/** A sheet amount: two decimals, no currency (the sheet names it once). */
function amount(value: unknown) {
  return numberOf(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** An employee's failure and warnings as one sentence (the Notes cell's hover text). */
function notesOf(record: PayrollEmployeeRecord) {
  return [record.error ? `Calculation failed: ${record.error}` : "", ...(record.warnings ?? []).map((warning) => WARNING_LABELS[warning] ?? label(warning))]
    .filter(Boolean)
    .join(" · ")
}

const SECTION_TITLE_CLASS = "text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
// The shared ruled report table (R36, components/app-report-document.tsx).
const RULE = APP_REPORT_RULE_CLASS
const TH_CLASS = APP_REPORT_TH_CLASS
const TD_CLASS = APP_REPORT_TD_CLASS
const NUM_CLASS = APP_REPORT_NUM_CLASS
const GROUP_TH_CLASS = APP_REPORT_GROUP_TH_CLASS
// The toggle, SL and ID keep their width, so Name can be pinned after them at fixed offsets (R28); in print nothing
// is pinned and the sheet lays itself out to the page.
const PIN = "sticky z-10 print:static"
const PIN_TOGGLE = cn(PIN, "left-0")
const PIN_SL = cn(PIN, "left-[24px]")
const PIN_ID = cn(PIN, "left-[60px]")
const PIN_NAME = cn(PIN, "left-[136px]")
const ROW_BG = "bg-white dark:bg-slate-950"
const TOTAL_BG = APP_REPORT_TOTAL_CLASS

const TYPE_ORDER = ["EARNING", "DEDUCTION", "EMPLOYER_CONTRIBUTION", "INFORMATIONAL"]
const GROUP_LABELS: Record<string, string> = {
  EARNING: "Earnings",
  DEDUCTION: "Deductions",
  EMPLOYER_CONTRIBUTION: "Employer contributions",
  INFORMATIONAL: "Information",
}
const typeRank = (type: string) => (TYPE_ORDER.includes(type) ? TYPE_ORDER.indexOf(type) : TYPE_ORDER.length)

type ComponentColumn = { id: string; code: string; type: string; name: string; sortOrder: number }

/** Every salary component the employees have, by type, then Salary Component Setup's order (the export's order too). */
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
    <div className="grid gap-4 py-1 lg:grid-cols-[0.8fr_1.2fr]">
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
export function SkippedNote({ run }: { run: PayrollRunRecord }) {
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
export function RunHistory({ run }: { run: PayrollRunRecord }) {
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


/**
 * A run's salary sheet: a row per employee (SL, ID, name, designation, department), a column per salary component
 * (grouped Earnings + Gross, Deductions + Total deductions, Net pay, Employer contributions, Information) and a Total
 * row. On screen each row's arrow opens its working and Notes shows failures and warnings; neither is printed.
 */
export function SalarySheetTable({ employees, currency }: { employees: PayrollEmployeeRecord[]; currency: string }) {
  const [openIds, setOpenIds] = useState<string[]>([])
  const toggle = (id: string) => setOpenIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))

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
      { id: "toggle", width: 24, resizable: false },
      { id: "sl", width: 36, resizable: false },
      { id: "code", width: 76, resizable: false },
      { id: "name", width: 170 },
      { id: "designation", width: 130 },
      { id: "department", width: 130 },
      ...(hasAttendance
        ? [
            { id: "payableDays", width: 52 },
            { id: "unpaidLeave", width: 52 },
            { id: "overtime", width: 52 },
            { id: "late", width: 52 },
          ]
        : []),
      ...byType("EARNING").map((column) => ({ id: column.id, width: 92 })),
      { id: "gross", width: 100 },
      ...byType("DEDUCTION").map((column) => ({ id: column.id, width: 92 })),
      { id: "deductions", width: 100 },
      { id: "net", width: 106 },
      ...(hasEmployer ? [...byType("EMPLOYER_CONTRIBUTION").map((column) => ({ id: column.id, width: 92 })), { id: "employer", width: 100 }] : []),
      ...byType("INFORMATIONAL").map((column) => ({ id: column.id, width: 92 })),
      ...(hasNotes ? [{ id: "notes", width: 200 }] : []),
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

  const componentHeader = (column: ComponentColumn) => (
    <AppGridTh key={column.id} column={column.id} className={cn(TH_CLASS, NUM_CLASS)} title={`${column.name} (${column.code})`}>
      {column.name}
    </AppGridTh>
  )
  const componentCells = (columns: ComponentColumn[], amounts: Map<string, number>) =>
    columns.map((column) => {
      const value = amounts.get(column.id)
      return (
        <td key={column.id} className={cn(TD_CLASS, NUM_CLASS)}>
          {value === undefined ? "-" : amount(value)}
        </td>
      )
    })
  const componentTotalCells = (columns: ComponentColumn[]) =>
    columns.map((column) => (
      <td key={column.id} className={cn(TD_CLASS, NUM_CLASS, TOTAL_BG)}>
        {amount(sheet.componentTotals.get(column.id))}
      </td>
    ))
  const text = (value: string) => (
    <span className="block truncate" title={value}>
      {value || "-"}
    </span>
  )

  return (
    <div className={APP_REPORT_TABLE_WRAPPER_CLASS}>
      <AppGridTable
        gridId="payroll-salary-sheet"
        columns={sheet.gridColumns}
        // print: the sheet fits the page by its content (smaller type, no saved widths), not the screen's column widths
        className={APP_REPORT_TABLE_CLASS}
      >
        <thead>
          <tr>
            <th rowSpan={2} className={cn(TH_CLASS, PIN_TOGGLE, "z-20 px-0 print:hidden")}>
              <span className="sr-only">Show working</span>
            </th>
            <AppGridTh column="sl" rowSpan={2} className={cn(TH_CLASS, PIN_SL, "z-20", NUM_CLASS)}>
              SL
            </AppGridTh>
            <AppGridTh column="code" rowSpan={2} className={cn(TH_CLASS, PIN_ID, "z-20")}>
              ID
            </AppGridTh>
            <AppGridTh column="name" rowSpan={2} className={cn(TH_CLASS, PIN_NAME, "z-20")}>
              Employee name
            </AppGridTh>
            <AppGridTh column="designation" rowSpan={2} className={TH_CLASS}>
              Designation
            </AppGridTh>
            <AppGridTh column="department" rowSpan={2} className={TH_CLASS}>
              Department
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
            <AppGridTh column="net" rowSpan={2} className={cn(TH_CLASS, NUM_CLASS)}>
              Net payable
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
              <AppGridTh column="notes" rowSpan={2} className={cn(TH_CLASS, "print:hidden")}>
                Notes
              </AppGridTh>
            ) : null}
          </tr>
          <tr>
            {sheet.hasAttendance ? (
              <>
                <AppGridTh column="payableDays" className={cn(TH_CLASS, NUM_CLASS)} title="Payable days">
                  Days
                </AppGridTh>
                <AppGridTh column="unpaidLeave" className={cn(TH_CLASS, NUM_CLASS)} title="Unpaid leave days">
                  Unpaid lv
                </AppGridTh>
                <AppGridTh column="overtime" className={cn(TH_CLASS, NUM_CLASS)} title="Approved overtime hours">
                  OT hrs
                </AppGridTh>
                <AppGridTh column="late" className={cn(TH_CLASS, NUM_CLASS)} title="Late minutes">
                  Late min
                </AppGridTh>
              </>
            ) : null}
            {sheet.earnings.map(componentHeader)}
            <AppGridTh column="gross" className={cn(TH_CLASS, NUM_CLASS)}>
              Gross
            </AppGridTh>
            {sheet.deductions.map(componentHeader)}
            <AppGridTh column="deductions" className={cn(TH_CLASS, NUM_CLASS)}>
              Total
            </AppGridTh>
            {sheet.hasEmployer ? (
              <>
                {sheet.employer.map(componentHeader)}
                <AppGridTh column="employer" className={cn(TH_CLASS, NUM_CLASS)}>
                  Total
                </AppGridTh>
              </>
            ) : null}
            {sheet.informational.map(componentHeader)}
          </tr>
        </thead>
        <tbody>
          {sheet.rows.map(({ record, amounts }, index) => {
            const employee = record.employeeSnapshot
            const calculation = calculationOf(record)
            const isOpen = openIds.includes(record.id)
            const name = textOf(employee, "employeeName") || "Employee"
            const department = [textOf(employee, "departmentName"), textOf(employee, "sectionName")].filter(Boolean).join(" · ")
            return (
              <Fragment key={record.id}>
                <tr className={cn("hover:[&>td]:bg-slate-50 dark:hover:[&>td]:bg-white/5", record.error && "[&>td]:text-red-700 dark:[&>td]:text-red-300")}>
                  <td className={cn(TD_CLASS, PIN_TOGGLE, ROW_BG, "px-0 text-center print:hidden")}>
                    <button
                      type="button"
                      className="inline-flex size-5 items-center justify-center rounded text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? "Hide" : "Show"} the working of ${name}`}
                      title={isOpen ? "Hide the working" : "Show the working and formulas"}
                      onClick={() => toggle(record.id)}
                    >
                      <ChevronRight className={cn("size-3 transition-transform", isOpen && "rotate-90")} />
                    </button>
                  </td>
                  <td className={cn(TD_CLASS, PIN_SL, ROW_BG, NUM_CLASS)}>{index + 1}</td>
                  <td className={cn(TD_CLASS, PIN_ID, ROW_BG, "font-mono")}>{text(textOf(employee, "employeeCode"))}</td>
                  <td className={cn(TD_CLASS, PIN_NAME, ROW_BG, "font-medium")}>{text(name)}</td>
                  <td className={TD_CLASS}>{text(textOf(employee, "designationName"))}</td>
                  <td className={TD_CLASS}>{text(department)}</td>
                  {sheet.hasAttendance ? (
                    <>
                      <td className={cn(TD_CLASS, NUM_CLASS)}>{calculation ? numberOf(calculation.PAYABLE_DAYS) : "-"}</td>
                      <td className={cn(TD_CLASS, NUM_CLASS)}>{calculation ? numberOf(calculation.UNPAID_LEAVE_DAYS) : "-"}</td>
                      <td className={cn(TD_CLASS, NUM_CLASS)}>{calculation ? numberOf(calculation.OVERTIME_HOURS).toFixed(2) : "-"}</td>
                      <td className={cn(TD_CLASS, NUM_CLASS)}>{calculation ? numberOf(calculation.LATE_MINUTES) : "-"}</td>
                    </>
                  ) : null}
                  {componentCells(sheet.earnings, amounts)}
                  <td className={cn(TD_CLASS, NUM_CLASS, "font-semibold")}>{amount(record.grossAmount)}</td>
                  {componentCells(sheet.deductions, amounts)}
                  <td className={cn(TD_CLASS, NUM_CLASS, "font-semibold")}>{amount(record.deductionAmount)}</td>
                  <td className={cn(TD_CLASS, NUM_CLASS, "font-bold")}>{amount(record.netAmount)}</td>
                  {sheet.hasEmployer ? (
                    <>
                      {componentCells(sheet.employer, amounts)}
                      <td className={cn(TD_CLASS, NUM_CLASS, "font-semibold")}>{amount(record.employerContributionAmount)}</td>
                    </>
                  ) : null}
                  {componentCells(sheet.informational, amounts)}
                  {sheet.hasNotes ? (
                    <td className={cn(TD_CLASS, "print:hidden")}>
                      {/* One line, cut with "…": the whole note shows on hover (widen the column to read more). */}
                      <p className="truncate" title={notesOf(record)}>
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
                  <tr className="print:hidden">
                    <td colSpan={sheet.gridColumns.length} className={cn(RULE, "bg-slate-50 px-3 py-2 dark:bg-white/3")}>
                      <div className="sticky left-3 w-fit max-w-[min(1100px,calc(100vw-4rem))] whitespace-normal">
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
          <tr className={APP_REPORT_TOTAL_ROW_CLASS}>
            <td className={cn(TD_CLASS, PIN_TOGGLE, TOTAL_BG, "print:hidden")} />
            <td colSpan={sheet.hasAttendance ? 9 : 5} className={cn(TD_CLASS, TOTAL_BG, "text-right uppercase")}>
              Total ({employees.length} employee{employees.length === 1 ? "" : "s"})
            </td>
            {componentTotalCells(sheet.earnings)}
            <td className={cn(TD_CLASS, NUM_CLASS, TOTAL_BG)}>{amount(sheet.gross)}</td>
            {componentTotalCells(sheet.deductions)}
            <td className={cn(TD_CLASS, NUM_CLASS, TOTAL_BG)}>{amount(sheet.deductionTotal)}</td>
            <td className={cn(TD_CLASS, NUM_CLASS, TOTAL_BG)}>{amount(sheet.net)}</td>
            {sheet.hasEmployer ? (
              <>
                {componentTotalCells(sheet.employer)}
                <td className={cn(TD_CLASS, NUM_CLASS, TOTAL_BG)}>{amount(sheet.employerTotal)}</td>
              </>
            ) : null}
            {componentTotalCells(sheet.informational)}
            {sheet.hasNotes ? <td className={cn(TD_CLASS, TOTAL_BG, "print:hidden")} /> : null}
          </tr>
        </tfoot>
      </AppGridTable>
    </div>
  )
}
