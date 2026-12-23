"use client"

import { useCallback, useMemo, useState, useSyncExternalStore } from "react"
import { Building2 } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { fetchDashboardSection } from "@/features/merchandising/dashboard/dashboard.api"
import { RemindersHomeCard } from "@/features/reminders/component/reminders-home-card"
import type { DashboardSummary } from "@/features/merchandising/dashboard/dashboard.types"
import { endSession, getAuthUserLabel, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { fetchHomeSection, HOME_SECTIONS, type ApiContext, type HomeSection } from "./home.api"
import { COUNT_LINKS, PAGE, QUICK_ACTIONS } from "./home.links"
import { compactNumber, formatCount, type HomeAttentionItem, type HomeSummary } from "./home.types"
import { useHomeAccess } from "./use-home-access"
import { useSectionLoads, type SectionLoad } from "./use-section-loads"
import { HomeActivityCard, HomeRatesCard } from "./component/home-activity"
import { HomeAttention } from "./component/home-attention"
import { HomeCommercialCard } from "./component/home-commercial"
import { HomeHero } from "./component/home-hero"
import { HomeModules } from "./component/home-modules"
import { HomeHrCard, HomeQualityCard, HomeSourcingCard } from "./component/home-operations"
import { HomeOrdersCard } from "./component/home-orders"
import { HomePipelineCard } from "./component/home-pipeline"
import { EmptyNote, HomeCard, StatTile } from "./component/home-ui"

const DASHBOARD_SECTIONS = ["orders", "months", "tna"] as const
type DashboardSection = (typeof DASHBOARD_SECTIONS)[number]
const NO_FILTERS = {}

const SEVERITY_ORDER: Record<string, number> = { CRITICAL: 0, WARNING: 1, INFO: 2 }

const PIPELINE_PAGES = [PAGE.enquiries, PAGE.quotations, PAGE.jobs, PAGE.samples, PAGE.approvals, PAGE.techPacks, PAGE.shipments]
const COMMERCIAL_PAGES = [PAGE.exportLcs, PAGE.backToBackLcs, PAGE.commercialInvoices, PAGE.buyerReceipts, PAGE.supplierPayments, PAGE.claims]
const SOURCING_PAGES = [PAGE.workOrders, PAGE.proformaInvoices, PAGE.vendors, PAGE.companyQuotations]
const HR_PAGES = [PAGE.employees, PAGE.attendance, PAGE.leaveApprovals, PAGE.payrollRuns]

function subscribeOrganization(onChange: () => void) {
  window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

const subscribeNothing = () => () => {}

let userNameCache: { raw: string | null; name: string } | null = null

/** The signed-in user's name (a stable string per stored user, as useSyncExternalStore needs). */
function readUserName() {
  const raw = window.localStorage.getItem("auth_user")
  if (userNameCache?.raw !== raw) userNameCache = { raw, name: getAuthUserLabel(parseStoredAuthUser(raw), "") }
  return userNameCache.name
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

/** A card's part of a section's answer (null until the answer arrives). */
function part<P>(load: SectionLoad<HomeSummary>, pick: (summary: HomeSummary) => P | null | undefined): SectionLoad<P> {
  return { loading: load.loading, error: load.error, data: load.data ? (pick(load.data) ?? null) : null }
}

/** The answer came and holds nothing of this part (the caller may read none of its screens): the card is left out. */
function arrivedEmpty(load: SectionLoad<HomeSummary>, pick: (summary: HomeSummary) => unknown) {
  return !load.error && load.data != null && pick(load.data) == null
}

/**
 * The app's home page: an overview of every module the user may open: who and where, what needs doing, the order-to-ship
 * pipeline, orders, commercial, quality, sourcing, HR, the latest activity, exchange rates and the modules themselves.
 * Each card loads on its own (GET /home/summary/{section}, the Merchandising Dashboard's cards for the orders), and shows
 * only what the user's menus allow (the API checks every part again).
 */
export function HomeWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  // Read from the browser (the access token, the stored user): null / "" while the server renders and hydrates, so the
  // first client render matches the server's; the organization follows SELECTED_ORGANIZATION_CHANGED_EVENT.
  const knownOrganizationId = useSyncExternalStore(subscribeOrganization, readSelectedOrganizationId, () => null)
  const userName = useSyncExternalStore(subscribeNothing, readUserName, () => "")
  const organizationId = knownOrganizationId ?? ""

  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId }), [apiUrl, organizationId])
  const requestKey = JSON.stringify([knownOrganizationId, refreshVersion])
  const refresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  const handleError = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  const { loading: accessLoading, access, canOpen } = useHomeAccess(apiUrl, knownOrganizationId, requestKey, handleError)

  const loadHome = useCallback((section: HomeSection) => fetchHomeSection(ctx, section), [ctx])
  const home = useSectionLoads<HomeSection, HomeSummary>({
    sections: HOME_SECTIONS,
    load: loadHome,
    requestKey,
    enabled: Boolean(organizationId),
    onError: handleError,
    fallback: "Unable to load this part of the home page.",
  })

  // The order cards come from the Merchandising Dashboard, for the users who have it.
  const canDashboard = !accessLoading && canOpen(PAGE.merchDashboard)
  const loadDashboard = useCallback((section: DashboardSection) => fetchDashboardSection(ctx, section, NO_FILTERS), [ctx])
  const dashboard = useSectionLoads<DashboardSection, DashboardSummary>({
    sections: DASHBOARD_SECTIONS,
    load: loadDashboard,
    requestKey,
    enabled: Boolean(organizationId) && canDashboard,
    onError: handleError,
    fallback: "Unable to load the orders.",
  })

  const s = home.state
  const overview = s.overview.data?.overview ?? null

  // The API's list plus the dashboard's overdue TNA tasks, worst first.
  const attention = useMemo<HomeAttentionItem[] | null>(() => {
    const items = s.attention.data?.attention
    if (!items) return null
    const tna = dashboard.state.tna.data
    const extra: HomeAttentionItem[] =
      tna && tna.overdueTaskCount > 0
        ? [
            {
              key: "tnaOverdue",
              severity: "WARNING",
              module: "MERCHANDISING",
              title: "TNA tasks past their date",
              detail: `${formatCount(tna.jobsWithOverdueTasks)} jobs have a task not done in time.`,
              count: tna.overdueTaskCount,
            },
          ]
        : []
    return [...items, ...extra].sort(
      (a, b) => (SEVERITY_ORDER[a.severity] ?? 2) - (SEVERITY_ORDER[b.severity] ?? 2) || b.count - a.count,
    )
  }, [dashboard.state.tna.data, s.attention.data])

  const anyOf = (pages: readonly string[]) => !accessLoading && pages.some((page) => canOpen(page))
  const showPipeline = anyOf(PIPELINE_PAGES) && !(s.pipeline.data && !s.pipeline.data.pipeline?.stages.length)
  const showCommercial = anyOf(COMMERCIAL_PAGES) && !arrivedEmpty(s.commercial, (x) => x.commercial)
  const showQuality = anyOf([PAGE.inspections]) && !arrivedEmpty(s.quality, (x) => x.quality)
  const showSourcing = anyOf(SOURCING_PAGES) && !arrivedEmpty(s.sourcing, (x) => x.sourcing)
  const showHr = anyOf(HR_PAGES) && !arrivedEmpty(s.hr, (x) => x.hr)

  const ratesCard = (
    <HomeRatesCard rates={overview?.exchangeRates ?? []} loading={s.overview.loading} canOpen={canOpen} />
  )
  const operations = [
    showQuality ? (
      <HomeQualityCard key="quality" state={part(s.quality, (x) => x.quality)} onRetry={() => home.retry("quality")} canOpen={canOpen} />
    ) : null,
    showSourcing ? (
      <HomeSourcingCard key="sourcing" state={part(s.sourcing, (x) => x.sourcing)} onRetry={() => home.retry("sourcing")} canOpen={canOpen} />
    ) : null,
    showHr ? <HomeHrCard key="hr" state={part(s.hr, (x) => x.hr)} onRetry={() => home.retry("hr")} canOpen={canOpen} /> : null,
    canDashboard ? null : <div key="rates">{ratesCard}</div>,
  ].filter(Boolean)

  const counts = overview?.counts ?? []
  const quickActions = accessLoading ? [] : QUICK_ACTIONS.filter((action) => canOpen(action.href)).slice(0, 8)

  // The hero sits as far below the top bar as the module pages' (top bar 49px + this = 73px; 101px on sm, as theirs).
  return (
    <div className="mx-auto w-full max-w-8xl space-y-3 px-3 pt-6 pb-8 sm:space-y-4 sm:px-4 sm:pt-13 lg:pt-6">
      <HomeHero
        userName={userName}
        organizationName={overview?.organizationName}
        today={s.overview.data?.today}
        moduleCount={access.modules.length}
        screenCount={access.modules.reduce((sum, appModule) => sum + appModule.screenCount, 0)}
        accessLoading={accessLoading}
        attentionCount={attention?.length ?? 0}
        criticalCount={attention?.filter((item) => item.severity === "CRITICAL").length ?? 0}
        attentionLoading={attention == null && !s.attention.error}
        unreadNotifications={overview?.unreadNotifications}
        quickActions={quickActions}
        onRefresh={refresh}
      />

      {knownOrganizationId === "" ? (
        <HomeCard title="Choose an organization" icon={Building2}>
          <EmptyNote text="Pick or create an organization from the top bar to see its overview." />
        </HomeCard>
      ) : !accessLoading && access.noCompany ? (
        <HomeCard title="No company yet" icon={Building2}>
          <EmptyNote text="This organization has no company you may use, so no module is open yet. An organization admin adds one, or ask for company permission from the company menu." />
        </HomeCard>
      ) : null}

      {knownOrganizationId !== "" ? (
        <>
          {s.overview.data == null && !s.overview.error ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
              {Array.from({ length: 7 }, (_, index) => (
                <Skeleton key={index} className="h-[74px] w-full rounded-lg" />
              ))}
            </div>
          ) : counts.length ? (
            <section aria-label="Your workspace at a glance" className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
              {counts.map((count) => {
                const link = COUNT_LINKS[count.key]
                return (
                  <StatTile
                    key={count.key}
                    label={count.label}
                    value={compactNumber(count.count)}
                    detail={count.recent > 0 ? `+${formatCount(count.recent)} in 30 days` : "none new in 30 days"}
                    href={link?.href}
                    canOpen={canOpen}
                    className="bg-white/85 shadow-sm backdrop-blur dark:bg-slate-950/75"
                  />
                )
              })}
            </section>
          ) : null}

          <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <HomeAttention
                items={attention}
                loading={s.attention.loading}
                error={s.attention.error}
                onRetry={() => home.retry("attention")}
                canOpen={canOpen}
              />
            </div>
            <div className="grid min-w-0 items-start gap-3 sm:gap-4">
              <RemindersHomeCard ctx={ctx} />
              <HomeActivityCard state={part(s.activity, (x) => x.activity)} onRetry={() => home.retry("activity")} canOpen={canOpen} />
            </div>
          </div>

          {showPipeline ? (
            <HomePipelineCard state={part(s.pipeline, (x) => x.pipeline)} onRetry={() => home.retry("pipeline")} canOpen={canOpen} />
          ) : null}

          {canDashboard ? (
            <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-3">
              <div className="min-w-0 xl:col-span-2">
                <HomeOrdersCard
                  orders={dashboard.state.orders}
                  months={dashboard.state.months}
                  onRetry={dashboard.retry}
                  canOpen={canOpen}
                />
              </div>
              {ratesCard}
            </div>
          ) : null}

          {showCommercial ? (
            <HomeCommercialCard state={part(s.commercial, (x) => x.commercial)} onRetry={() => home.retry("commercial")} canOpen={canOpen} />
          ) : null}

          {operations.length ? (
            <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-2 xl:grid-cols-3">{operations}</div>
          ) : null}

          <HomeModules modules={access.modules} loading={accessLoading} />
        </>
      ) : null}
    </div>
  )
}
