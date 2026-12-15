"use client"

import { useCallback, useMemo, useState } from "react"
import { FileDown, Loader2, ReceiptText } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { AppReportToolbar } from "@/components/app-report-toolbar"
import { Button } from "@/components/ui/button"

import { PayslipsDialog } from "./component/payslips-dialog"
import { ReportDownloadsSection } from "./component/report-downloads-section"
import { ReportPreviewSection, type PreviewRow } from "./component/report-preview-section"
import {
  EMPTY_PAYSLIP_VALUES,
  EMPTY_REPORT_FILTERS,
  reportLabel,
  reportQuery,
  type ReportDownload,
  type ReportFilters,
} from "./reports.types"
import { downloadPayslips, downloadReport, getReport } from "../operations/operations.service"
import type { PayrollRunRecord, ReportResult } from "../operations/operations.types"
import { day } from "../payroll/payroll.types"
import { hrRequest, saveBlob } from "../shared/hr-api"
import { loadEmployeeOptions, loadFactoryOptions } from "../shared/hr-options"
import { HrPageHeader } from "../shared/hr-page-header"
import type { HrPaginatedResponse } from "../shared/hr.types"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

const EMPTY_RESULT: ReportResult = {
  items: [],
  meta: { total: 0, page: 1, limit: 20, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
}

export function ReportsWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)

  const loadEmployees = useCallback(
    (params: AppComboboxLoadParams) => loadEmployeeOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )
  const loadFactories = useCallback(
    (params: AppComboboxLoadParams) => loadFactoryOptions({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )
  // Payslips are made from locked runs only.
  const loadRuns = useCallback(
    async ({ query, page, limit }: AppComboboxLoadParams) => {
      const result = await hrRequest<HrPaginatedResponse<PayrollRunRecord>>(context(), "/api/v1/hr/payroll-runs", {
        query: { page, limit, search: query, status: "LOCKED" },
      })
      return {
        items: (result.items ?? []).map((run) => ({
          value: run.id,
          label: [`${day(run.periodStart)} – ${day(run.periodEnd)}`, run.factoryName, run.payGroupName, run.runType].filter(Boolean).join(" · "),
        })),
        hasNextPage: Boolean(result.meta?.hasNextPage),
      }
    },
    [context],
  )

  // --- the report: filters apply at once (R1a), the preview is a page; Export Excel / PDF take every row ---
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_REPORT_FILTERS)
  const [factoryFilter, setFactoryFilter] = useState<AppComboboxOption | null>(null)
  const [employeeFilter, setEmployeeFilter] = useState<AppComboboxOption | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const query = useMemo(() => reportQuery(filters), [filters])
  const { data: result, loading } = useHrLoad<ReportResult>(
    organizationId ? JSON.stringify([filters.type, organizationId, query, page, limit, refreshVersion]) : null,
    () => getReport(context(), filters.type, { ...query, page, limit }),
    EMPTY_RESULT,
    (caught) => handleError(caught, "Unable to load the report."),
  )
  const rows = useMemo<PreviewRow[]>(
    () => (result.items ?? []).map((item, index) => ({ ...item, __rowId: `${result.meta?.page ?? page}-${index}` })),
    [page, result],
  )
  const totalPages = Math.max(1, result.meta?.totalPages ?? 1)
  const total = result.meta?.total ?? rows.length

  const onFilterChange = (next: ReportFilters, picked?: { factory?: AppComboboxOption | null; employee?: AppComboboxOption | null }) => {
    setFilters(next)
    if (picked && "factory" in picked) setFactoryFilter(picked.factory ?? null)
    if (picked && "employee" in picked) setEmployeeFilter(picked.employee ?? null)
    setPage(1)
  }

  const [downloads, setDownloads] = useState<ReportDownload[]>([])
  const remember = (name: string, format: string) =>
    setDownloads((current) => [{ id: crypto.randomUUID(), name, format, createdDate: new Date().toISOString() }, ...current])

  const [exporting, setExporting] = useState<"" | "xlsx" | "pdf">("")
  async function exportReport(format: "xlsx" | "pdf") {
    if (format === "pdf" && filters.language === "bn") {
      toast.error("A Bangla report comes as Excel only. Choose English for the PDF.")
      return
    }
    setExporting(format)
    try {
      const blob = await downloadReport(context(), filters.type, { ...query, format })
      const name = `hr-${filters.type}-${new Date().toISOString().slice(0, 10)}.${format}`
      saveBlob(blob, name)
      remember(name, format)
      toast.success(`${reportLabel(filters.type)} report downloaded.`)
    } catch (caught) {
      handleError(caught, "Unable to download the report.")
    } finally {
      setExporting("")
    }
  }

  // --- bulk payslips ---
  const [payslips, setPayslips] = useState({ open: false, values: EMPTY_PAYSLIP_VALUES, submitting: false, error: "", savedName: "" })
  async function downloadRunPayslips() {
    const { run, format, language } = payslips.values
    if (!run) {
      setPayslips((current) => ({ ...current, error: "Choose a locked payroll run." }))
      return
    }
    setPayslips((current) => ({ ...current, submitting: true, error: "" }))
    try {
      const blob = await downloadPayslips(context(), run.value, language, format)
      const name = `payslips-${run.label.slice(0, 23).replaceAll(" ", "")}.${format}`
      saveBlob(blob, name)
      remember(name, format)
      setPayslips((current) => ({ ...current, submitting: false, savedName: name }))
      toast.success("Payslips downloaded.")
    } catch (caught) {
      const message = handleError(caught, "Unable to download the payslips.", false)
      setPayslips((current) => ({ ...current, submitting: false, error: message }))
    }
  }

  const blocked = loading || rows.length === 0

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        eyebrow="HR & Payroll · Reports"
        title="HR Reports"
        description="হাজিরা, ছুটি, বেতন ও কর্তনের রিপোর্ট দেখুন, Excel বা PDF নামান এবং লক করা পে-রোলের পে-স্লিপ নিন।"
        badges={[{ label: `${total} rows`, variant: "secondary" }]}
        onRefresh={triggerRefresh}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => setPayslips({ open: true, values: EMPTY_PAYSLIP_VALUES, submitting: false, error: "", savedName: "" })}
          >
            <ReceiptText className="size-3.5" />
            Bulk payslips
          </Button>
        }
      />
      <div className="app-print-area space-y-2">
        {/* R20: Export Excel and Print, sticky while the report scrolls; PDF after them. */}
        <AppReportToolbar
          className="rounded-xl border"
          summary={
            rows.length
              ? `${reportLabel(filters.type)} · ${total} rows · page ${page} of ${totalPages} (Print prints this page; Export Excel has every row)`
              : `${reportLabel(filters.type)}: choose the filters below.`
          }
          disabled={blocked}
          exporting={exporting === "xlsx"}
          onExportExcel={() => void exportReport("xlsx")}
        >
          <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={blocked || exporting !== ""} onClick={() => void exportReport("pdf")}>
            {exporting === "pdf" ? <Loader2 className="size-3.5 animate-spin" /> : <FileDown className="size-3.5" />}
            PDF
          </Button>
        </AppReportToolbar>
        <h2 className="hidden text-base font-semibold print:block">{reportLabel(filters.type)} report</h2>
        <ReportPreviewSection
          data={rows}
          loading={loading}
          page={page}
          totalPages={totalPages}
          limit={limit}
          filters={filters}
          factoryFilter={factoryFilter}
          employeeFilter={employeeFilter}
          loadFactories={loadFactories}
          loadEmployees={loadEmployees}
          onFilterChange={onFilterChange}
          onPageChange={setPage}
          onLimitChange={(size) => {
            setLimit(size)
            setPage(1)
          }}
        />
      </div>
      <div className="print:hidden">
        <ReportDownloadsSection data={downloads} />
      </div>
      <PayslipsDialog
        open={payslips.open}
        values={payslips.values}
        submitting={payslips.submitting}
        error={payslips.error}
        savedName={payslips.savedName}
        loadRuns={loadRuns}
        onValuesChange={(patch) => setPayslips((current) => ({ ...current, values: { ...current.values, ...patch } }))}
        onOpenChange={(open) => setPayslips((current) => (open ? current : { ...current, open: false }))}
        onSubmit={() => void downloadRunPayslips()}
      />
    </HrWorkspaceLayout>
  )
}
