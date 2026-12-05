"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { AppReportToolbar } from "@/components/app-report-toolbar"
import { ModulePageHeader } from "@/components/module-page-header"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedFactoryId } from "@/lib/factory-selection"
import { loadMyFactories } from "@/lib/my-factories"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"

import { OrderProgressDialog, type OrderProgressTarget } from "./component/order-progress-dialog"
import { OrderStatusDetailDialog } from "./component/order-status-detail-dialog"
import { OrderStatusFilters } from "./component/order-status-filters"
import { EmptyState, OrderStatusSection } from "./component/order-status-section"
import {
  downloadOrderStatusExport,
  fetchOrderStatusPage,
  loadBuyerOptions,
  loadJobOptions,
  loadStyleOptions,
  saveBlob,
  type ApiContext,
} from "./order-status.api"
import {
  EMPTY_FILTERS,
  formatQty,
  keyOf,
  todayValue,
  type OrderKey,
  type OrderStatusAccessRules,
  type OrderStatusFilterValues,
  type OrderStatusRow,
  type OrderStatusSummary,
  type OrderStatusType,
  type PaginationMeta,
} from "./order-status.types"

const ORDER_STATUS_MENU_NAME = "Order Status"

const NO_ACCESS: OrderStatusAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: OrderStatusAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4 print:p-0"

type Loaded = {
  key: string
  organizationId: string | undefined
  rows: OrderStatusRow[]
  meta: PaginationMeta | null
  summary: OrderStatusSummary | null
  error: string
}

type Tile = {
  id: string
  label: string
  value: number
  /** The status filter the tile applies ("" = every status); none = the tile only counts. */
  status?: OrderStatusType | ""
  tone: string
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function PageSkeleton() {
  return (
    <>
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="space-y-2">
            <div className="h-6 w-56 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full max-w-md rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-16 rounded-lg bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
      <Card className={CARD_CLASS}>
        <CardContent className="p-6">
          <div className="h-72 rounded-lg bg-slate-100 dark:bg-slate-900" />
        </CardContent>
      </Card>
    </>
  )
}

/** The summary tiles: a status tile filters the list by that status, a second click (or Running) shows every status. */
function SummaryTiles({
  summary,
  status,
  loading,
  onStatusChange,
}: {
  summary: OrderStatusSummary | null
  status: string
  loading: boolean
  onStatusChange: (status: string) => void
}) {
  const tiles: Tile[] = [
    { id: "running", label: "Running", value: summary?.running ?? 0, status: "", tone: "text-slate-950 dark:text-white" },
    { id: "onTrack", label: "On track", value: summary?.onTrack ?? 0, status: "ON_TRACK", tone: "text-emerald-700 dark:text-emerald-300" },
    { id: "atRisk", label: "At risk", value: summary?.atRisk ?? 0, status: "AT_RISK", tone: "text-amber-700 dark:text-amber-300" },
    { id: "delayed", label: "Delayed", value: summary?.delayed ?? 0, status: "DELAYED", tone: "text-red-700 dark:text-red-300" },
    { id: "shipping", label: "Shipping in 7 days", value: summary?.shippingIn7Days ?? 0, tone: "text-sky-700 dark:text-sky-300" },
    { id: "shipped", label: "Shipped this month", value: summary?.shippedThisMonth ?? 0, tone: "text-sky-700 dark:text-sky-300" },
  ]

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6 print:hidden">
      {tiles.map((tile) => {
        const clickable = tile.status !== undefined
        const selected = clickable && (tile.status ? status === tile.status : !status)
        const body = (
          <>
            <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{tile.label}</p>
            <p className={cn("mt-0.5 text-xl font-semibold tabular-nums", tile.tone, loading && "opacity-60")}>{formatQty(tile.value)}</p>
          </>
        )
        const className = cn(
          "min-w-0 rounded-lg border bg-white/85 px-3 py-2 text-left shadow-sm backdrop-blur dark:bg-slate-950/75",
          selected ? "border-blue-500 ring-1 ring-blue-500/40" : "border-slate-200/70 dark:border-white/10",
        )
        return clickable ? (
          <button
            key={tile.id}
            type="button"
            aria-pressed={selected}
            className={cn(className, "transition-colors hover:border-blue-400")}
            onClick={() => onStatusChange(tile.status && status !== tile.status ? tile.status : "")}
          >
            {body}
          </button>
        ) : (
          <div key={tile.id} className={className}>
            {body}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Order Status (backlog M-11): a row per job + PO + style of the selected factory with its production progress
 * (entered by hand per colour and day), its TNA and a worked-out status. Report-like: no create / delete of rows, the
 * progress and the TNA actual dates are entered in the dialogs.
 */
export function OrderStatusWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [filters, setFilters] = useState<OrderStatusFilterValues>(EMPTY_FILTERS)
  const [exporting, setExporting] = useState(false)

  const [detailKey, setDetailKey] = useState<OrderKey | null>(null)
  const [progressTarget, setProgressTarget] = useState<OrderProgressTarget | null>(null)

  const organizationId = selectedOrganizationId || undefined
  // The Factory filter's choice goes as x-factory-id on every call of the page (list, export, job picker, dialogs);
  // none = the top bar's factory. Stable while both stay, so the dialogs' effects do not reload on every render.
  const filterFactoryId = filters.factoryId
  const ctx = useMemo<ApiContext>(
    () => ({ apiUrl, organizationId: selectedOrganizationId, factoryId: filterFactoryId || undefined }),
    [apiUrl, filterFactoryId, selectedOrganizationId],
  )
  // The factory selected in the top bar (the logged-in factory) and the user's factories for the Factory filter.
  const loggedInFactoryId = typeof window === "undefined" ? "" : readSelectedFactoryId(selectedOrganizationId)
  const [factoryList, setFactoryList] = useState<{ organizationId: string; options: AppComboboxOption[] } | null>(null)
  const factoryOptions = useMemo(
    () => (factoryList?.organizationId === selectedOrganizationId ? factoryList.options : []),
    [factoryList, selectedOrganizationId],
  )

  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; rules: OrderStatusAccessRules; error: string } | null>(null)
  const access = loadedAccess?.rules ?? null

  const requestKey = JSON.stringify([page, limit, filters, organizationId, refreshVersion])
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  const handleAuthFailure = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  const readToken = useCallback(() => {
    const token = window.localStorage.getItem("access_token")
    if (!token) handleAuthFailure("Your session expired. Please sign in again.")
    return token
  }, [handleAuthFailure])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the page, the filters and anything open belong to the organization just left
      setPage(1)
      setFilters(EMPTY_FILTERS)
      setDetailKey(null)
      setProgressTarget(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [selectedOrganizationId])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const isAdmin = parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin"
    const request: Promise<OrderStatusAccessRules> = isAdmin
      ? Promise.resolve(FULL_ACCESS)
      : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: ORDER_STATUS_MENU_NAME })

    request
      .then((rules) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your order status menu access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId, readToken])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView

  // The user's factories (the top bar's list, cached for a minute) for the Factory filter.
  useEffect(() => {
    if (!selectedOrganizationId) return
    let cancelled = false
    void loadMyFactories(selectedOrganizationId).then((mine) => {
      if (cancelled) return
      setFactoryList({
        organizationId: selectedOrganizationId,
        options: (mine?.factories ?? []).map((factory) => ({
          value: factory.id,
          label: factory.displayName?.trim() || factory.name,
        })),
      })
    })
    return () => {
      cancelled = true
    }
  }, [selectedOrganizationId])

  // Loads the page and the summary tiles; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return
    if (!readToken()) return

    let cancelled = false
    fetchOrderStatusPage(ctx, { page, limit, filters })
      .then((answer) => {
        if (cancelled) return
        setLoaded({
          key: requestKey,
          organizationId,
          rows: answer?.items ?? [],
          meta: answer?.meta ?? null,
          summary: answer?.metaData ?? null,
          error: "",
        })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load the order status.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        // The last answer of this organization stays on screen under the error.
        setLoaded((current) => {
          const kept = current && current.organizationId === organizationId ? current : null
          return { key: requestKey, organizationId, rows: kept?.rows ?? [], meta: kept?.meta ?? null, summary: kept?.summary ?? null, error: message }
        })
      })

    return () => {
      cancelled = true
    }
  }, [canLoad, ctx, filters, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  const changeFilters = useCallback((next: OrderStatusFilterValues) => {
    setFilters(next)
    setPage(1)
  }, [])

  const resetFilters = useCallback(() => changeFilters(EMPTY_FILTERS), [changeFilters])

  const buyerOptions = useCallback((p: AppComboboxLoadParams) => loadBuyerOptions(ctx, p), [ctx])
  const jobOptions = useCallback((p: AppComboboxLoadParams) => loadJobOptions(ctx, p, filters.buyerId || undefined), [ctx, filters.buyerId])
  const styleOptions = useCallback((p: AppComboboxLoadParams) => loadStyleOptions(ctx, p, filters.buyerId || undefined), [ctx, filters.buyerId])

  const openProgress = useCallback((row: OrderStatusRow, progressDate?: string) => {
    setProgressTarget({ ...keyOf(row), jobNo: row.jobNo, poNo: row.poNo, styleNo: row.styleNo, progressDate })
  }, [])

  const openDetail = useCallback((row: OrderStatusRow) => setDetailKey(keyOf(row)), [])
  const closeDetail = useCallback(() => setDetailKey(null), [])
  const closeProgress = useCallback(() => setProgressTarget(null), [])

  async function handleExport() {
    setExporting(true)
    try {
      const blob = await downloadOrderStatusExport(ctx, filters)
      saveBlob(blob, `order-status-${todayValue()}.xlsx`)
    } catch (caught) {
      const message = errorMessage(caught, "The order status could not be exported.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setExporting(false)
    }
  }

  const current = loaded && loaded.organizationId === organizationId ? loaded : null
  const rows = current?.rows ?? []
  const meta = current?.meta ?? null
  const summary = current?.summary ?? null
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const problem =
    access && !access.canView
      ? {
          title: "Order status access unavailable",
          description:
            loadedAccess?.error || "You do not have permission to view the order status menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error && rows.length === 0 && !meta
        ? { title: "Unable to load the order status", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising"
      title="Order Status"
      description="নির্বাচিত ফ্যাক্টরির প্রতিটি জব, PO ও স্টাইলের উৎপাদন অগ্রগতি, TNA ও শিপমেন্টের অবস্থা দেখুন; দৈনিক অগ্রগতি রঙ অনুযায়ী লিখুন।"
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
            summary={loading ? "Loading..." : `${meta?.total ?? 0} order${meta?.total === 1 ? "" : "s"}`}
            disabled={loading || rows.length === 0}
            exporting={exporting}
            onExportExcel={() => void handleExport()}
            onPrint={() => window.print()}
          />
        ) : null}
        <div className={PAGE_CLASS}>
          {starting ? (
            <PageSkeleton />
          ) : problem ? (
            <>
              {header}
              <EmptyState
                title={problem.title}
                description={problem.description}
                actionLabel={problem.actionLabel}
                onAction={triggerRefresh}
              />
            </>
          ) : (
            <>
              <div className="print:hidden">{header}</div>

              <SummaryTiles
                summary={summary}
                status={filters.status}
                loading={loading}
                onStatusChange={(status) => changeFilters({ ...filters, status })}
              />

              {/* What prints is the app-print-area (app/globals.css): the list as it is shown. */}
              <div className="app-print-area min-w-0">
                <OrderStatusSection
                  data={rows}
                  meta={meta}
                  page={page}
                  limit={limit}
                  loading={loading}
                  filtersActive={filtersActive}
                  access={access ?? NO_ACCESS}
                  filters={
                    <OrderStatusFilters
                      filters={filters}
                      factoryOptions={factoryOptions}
                      loggedInFactoryId={loggedInFactoryId}
                      loadBuyerOptions={buyerOptions}
                      loadJobOptions={jobOptions}
                      loadStyleOptions={styleOptions}
                      onFilterChange={changeFilters}
                      onReset={resetFilters}
                    />
                  }
                  onPageChange={setPage}
                  onLimitChange={setLimit}
                  onOpen={openDetail}
                  onUpdateProgress={openProgress}
                  onResetFilters={resetFilters}
                />
              </div>
            </>
          )}
        </div>
      </ScrollArea>

      <OrderStatusDetailDialog
        open={Boolean(detailKey)}
        orderKey={detailKey}
        ctx={ctx}
        access={access ?? NO_ACCESS}
        refreshVersion={refreshVersion}
        onClose={closeDetail}
        onChanged={triggerRefresh}
        onUpdateProgress={openProgress}
        onAuthFailure={handleAuthFailure}
      />

      <OrderProgressDialog
        open={Boolean(progressTarget)}
        target={progressTarget}
        ctx={ctx}
        access={access ?? NO_ACCESS}
        onClose={closeProgress}
        onSaved={triggerRefresh}
        onAuthFailure={handleAuthFailure}
      />
    </div>
  )
}
