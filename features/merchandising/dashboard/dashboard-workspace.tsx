"use client"

import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react"
import {
  CalendarDays,
  ClipboardList,
  FileSpreadsheet,
  FlaskConical,
  Package,
  Ship,
  Shirt,
  Truck,
  Workflow,
} from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxOption } from "@/components/app-combobox"
import { ModuleHero, useHeroUserName, type ModuleHeroHeadline, type ModuleHeroQuickAction } from "@/components/module-hero"
import { ModulePageHeader } from "@/components/module-page-header"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { loadVisibleGroups, visibleHrefs } from "@/features/module-home/module-home.api"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { PaymentPageSkeleton } from "@/features/merchandising/payments/component/payment-common"
import { errorMessage, NO_ACCESS, type PaymentAccessRules } from "@/features/merchandising/payments/use-payment-documents"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"

import { loadBuyerOptions, loadCompanyOptions, loadMerchandiserTeamOptions, loadSeasonOptions, loadSupplierOptions, type ApiContext } from "./dashboard.api"
import { EMPTY_DASHBOARD_FILTERS, type DashboardFilterValues } from "./dashboard.types"
import type { DashboardLoaders, DashboardLookupKey, DashboardPicked } from "./component/dashboard-filters"
import type { DashboardTab } from "./component/dashboard-overview"
import { CompanyCapacityReport } from "./component/company-capacity-report"
import { OrderBookReport } from "./component/order-book-report"
import { OverviewReport } from "./component/overview-report"
import { PAGE_CLASS, type ReportProps } from "./component/report-common"
import { SampleStatusReport } from "./component/sample-status-report"
import { ShipmentPendingReport } from "./component/shipment-pending-report"
import { TnaDelayReport } from "./component/tna-delay-report"
import { TnaTasksReport } from "./component/tna-tasks-report"

const MENU_NAME = "Merchandising Dashboard"

/** The hero's quick actions (each only when the user sees its page in the sidebar). */
const QUICK_ACTIONS: ModuleHeroQuickAction[] = [
  { label: "Job entry", hint: "Orders & PO lines", href: "/merchandising/production/orders/purchase-order", icon: ClipboardList },
  { label: "Styles", hint: "Add or edit", href: "/merchandising/masters/styles", icon: Shirt },
  { label: "Order placement", hint: "Place with companies", href: "/merchandising/production/orders/order-placement", icon: Package },
  { label: "TNA", hint: "Time & action", href: "/merchandising/production/tna", icon: Workflow },
  { label: "Samples", hint: "Buyer samples", href: "/merchandising/production/orders/samples", icon: FlaskConical },
  { label: "Work orders", hint: "To suppliers", href: "/merchandising/production/orders/work-orders", icon: Truck },
  { label: "Shipments", hint: "Plan & book", href: "/merchandising/production/orders/shipments", icon: Ship },
  { label: "Price quotations", hint: "Offers & counters", href: "/merchandising/production/orders/quotations", icon: FileSpreadsheet },
]

function todayLabel() {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date())
}
const FULL_ACCESS: PaymentAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const TABS: Array<{ id: DashboardTab; label: string; description: string }> = [
  {
    id: "overview",
    label: "Overview",
    description: "ডেলিভারির সময়সীমা ধরে অর্ডার, শিপ আর বাকি পিস, বায়ারের অর্ডার ও প্রফিট, আজকের-মিস করা-সামনের TNA আর নতুন জব/PO/স্টাইল; টাইল বা লিংকে ক্লিক করলে বিস্তারিত রিপোর্ট খোলে।",
  },
  {
    id: "order-book",
    label: "Order Book",
    description: "জব লাইনের অর্ডার, শিপ হওয়া আর বাকি পিস ও মূল্য: বায়ার, সিজন, কোম্পানি, ডেলিভারি মাস বা স্টাইল অনুযায়ী, প্রতিটি কারেন্সি আলাদা।",
  },
  {
    id: "shipment-pending",
    label: "Shipment Pending",
    description: "যে PO + স্টাইল পুরো শিপ হয়নি: বাকি পিস, ডেলিভারির তারিখ আর কত দিন বাকি, কোন শিপমেন্টে প্ল্যান করা আছে আর কতটা এখনো প্ল্যান হয়নি।",
  },
  {
    id: "tna-delay",
    label: "TNA Delay",
    description: "প্রতিটি জবের TNA টাস্ক এক সারিতে: কোনটা দেরি, কোনটা দেরিতে শেষ, কোনটা তিন দিনের মধ্যে করতে হবে; সবচেয়ে বেশি দেরির জব আগে।",
  },
  {
    id: "tna-tasks",
    label: "TNA Tasks",
    description: "যে TNA টাস্ক এখনো শেষ হয়নি: কোনটা মিস হয়েছে, কোনটা আজ, কোনটা সামনের কয়েক দিনে; টাস্ক, জব, বায়ার বা কোম্পানি দিয়ে খুঁজুন।",
  },
  {
    id: "sample-status",
    label: "Samples",
    description: "স্যাম্পল রিকোয়েস্ট আর অ্যাপ্রুভাল টাইপ ও স্ট্যাটাস অনুযায়ী, আর যেগুলোর প্রয়োজনীয় তারিখ পার হয়ে গেছে কিন্তু বায়ার এখনো সিদ্ধান্ত দেয়নি।",
  },
  {
    id: "company-capacity",
    label: "Company Capacity",
    description: "অর্ডার প্লেসমেন্ট অনুযায়ী প্রতিটি কোম্পানিতে প্রতি মাসে কত পিস বুক করা, ভেন্ডর প্রোফাইলের মাসিক ক্যাপাসিটির তুলনায় কত শতাংশ; ১০০%-এর বেশি মানে ওভারবুকড।",
  },
]

const EMPTY_FILTERS: Record<DashboardTab, DashboardFilterValues> = {
  overview: EMPTY_DASHBOARD_FILTERS,
  "order-book": EMPTY_DASHBOARD_FILTERS,
  "shipment-pending": EMPTY_DASHBOARD_FILTERS,
  "tna-delay": EMPTY_DASHBOARD_FILTERS,
  "tna-tasks": EMPTY_DASHBOARD_FILTERS,
  "sample-status": EMPTY_DASHBOARD_FILTERS,
  "company-capacity": EMPTY_DASHBOARD_FILTERS,
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

/**
 * M-22 Merchandising Dashboard: the overview (tiles, charts and lists) and six reports, each a tab with its own filters;
 * the reports have Export Excel and Print (R20), the overview, a home page, does not. Organization-wide; orders, shipments, TNA and placements only of the caller's companies
 * (the API narrows them), the company a filter. One menu, "Merchandising Dashboard", for every tab.
 * `deniedFallback`: what a user without the menu sees instead of "Access denied" (the module's home page shows its pages).
 */
export function MerchandisingDashboardWorkspace({ apiUrl, deniedFallback }: { apiUrl: string; deniedFallback?: ReactNode }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() => (typeof window === "undefined" ? "" : readSelectedOrganizationId()))
  const [tab, setTab] = useState<DashboardTab>("overview")
  const [filtersByTab, setFiltersByTab] = useState(EMPTY_FILTERS)
  const [picked, setPicked] = useState<DashboardPicked>({})

  const organizationId = selectedOrganizationId || undefined
  const userName = useHeroUserName()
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
      setFiltersByTab(EMPTY_FILTERS)
      setPicked({})
    }
    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [selectedOrganizationId])

  // Access is derived from which request last finished (R2: no setState for "loading" inside effects).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{ key: string; organizationId: string | undefined; rules: PaymentAccessRules; error: string } | null>(null)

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
        if (!cancelled) setLoadedAccess({ key: accessKey, organizationId, rules, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your Merchandising Dashboard access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, organizationId, rules: NO_ACCESS, error: message })
      })
    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId])

  // The merchandising pages the user sees in the sidebar: the hero's quick actions follow it.
  const [visible, setVisible] = useState<{ key: string; hrefs: Set<string> } | null>(null)
  useEffect(() => {
    if (!selectedOrganizationId) return
    let cancelled = false
    loadVisibleGroups("merchandising", ctx)
      .then((groups) => {
        if (!cancelled) setVisible({ key: accessKey, hrefs: visibleHrefs(groups) })
      })
      .catch(() => {
        if (!cancelled) setVisible({ key: accessKey, hrefs: new Set() })
      })
    return () => {
      cancelled = true
    }
  }, [accessKey, ctx, selectedOrganizationId])
  const quickActions = visible?.key === accessKey ? QUICK_ACTIONS.filter((action) => visible.hrefs.has(action.href)) : []

  const loaders = useMemo<DashboardLoaders>(
    () => ({
      company: (p) => loadCompanyOptions(ctx, p),
      buyer: (p) => loadBuyerOptions(ctx, p),
      team: (p) => loadMerchandiserTeamOptions(ctx, p),
      season: (p) => loadSeasonOptions(ctx, p),
      supplier: (p) => loadSupplierOptions(ctx, p),
    }),
    [ctx],
  )

  const pick = useCallback((key: DashboardLookupKey, option: AppComboboxOption | null) => setPicked((current) => ({ ...current, [key]: option })), [])

  const changeFilters = useCallback((next: DashboardFilterValues) => setFiltersByTab((current) => ({ ...current, [tab]: next })), [tab])

  // A tile or chart link opens a report tab, with its filters (the overview's company / buyer / season carried over).
  const openTab = useCallback(
    (next: DashboardTab, patch?: Partial<DashboardFilterValues>) => {
      setFiltersByTab((current) => {
        const overview = current.overview
        const carried =
          next === "sample-status"
            ? { buyerId: overview.buyerId, merchandiserTeamId: overview.merchandiserTeamId }
            : next === "tna-delay" || next === "tna-tasks"
              ? { companyId: overview.companyId, buyerId: overview.buyerId, merchandiserTeamId: overview.merchandiserTeamId }
              : {
                  companyId: overview.companyId,
                  buyerId: overview.buyerId,
                  merchandiserTeamId: overview.merchandiserTeamId,
                  seasonId: overview.seasonId,
                }
        return { ...current, [next]: { ...EMPTY_DASHBOARD_FILTERS, ...carried, ...patch } }
      })
      setTab(next)
    },
    [],
  )

  function selectTab(next: DashboardTab, event: MouseEvent<HTMLButtonElement>) {
    setTab(next)
    event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" })
  }

  const ready = loadedAccess?.key === accessKey && loadedAccess.organizationId === organizationId
  const denied = ready && !loadedAccess.rules.canView
  const active = TABS.find((item) => item.id === tab) ?? TABS[0]

  const tabs = (
    <ScrollArea type="auto" className="w-full">
      <div role="tablist" aria-label="Dashboard reports" className="flex w-max gap-1 pb-3">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === tab}
            onClick={(event) => selectTab(item.id, event)}
            className={cn(
              "h-7 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors",
              item.id === tab
                ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950"
                : "border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )

  // The shared module hero (as HR & Payroll's): the Overview passes its headline figures, the other tabs none.
  const header = (headlines?: ModuleHeroHeadline[]) => (
    <ModuleHero
      icon={Shirt}
      eyebrow="Merchandising"
      userName={userName}
      description={active.description}
      chips={[
        { key: "report", icon: FileSpreadsheet, label: active.label },
        { key: "day", icon: CalendarDays, label: todayLabel() },
      ]}
      headlines={headlines}
      quickActions={quickActions}
      refreshing={false}
      onRefresh={triggerRefresh}
    >
      {tabs}
    </ModuleHero>
  )

  const props: ReportProps = {
    ctx,
    header,
    filters: filtersByTab[tab],
    onFiltersChange: changeFilters,
    onAuthFailure: handleAuthFailure,
    refreshVersion,
    onRefresh: triggerRefresh,
    loaders,
    picked,
    onPick: pick,
  }

  // Only a real "no permission": a failed access check still shows its error and Retry.
  if (denied && !loadedAccess.error && deniedFallback) return <>{deniedFallback}</>

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden print:block print:h-auto print:overflow-visible">
      <ScrollArea className="h-full print:h-auto" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        {!ready ? (
          <div className={PAGE_CLASS}>
            <PaymentPageSkeleton />
          </div>
        ) : denied ? (
          <div className={PAGE_CLASS}>
            <ModulePageHeader eyebrow="Merchandising reports" title="Merchandising Dashboard" description={TABS[0].description} onRefresh={triggerRefresh} />
            <LcEmptyState
              title={loadedAccess.error ? "Unable to load access" : "Access denied"}
              description={loadedAccess.error || "You do not have permission to view the Merchandising Dashboard menu for the selected organization."}
              actionLabel="Retry"
              onAction={triggerRefresh}
            />
          </div>
        ) : tab === "overview" ? (
          <OverviewReport key={`overview-${organizationId}`} {...props} onOpenTab={openTab} />
        ) : tab === "order-book" ? (
          <OrderBookReport key={`order-book-${organizationId}`} {...props} />
        ) : tab === "shipment-pending" ? (
          <ShipmentPendingReport key={`shipment-pending-${organizationId}`} {...props} />
        ) : tab === "tna-delay" ? (
          <TnaDelayReport key={`tna-delay-${organizationId}`} {...props} />
        ) : tab === "tna-tasks" ? (
          <TnaTasksReport key={`tna-tasks-${organizationId}`} {...props} />
        ) : tab === "sample-status" ? (
          <SampleStatusReport key={`sample-status-${organizationId}`} {...props} />
        ) : (
          <CompanyCapacityReport key={`company-capacity-${organizationId}`} {...props} />
        )}
      </ScrollArea>
    </div>
  )
}
