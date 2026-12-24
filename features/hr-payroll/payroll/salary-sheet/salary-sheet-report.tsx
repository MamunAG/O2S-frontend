"use client"

import { useEffect, useState } from "react"
import { BadgeCheck, CircleAlert, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { AppReportToolbar } from "@/components/app-report-toolbar"
import { formatAuditDateTime } from "@/components/app-audit-columns"
import { cn } from "@/lib/utils"

import type { PayrollEmployeeRecord, PayrollRunRecord } from "../../operations/operations.types"
import { hrDownload, hrRequest, saveBlob } from "../../shared/hr-api"
import type { HrPaginatedResponse } from "../../shared/hr.types"
import { useHrLoad } from "../../shared/use-hr-load"
import { useHrWorkspace } from "../../shared/use-hr-workspace"
import { day, label, money, scopeLabel } from "../payroll.types"
import { RunHistory, SalarySheetTable, SkippedNote } from "./salary-sheet-table"

/** The API's largest details page: the sheet reads every employee, page by page. */
const PAGE_SIZE = 200

type Sheet = { run: PayrollRunRecord; employees: PayrollEmployeeRecord[] }

/** "1 Dec 2026" from a date or date-time, read as the calendar day it names. */
function longDay(value: string | null | undefined) {
  if (!value) return "-"
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? day(value) : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
}

/** APPROVED and LOCKED runs were approved (a run is locked only after approval); every other status is not. */
function ApprovalStamp({ run }: { run: PayrollRunRecord }) {
  const approved = run.status === "APPROVED" || run.status === "LOCKED"
  // the history is newest first: the approval that counts is the latest
  const step = approved ? run.history?.find((item) => item.action === "approve") : undefined
  return (
    <div
      className={cn(
        "inline-flex flex-col items-center rounded-md border-2 px-4 py-1 [print-color-adjust:exact]",
        approved
          ? "border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300"
          : "border-red-500 text-red-600 dark:border-red-400 dark:text-red-300",
      )}
    >
      <span className="flex items-center gap-1.5 text-sm font-bold tracking-[0.2em] uppercase">
        {approved ? <BadgeCheck className="size-4" /> : <CircleAlert className="size-4" />}
        {approved ? "Approved" : "Not approved"}
      </span>
      <span className="text-[11px] font-medium">
        {approved
          ? step
            ? `${step.actorName || "-"} · ${formatAuditDateTime(step.actionDate)}`
            : label(run.status)
          : `Status: ${label(run.status)}`}
      </span>
    </div>
  )
}

/**
 * A payroll run's salary sheet on a page of its own (opened in a new tab from Salary Processing): the company's name
 * and address, the approval stamp, the run's details and totals, then a row per employee with a column per salary
 * component. R20: Export Excel (the API's file, every employee) and Print (landscape) in the sticky toolbar.
 */
export function SalarySheetReport({ apiUrl, runId }: { apiUrl: string; runId: string }) {
  const { organizationId, context, handleError } = useHrWorkspace(apiUrl)

  const { data, loading, error } = useHrLoad<Sheet | null>(
    organizationId ? JSON.stringify(["salary-sheet", organizationId, runId]) : null,
    async () => {
      const page = (next: number) =>
        hrRequest<HrPaginatedResponse<PayrollEmployeeRecord>>(context(), `/api/v1/hr/payroll-runs/${runId}/details`, {
          query: { page: next, limit: PAGE_SIZE },
        })
      const [run, first] = await Promise.all([hrRequest<PayrollRunRecord>(context(), `/api/v1/hr/payroll-runs/${runId}`), page(1)])
      const employees = [...first.items]
      let meta = first.meta
      while (meta.hasNextPage) {
        const more = await page(meta.page + 1)
        employees.push(...more.items)
        meta = more.meta
      }
      return { run, employees }
    },
    null,
    (caught) => handleError(caught, "Unable to load the salary sheet.", false),
  )
  const run = data?.run ?? null
  const employees = data?.employees ?? []
  const waiting = !organizationId || loading
  const currency = run?.currency || "BDT"

  // The tab's title, which the browser also prints in the page header.
  useEffect(() => {
    if (run) document.title = `Salary Sheet · ${run.companyName ?? ""} · ${day(run.periodStart)} – ${day(run.periodEnd)}`
  }, [run])

  // When this sheet was opened (read once: a render never reads the clock).
  const [openedAt] = useState(() => new Date().toISOString())

  const [exporting, setExporting] = useState(false)
  async function exportSheet() {
    if (!run) return
    setExporting(true)
    try {
      const blob = await hrDownload(context(), `/api/v1/hr/payroll-runs/${run.id}/details/export`)
      saveBlob(blob, `salary-sheet-${day(run.periodStart)}-to-${day(run.periodEnd)}.xlsx`)
      toast.success("Salary sheet downloaded.")
    } catch (caught) {
      handleError(caught, "Unable to export the salary sheet.")
    } finally {
      setExporting(false)
    }
  }

  const summary = waiting
    ? "Loading the salary sheet…"
    : run
      ? `Salary sheet · ${employees.length} employee${employees.length === 1 ? "" : "s"} · amounts in ${currency}`
      : "The salary sheet could not be loaded."

  return (
    <main className="min-h-svh bg-slate-100 text-slate-900 print:bg-white dark:bg-slate-950 dark:text-slate-100">
      {/* A wide sheet prints across the page. */}
      <style>{"@media print { @page { size: landscape; margin: 10mm } }"}</style>
      <AppReportToolbar summary={summary} disabled={waiting || !employees.length} exporting={exporting} onExportExcel={() => void exportSheet()} />

      <div className="mx-auto w-full max-w-450 min-w-0 p-2 sm:p-3 lg:p-4 print:max-w-none print:p-0">
        {waiting ? (
          <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="size-5 animate-spin" />
            Loading the salary sheet…
          </div>
        ) : !run ? (
          <div className="mx-auto mt-16 max-w-md rounded-lg border border-red-200 bg-white p-6 text-center text-sm text-red-700 dark:border-red-500/30 dark:bg-slate-900 dark:text-red-300">
            {error || "This payroll run was not found."}
          </div>
        ) : (
          <article className="app-print-area min-w-0 space-y-4 rounded-lg border border-slate-200/70 bg-white p-3 text-xs shadow-sm sm:p-5 print:rounded-none print:border-0 print:p-0 print:shadow-none dark:border-white/10 dark:bg-slate-950">
            <header className="space-y-1 border-b border-slate-200/70 pb-3 text-center dark:border-white/10">
              <h1 className="text-xl font-bold tracking-tight wrap-break-word sm:text-2xl">{run.companyName || "Company"}</h1>
              {run.companyAddress ? <p className="mx-auto max-w-2xl text-sm whitespace-pre-line wrap-break-word text-slate-600 dark:text-slate-300">{run.companyAddress}</p> : null}
              <p className="pt-2 text-base font-semibold tracking-wide uppercase">Salary Sheet</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {longDay(run.periodStart)} – {longDay(run.periodEnd)}
                {run.runType !== "REGULAR" ? ` · ${label(run.runType)}` : ""}
              </p>
              <div className="pt-1">
                <ApprovalStamp run={run} />
              </div>
            </header>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4 lg:grid-cols-8">
              {[
                ["Pay group", run.payGroupName || "-"],
                ["Employees", scopeLabel(run)],
                ["Run", `${label(run.runType)} · seq ${run.sequence}`],
                ["Frequency", label(run.frequency)],
                ["Payment date", longDay(run.paymentDate)],
                ["Status", label(run.status)],
                ["Paid status", label(run.paidStatus)],
                ["Opened", formatAuditDateTime(openedAt)],
              ].map(([name, value]) => (
                <div key={name} className="min-w-0">
                  <dt className="text-[11px] text-slate-500">{name}</dt>
                  <dd className="truncate font-medium" title={value}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { name: "Employees", value: String(run.totals?.employees ?? employees.length) },
                { name: "Gross", value: money(run.totals?.gross, currency) },
                { name: "Deductions", value: money(run.totals?.deductions, currency) },
                { name: "Net pay", value: money(run.totals?.net, currency) },
              ].map((item) => (
                <div key={item.name} className="min-w-0 rounded-lg border border-slate-200/70 bg-slate-50/70 px-3 py-2 dark:border-white/10 dark:bg-white/3">
                  <p className="text-[11px] text-slate-500">{item.name}</p>
                  <p className="truncate text-sm font-semibold tabular-nums">{item.value}</p>
                </div>
              ))}
            </div>

            <SkippedNote run={run} />

            {employees.length ? (
              <>
                <p className="text-[11px] text-slate-500 print:hidden">
                  টাকার অঙ্ক {currency}-এ। সারির তীর চিহ্নে চাপলে সেই কর্মীর হিসাব আর ফর্মুলা দেখা যাবে; কলামের কিনারা টেনে চওড়া করা যায়।
                </p>
                <SalarySheetTable employees={employees} currency={currency} />
              </>
            ) : (
              <p className="rounded-lg border border-dashed p-8 text-center text-slate-500">Calculate this run to work out each employee&apos;s pay.</p>
            )}

            <div className="print:hidden">
              <RunHistory run={run} />
            </div>
          </article>
        )}
      </div>
    </main>
  )
}
