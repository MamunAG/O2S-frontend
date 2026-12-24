"use client"

import { useState } from "react"
import { toast } from "sonner"

import { AppReportDocument, AppReportTotals, reportAmount, reportDay } from "@/components/app-report-document"
import { amountInWords } from "@/lib/amount-in-words"

import type { PayrollEmployeeRecord, PayrollRunRecord } from "../../operations/operations.types"
import { hrDownload, hrRequest, saveBlob } from "../../shared/hr-api"
import type { HrPaginatedResponse } from "../../shared/hr.types"
import { useHrLoad } from "../../shared/use-hr-load"
import { useHrWorkspace } from "../../shared/use-hr-workspace"
import { day, label, scopeLabel } from "../payroll.types"
import { RunHistory, SalarySheetTable, SkippedNote } from "./salary-sheet-table"

/** The API's largest details page: the sheet reads every employee, page by page. */
const PAGE_SIZE = 200

type Sheet = { run: PayrollRunRecord; employees: PayrollEmployeeRecord[] }

/** "PREPARED" → "Prepared", "UNDER_REVIEW" → "Under review". */
function sentence(value: string | null | undefined) {
  const text = label(value).toLowerCase()
  return text ? text[0].toUpperCase() + text.slice(1) : "-"
}

/**
 * A payroll run's salary sheet, opened in a new tab from Salary Processing (R36): the shared report document (fixed
 * toolbar, company heading, approval stamp, facts, signatures) around a ruled row per employee with a column per salary
 * component and the totals with the net payable in words. Export Excel is the API's file of every employee (R20).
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
  const currency = run?.currency || "BDT"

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

  // the history is newest first: each step that counts is the latest of its kind
  const step = (action: string) => run?.history?.find((item) => item.action === action)
  const signer = (title: string, action: string) => ({ title, name: step(action)?.actorName || null, date: step(action)?.actionDate || null })
  const approved = run?.status === "APPROVED" || run?.status === "LOCKED"
  const approval = step("approve")

  const sum = (pick: (record: PayrollEmployeeRecord) => unknown) => employees.reduce((total, record) => total + (Number(pick(record)) || 0), 0)
  const net = sum((record) => record.netAmount)

  return (
    <AppReportDocument
      title="Salary Sheet"
      documentTitle={run ? `Salary Sheet · ${run.companyName ?? ""} · ${day(run.periodStart)} – ${day(run.periodEnd)}` : undefined}
      toolbar={{
        summary: run ? `Salary sheet · ${employees.length} employee${employees.length === 1 ? "" : "s"} · amounts in ${currency}` : undefined,
        onExportExcel: () => void exportSheet(),
        exporting,
        disabled: !employees.length,
      }}
      loading={!organizationId || loading}
      ready={Boolean(run)}
      error={error || "This payroll run was not found."}
      companyName={run?.companyName || "Company"}
      companyAddress={run?.companyAddress}
      subtitle={
        run ? `For the period ${reportDay(run.periodStart)} to ${reportDay(run.periodEnd)}${run.runType !== "REGULAR" ? ` · ${sentence(run.runType)}` : ""}` : null
      }
      // APPROVED and LOCKED runs were approved (a run is locked only after approval); every other status is not
      stamp={
        run
          ? {
              approved,
              detail: approved ? (approval ? `${approval.actorName || "-"} · ${day(approval.actionDate)}` : sentence(run.status)) : `Status: ${sentence(run.status)}`,
            }
          : null
      }
      facts={
        run
          ? [
              { label: "Pay group", value: run.payGroupName || "-" },
              { label: "Covers", value: scopeLabel(run) },
              { label: "Run", value: `${sentence(run.runType)} #${run.sequence}` },
              { label: "Payment date", value: reportDay(run.paymentDate) },
              { label: "Currency", value: currency },
              { label: "Employees", value: String(employees.length) },
              { label: "Paid status", value: sentence(run.paidStatus) },
            ]
          : []
      }
      signatures={
        employees.length
          ? [signer("Prepared by", "calculate"), signer("Reviewed by", "submit-review"), signer("Approved by", "approve"), { title: "Authorised signatory" }]
          : []
      }
      footerNote={run ? `Run status: ${sentence(run.status)}` : undefined}
      after={run ? <RunHistory run={run} /> : null}
    >
      {run ? (
        <div className="print:hidden">
          <SkippedNote run={run} />
        </div>
      ) : null}
      {employees.length ? (
        <>
          <SalarySheetTable employees={employees} currency={currency} />
          <AppReportTotals
            wordsLabel="Net payable in words"
            words={amountInWords(net, currency)}
            rows={[
              { label: "Total gross", value: reportAmount(sum((record) => record.grossAmount), currency) },
              { label: "Total deductions", value: reportAmount(sum((record) => record.deductionAmount), currency) },
              { label: "Net payable", value: reportAmount(net, currency), strong: true },
            ]}
          />
        </>
      ) : (
        <p className="border border-dashed p-8 text-center text-slate-500">Calculate this run to work out each employee&apos;s pay.</p>
      )}
    </AppReportDocument>
  )
}
