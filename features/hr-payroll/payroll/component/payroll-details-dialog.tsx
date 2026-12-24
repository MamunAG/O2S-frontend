"use client"

import { AlertTriangle, CalendarDays, Clock3, Landmark, Loader2, ReceiptText, Users } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"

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

/** What a salary was worked out from; null for a bonus, arrears or adjustment (an amount, not a salary) and a reversal's failed rows. */
function calculationOf(record: PayrollEmployeeRecord) {
  const value = record.inputSnapshot?.calculationContext
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

const SECTION_TITLE_CLASS = "text-[11px] font-semibold tracking-wide text-slate-500 uppercase"

function objectOf(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

/** How the period's tax and provident fund came out of the rule pack; nothing when the pack has none. */
function StatutoryWorking({ snapshot, currency }: { snapshot: PayrollEmployeeRecord["inputSnapshot"]; currency: string }) {
  const tax = objectOf(snapshot?.tax)
  const fund = objectOf(snapshot?.providentFund)
  if (!tax && !fund) return null
  const amount = (value: unknown) => money(numberOf(value), currency)
  const rows: Array<[string, string]> = tax
    ? [
        [`Taxable income paid before (from ${day(textOf(tax, "yearStart"))})`, amount(tax.earlierIncome)],
        ["This period", amount(tax.thisPeriod)],
        [`${numberOf(tax.periodsLeft)} more period(s) × ${amount(tax.regularPeriod)}`, amount(numberOf(tax.periodsLeft) * numberOf(tax.regularPeriod))],
        ["Estimated income of the tax year", amount(tax.annualIncome)],
        ["Exempt part of the salary", `− ${amount(tax.exemption)}`],
        ["Tax-free limit", `− ${amount(tax.taxFreeLimit)}`],
        ["Tax of the year", amount(tax.annualTax)],
        ["Withheld before", `− ${amount(tax.withheld)}`],
        [`Tax this period (the rest ÷ ${numberOf(tax.periodsLeft) + 1})`, amount(tax.deduction)],
      ]
    : []
  return (
    <div className="mt-3 space-y-3">
      {tax ? (
        <div>
          <h4 className={SECTION_TITLE_CLASS}>Income tax</h4>
          <dl className="mt-1.5 space-y-0.5">
            {rows.map(([name, value], index) => (
              <div key={name} className={`flex items-start justify-between gap-3 ${index === 3 || index === 6 || index === 8 ? "border-t pt-0.5 font-semibold" : ""}`}>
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
              ? `Employee ${amount(fund.employee)} · employer ${amount(fund.employer)}, on ${textOf(fund, "basis")} ${amount(fund.basisAmount)}`
              : "Not a member yet (Provident fund eligible is off on Employee Setup, or the service is too short)."}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/** The employees the calculation left out, each with why, and every step of the run with its comment. */
function RunNotes({ run }: { run: PayrollRunRecord }) {
  const skipped = run.snapshotMetadata?.skipped ?? []
  const history = run.history ?? []
  return (
    <>
      {skipped.length ? (
        <section className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <h3 className="font-semibold">{skipped.length} employee(s) not in this run</h3>
          <ul className="space-y-0.5">
            {skipped.map((item) => (
              <li key={item.employeeId} className="wrap-break-word">
                <span className="font-medium">{[item.employeeCode, item.employeeName].filter(Boolean).join(" · ")}</span>: {item.message}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {history.length ? (
        <section className="rounded-xl border p-3">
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
      ) : null}
    </>
  )
}

/** A run's totals and each employee's pay with its components and formulas, read only. */
export function PayrollDetailsDialog({
  open,
  run,
  employees,
  loading,
  error,
  total,
  hasMore,
  loadingMore,
  onShowMore,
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
  onShowMore: () => void
  onOpenChange: (open: boolean) => void
}) {
  const totals = run?.totals
  const currency = run?.currency || "BDT"
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-6xl">
        <div className="flex max-h-[90dvh] flex-col sm:max-h-[calc(100vh-2rem)]">
          <div className={HR_DIALOG_HEADER_CLASS}>
            <DialogHeader className="gap-0.5">
              <DialogTitle>
                Salary details{run ? ` · ${run.companyName ?? ""} · ${day(run.periodStart)} – ${day(run.periodEnd)}` : ""}
              </DialogTitle>
              <DialogDescription>প্রত্যেক কর্মীর মোট, কর্তন, নিট বেতন আর কোন ফর্মুলায় কত এল।</DialogDescription>
            </DialogHeader>
            {error ? <p className={HR_DIALOG_ERROR_CLASS}>{error}</p> : null}
          </div>
          <ScrollArea className={HR_SCROLL_AREA_CLASS} viewportClassName={HR_SCROLL_VIEWPORT_CLASS}>
            <div className="space-y-4 px-6 py-4 text-xs">
              {run ? (
                <>
                  <p className="text-slate-500 dark:text-slate-400">
                    {run.payGroupName} · {scopeLabel(run)} · {label(run.runType)} · {label(run.status)} · pay {day(run.paymentDate)}
                  </p>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                    {[
                      { label: "Employees", value: String(totals?.employees ?? employees.length), icon: Users },
                      { label: "Gross", value: money(totals?.gross, currency), icon: Landmark },
                      { label: "Deductions", value: money(totals?.deductions, currency), icon: AlertTriangle },
                      { label: "Net pay", value: money(totals?.net, currency), icon: ReceiptText },
                      { label: "Failed", value: String(totals?.failed ?? employees.filter((item) => item.error).length), icon: AlertTriangle },
                    ].map((item) => (
                      <div key={item.label} className="min-w-0 rounded-xl border bg-slate-50/70 p-3 dark:bg-white/[0.03]">
                        <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <item.icon className="size-3.5" />
                          {item.label}
                        </p>
                        <p className="mt-0.5 truncate text-base font-semibold tabular-nums">{item.value}</p>
                      </div>
                    ))}
                  </div>
                  <RunNotes run={run} />
                </>
              ) : null}
              {loading ? (
                <div className="flex min-h-40 items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="size-5 animate-spin" />
                  Loading salary details…
                </div>
              ) : null}
              {!loading && !employees.length && !error ? (
                <p className="rounded-xl border border-dashed p-8 text-center text-slate-500">Calculate this run to work out each employee&apos;s pay.</p>
              ) : null}
              {!loading
                ? employees.map((record) => {
                    const employee = record.employeeSnapshot
                    const calculation = calculationOf(record)
                    const placement = [textOf(employee, "departmentName"), textOf(employee, "sectionName"), textOf(employee, "designationName")].filter(Boolean)
                    return (
                      <section key={record.id} className="overflow-hidden rounded-xl border">
                        <div className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold">{textOf(employee, "employeeName") || "Employee"}</h3>
                              <Badge variant="outline" className="rounded-md font-mono text-[10px]">
                                {textOf(employee, "employeeCode") || "-"}
                              </Badge>
                              {record.error ? <Badge variant="destructive">Calculation failed</Badge> : null}
                            </div>
                            <p className="mt-0.5 text-slate-500">{placement.join(" · ") || "No department recorded"}</p>
                          </div>
                          <div className="grid grid-cols-3 gap-4 text-right">
                            <div>
                              <p className="text-[10px] tracking-wide text-slate-500 uppercase">Gross</p>
                              <p className="font-semibold tabular-nums">{money(record.grossAmount, currency)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] tracking-wide text-slate-500 uppercase">Deduction</p>
                              <p className="font-semibold text-amber-700 tabular-nums dark:text-amber-300">{money(record.deductionAmount, currency)}</p>
                            </div>
                            <div>
                              <p className="text-[10px] tracking-wide text-slate-500 uppercase">Net pay</p>
                              <p className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">{money(record.netAmount, currency)}</p>
                            </div>
                          </div>
                        </div>
                        {record.error ? (
                          <div className="border-t border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">{record.error}</div>
                        ) : null}
                        <div className="grid gap-4 border-t p-3 lg:grid-cols-[0.8fr_1.2fr]">
                          <div className="min-w-0">
                            <h4 className={SECTION_TITLE_CLASS}>{calculation ? "Attendance, leave and loans" : "Note"}</h4>
                            {calculation ? null : <p className="mt-2 wrap-break-word">{textOf(record.inputSnapshot, "note") || "-"}</p>}
                            {calculation ? (
                              <div className="mt-2 grid grid-cols-2 gap-2">
                                {[
                                  { label: "Employed / calendar days", value: `${numberOf(calculation.EMPLOYED_DAYS ?? calculation.CALENDAR_DAYS)} / ${numberOf(calculation.CALENDAR_DAYS)}`, icon: CalendarDays },
                                  { label: "Payable days", value: String(numberOf(calculation.PAYABLE_DAYS)), icon: CalendarDays },
                                  { label: "Unpaid leave", value: String(numberOf(calculation.UNPAID_LEAVE_DAYS)), icon: CalendarDays },
                                  { label: "Approved OT hours", value: numberOf(calculation.OVERTIME_HOURS).toFixed(2), icon: Clock3 },
                                  { label: "Late minutes", value: String(numberOf(calculation.LATE_MINUTES)), icon: Clock3 },
                                  { label: "Loan deduction", value: money(record.inputSnapshot?.loanDeducted ?? calculation.LOAN_DEDUCTION, currency), icon: Landmark },
                                  { label: "Loan outstanding", value: money(calculation.LOAN_OUTSTANDING, currency), icon: Landmark },
                                ].map((item) => (
                                  <div key={item.label} className="min-w-0 rounded-lg bg-slate-100/70 p-2 dark:bg-white/5">
                                    <p className="flex items-center gap-1 text-[11px] text-slate-500">
                                      <item.icon className="size-3" />
                                      {item.label}
                                    </p>
                                    <p className="mt-0.5 truncate font-semibold tabular-nums">{item.value}</p>
                                  </div>
                                ))}
                              </div>
                            ) : null}
                            <StatutoryWorking snapshot={record.inputSnapshot} currency={currency} />
                            {record.warnings?.length ? (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {record.warnings.map((warning) => (
                                  <Badge key={warning} variant="outline" className="border-amber-300 bg-amber-50 text-[10px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                                    {WARNING_LABELS[warning] ?? label(warning)}
                                  </Badge>
                                ))}
                              </div>
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <h4 className={SECTION_TITLE_CLASS}>Salary components and formulas</h4>
                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                              {(record.lines ?? []).map((line) => (
                                <div key={line.id} className="min-w-0 rounded-lg border p-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="truncate font-medium">{line.componentName}</p>
                                      <p className="font-mono text-[10px] text-slate-500">
                                        {line.componentCode} · {label(line.type)}
                                      </p>
                                    </div>
                                    <p className={line.type === "DEDUCTION" ? "font-semibold text-amber-700 tabular-nums dark:text-amber-300" : "font-semibold tabular-nums"}>
                                      {money(line.amount, currency)}
                                    </p>
                                  </div>
                                  <p className="mt-1.5 truncate rounded bg-slate-100/70 px-2 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-white/5" title={line.formula}>
                                    {line.formula}
                                  </p>
                                </div>
                              ))}
                              {!record.lines?.length ? <p className="text-slate-500">No component lines.</p> : null}
                            </div>
                          </div>
                        </div>
                      </section>
                    )
                  })
                : null}
              {!loading && hasMore ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="text-slate-500">
                    {employees.length} of {total} employees
                  </span>
                  <Button type="button" variant="outline" size="sm" className="rounded-lg" disabled={loadingMore} onClick={onShowMore}>
                    {loadingMore ? <Loader2 className="size-3 animate-spin" /> : null}
                    Show more
                  </Button>
                </div>
              ) : null}
            </div>
          </ScrollArea>
          <div className={HR_DIALOG_FOOTER_CLASS}>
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
