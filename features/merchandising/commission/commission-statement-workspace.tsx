"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Percent } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"

import { AppDataSection } from "@/components/app-data-section"
import { AppReportToolbar } from "@/components/app-report-toolbar"
import { ModulePageHeader } from "@/components/module-page-header"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { moneyIn, PaymentPageSkeleton } from "@/features/merchandising/payments/component/payment-common"
import { errorMessage, NO_ACCESS, type PaymentAccessRules } from "@/features/merchandising/payments/use-payment-documents"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"

import { downloadCommissionStatement, fetchCommissionStatement, loadBuyerOptions, loadCurrencyCodeOptions, saveBlob } from "./commission.api"
import {
  EMPTY_STATEMENT_FILTERS,
  formatDay,
  formatQty,
  payerLabel,
  rateText,
  statementRowKey,
  todayValue,
  type CommissionStatementFilterValues,
  type CommissionStatementRow,
  type CommissionStatementTotal,
  type PaginationMeta,
} from "./commission.types"
import { CommissionStatementFilters } from "./component/commission-statement-filters"

const MENU_NAME = "Commission"
const FULL_ACCESS: PaymentAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }
// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

/** One tile per currency: invoiced, earned, received and the balance still due. */
function TotalsTiles({ totals, loading }: { totals: CommissionStatementTotal[]; loading: boolean }) {
  if (!loading && totals.length === 0) return null
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {totals.map((total) => (
        <Card key={total.currencyId} className="border-slate-200/70 bg-white/85 shadow-sm dark:border-white/10 dark:bg-slate-950/75">
          <CardContent className="space-y-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{total.currencyCode || "-"}</p>
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                {total.rowCount} {total.rowCount === 1 ? "row" : "rows"}
              </Badge>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <dt className="text-slate-500 dark:text-slate-400">Invoiced</dt>
              <dd className="text-right tabular-nums text-slate-700 dark:text-slate-200">{moneyIn(null, total.invoicedAmount)}</dd>
              <dt className="text-slate-500 dark:text-slate-400">Earned</dt>
              <dd className="text-right font-semibold tabular-nums text-slate-900 dark:text-slate-50">{moneyIn(null, total.earnedAmount)}</dd>
              <dt className="text-slate-500 dark:text-slate-400">Received</dt>
              <dd className="text-right tabular-nums text-emerald-700 dark:text-emerald-300">{moneyIn(null, total.receivedAmount)}</dd>
              <dt className="text-slate-500 dark:text-slate-400">Balance</dt>
              <dd className={cn("text-right font-semibold tabular-nums", total.balanceAmount > 0 ? "text-amber-700 dark:text-amber-300" : "text-slate-700 dark:text-slate-200")}>
                {moneyIn(null, total.balanceAmount)}
              </dd>
            </dl>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

const amountCell = (value: number, className?: string) => (
  <span className={cn("block whitespace-nowrap text-right text-xs tabular-nums text-slate-700 dark:text-slate-200", className)}>{moneyIn(null, value)}</span>
)

const COLUMNS: ColumnDef<CommissionStatementRow>[] = [
  {
    id: "job",
    header: "Job / PO / Style",
    cell: ({ row }) => (
      <div className="max-w-56 pl-4">
        <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.jobNo || "-"}</p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{[row.original.poNo, row.original.styleNo].filter(Boolean).join(" · ") || "-"}</p>
      </div>
    ),
  },
  {
    id: "buyer",
    header: "Buyer",
    cell: ({ row }) => <p className="max-w-44 truncate text-xs text-slate-700 dark:text-slate-200">{row.original.buyerName || "-"}</p>,
  },
  {
    id: "rate",
    header: "Rate / Paid By",
    cell: ({ row }) => (
      <div className="max-w-40">
        <p className="truncate text-xs text-slate-700 dark:text-slate-200">{rateText(row.original.commissionType, row.original.commissionRate, row.original.currencyCode)}</p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
          {payerLabel(row.original.paidBy)}
          {row.original.rateFromJob ? " · job rate" : " · buyer rate"}
        </p>
      </div>
    ),
  },
  {
    id: "invoices",
    header: "Invoices",
    cell: ({ row }) => (
      <div className="max-w-48">
        <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.invoiceNos ?? undefined}>{row.original.invoiceNos || "-"}</p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.lastInvoiceDate ? `Last ${formatDay(row.original.lastInvoiceDate)}` : "Not invoiced"}</p>
      </div>
    ),
  },
  {
    id: "invoiced",
    header: () => <span className="block text-right">Invoiced</span>,
    cell: ({ row }) => (
      <div className="text-right">
        <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{moneyIn(row.original.currencyCode, row.original.invoicedAmount)}</p>
        <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{formatQty(row.original.invoicedQuantity)} pcs</p>
      </div>
    ),
  },
  { id: "earned", header: () => <span className="block text-right">Earned</span>, cell: ({ row }) => amountCell(row.original.earnedAmount, "font-semibold") },
  { id: "received", header: () => <span className="block text-right">Received</span>, cell: ({ row }) => amountCell(row.original.receivedAmount) },
  {
    id: "balance",
    header: () => <span className="block text-right">Balance</span>,
    cell: ({ row }) => amountCell(row.original.balanceAmount, row.original.balanceAmount > 0 ? "font-semibold text-amber-700 dark:text-amber-300" : undefined),
  },
]

export function CommissionStatementWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() => (typeof window === "undefined" ? "" : readSelectedOrganizationId()))
  const [filters, setFilters] = useState<CommissionStatementFilterValues>(EMPTY_STATEMENT_FILTERS)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const [rows, setRows] = useState<CommissionStatementRow[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [totals, setTotals] = useState<CommissionStatementTotal[]>([])
  const [exporting, setExporting] = useState(false)

  const organizationId = selectedOrganizationId || undefined
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId: selectedOrganizationId }), [apiUrl, selectedOrganizationId])
  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  const handleAuthFailure = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      setFilters(EMPTY_STATEMENT_FILTERS)
      setPage(1)
    }
    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [selectedOrganizationId])

  // Access and the page are derived from which request last finished (R2: no setState for "loading" inside effects).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: PaymentAccessRules; error: string } | null>(null)
  const access = loadedAccess?.rules ?? null

  useEffect(() => {
    const token = window.localStorage.getItem("access_token")
    if (!token) {
      handleAuthFailure("Your session expired. Please sign in again.")
      return
    }
    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<PaymentAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: MENU_NAME })
    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Commission access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, error: message })
      })
    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView
  const requestKey = JSON.stringify([page, limit, filters, organizationId, refreshVersion])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string | undefined; error: string } | null>(null)
  const loading = loaded?.key !== requestKey

  useEffect(() => {
    if (!canLoad) return
    let cancelled = false
    fetchCommissionStatement(ctx, { page, limit, filters })
      .then((result) => {
        if (cancelled) return
        setRows(result?.items ?? [])
        setMeta(result?.meta ?? null)
        setTotals(result?.metaData ?? [])
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load the commission statement right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })
    return () => {
      cancelled = true
    }
  }, [canLoad, ctx, filters, handleAuthFailure, limit, organizationId, page, requestKey])

  const loaders = useMemo(
    () => ({ buyer: (params: { query: string; page: number; limit: number }) => loadBuyerOptions(ctx, params), currency: (params: { query: string; page: number; limit: number }) => loadCurrencyCodeOptions(ctx, params) }),
    [ctx],
  )

  function changeFilters(next: CommissionStatementFilterValues) {
    setFilters(next)
    setPage(1)
  }

  async function handleExport() {
    setExporting(true)
    try {
      const blob = await downloadCommissionStatement(ctx, filters)
      saveBlob(blob, `commission-statement-${todayValue()}.xlsx`)
    } catch (caught) {
      const message = errorMessage(caught, "The commission statement could not be exported.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setExporting(false)
    }
  }

  const error = !loading && loaded ? loaded.error : ""
  const problem =
    loadedAccess?.key === accessKey && !loadedAccess.rules.canView
      ? {
          title: loadedAccess.error ? "Unable to load access" : "Access denied",
          description: loadedAccess.error || "You do not have permission to view the Commission menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load the commission statement", description: error, actionLabel: "Try again" }
        : null
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No commission rows found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising payments"
      title="Commission Statement"
      description="প্রতিটি জব, PO ও স্টাইলের কমিশন: বায়ার বা জবে দেওয়া রেট (শতাংশ বা প্রতি পিস) অনুযায়ী Issued কমার্শিয়াল ইনভয়েস থেকে কত কমিশন হলো, কত পাওয়া গেছে আর কত বাকি। রেট বদলালে এখানকার হিসাবও বদলে যায়; টাকা পেলে Commission Receipts-এ লিখুন।"
      badges={problem || !meta ? [] : [{ label: `Total ${meta.total}`, variant: "secondary" }]}
      onRefresh={triggerRefresh}
    />
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden print:block print:h-auto print:overflow-visible">
      <ScrollArea className="h-full print:h-auto" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        {/* R20: Export Excel and Print stay in reach at the top while the list scrolls. */}
        {!starting && !problem ? (
          <AppReportToolbar
            className="px-2 sm:px-3 lg:px-4"
            summary={loading ? "Loading..." : `${meta?.total ?? 0} row${meta?.total === 1 ? "" : "s"}`}
            disabled={loading || rows.length === 0}
            exporting={exporting}
            onExportExcel={() => void handleExport()}
            onPrint={() => window.print()}
          />
        ) : null}
        <div className={PAGE_CLASS}>
          {starting ? (
            <PaymentPageSkeleton />
          ) : problem ? (
            <>
              {header}
              <LcEmptyState title={problem.title} description={problem.description} actionLabel={problem.actionLabel} onAction={triggerRefresh} />
            </>
          ) : (
            <>
              <div className="print:hidden">{header}</div>
              <TotalsTiles totals={totals} loading={loading} />
              {/* What prints is the app-print-area (app/globals.css): the statement as it is shown. */}
              <div className="app-print-area min-w-0">
                <AppDataSection
                  data={rows}
                  columns={COLUMNS}
                  loading={loading}
                  pageSummary={pageSummary}
                  page={page}
                  totalPages={meta?.totalPages ?? 1}
                  pageSize={limit}
                  pageSizeOptions={[10, 25, 50, 100]}
                  onPageChange={setPage}
                  onPageSizeChange={(nextPageSize) => {
                    setLimit(nextPageSize)
                    setPage(1)
                  }}
                  getRowId={statementRowKey}
                  leadingColumnIds={["job"]}
                  columnClassNames={{ job: "h-8 py-1", buyer: "h-8 py-1", rate: "h-8 py-1", invoices: "h-8 py-1", invoiced: "h-8 py-1", earned: "h-8 py-1", received: "h-8 py-1", balance: "h-8 py-1" }}
                  emptyState={
                    <LcEmptyState
                      icon={<Percent className="size-5" />}
                      title="No commission rows found"
                      description={
                        filtersActive
                          ? "Try clearing or relaxing the current filters."
                          : "Set a commission rate on the buyer (or the job); rows appear once its commercial invoices are issued."
                      }
                      actionLabel="Reset"
                      onAction={filtersActive ? () => changeFilters(EMPTY_STATEMENT_FILTERS) : undefined}
                    />
                  }
                  filters={<CommissionStatementFilters filters={filters} loaders={loaders} onFilterChange={changeFilters} onReset={() => changeFilters(EMPTY_STATEMENT_FILTERS)} />}
                  renderMobileItem={(row) => (
                    <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
                      <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.jobNo || "-"}</p>
                      <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                        {[row.poNo, row.styleNo, row.buyerName].filter(Boolean).join(" · ")}
                      </p>
                      <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <p>
                          {rateText(row.commissionType, row.commissionRate, row.currencyCode)} · {payerLabel(row.paidBy)}
                        </p>
                        <p>Invoiced {moneyIn(row.currencyCode, row.invoicedAmount)} · Earned {moneyIn(null, row.earnedAmount)}</p>
                        <p>
                          Received {moneyIn(null, row.receivedAmount)} · Balance {moneyIn(null, row.balanceAmount)}
                        </p>
                      </div>
                    </article>
                  )}
                />
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
