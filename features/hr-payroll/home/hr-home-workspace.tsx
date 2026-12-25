"use client"

import Link from "@/components/app-link"
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { ArrowRight, Building2, LayoutGrid } from "lucide-react"

import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyNote, HomeCard } from "@/features/home/component/home-ui"
import { useSectionLoads, type SectionLoad } from "@/features/home/use-section-loads"
import { loadVisibleGroups } from "@/features/module-home/module-home.api"
import { useHeroUserName } from "@/components/module-hero"
import { endSession } from "@/lib/auth-session"
import type { ModuleGroup, ModuleNavItem } from "@/lib/module-navigation"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { HrAttendanceCard, HrEventsCard, HrLeaveCard, HrPayrollCard, HrWorkforceCard } from "./component/hr-home-cards"
import { HrHomeHero, type HrHeadline } from "./component/hr-home-hero"
import { HrHomeTodo } from "./component/hr-home-todo"
import { fetchHrHomeSection, HR_HOME_SECTIONS, type ApiContext, type HrDashboard, type HrHomeSection } from "./hr-home.api"
import { HR_PAGE, HR_QUICK_ACTIONS } from "./hr-home.links"

type Access = { key: string; groups: ModuleGroup[]; error: string }

function subscribeOrganization(onChange: () => void) {
  window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

function collectHrefs(items: ModuleNavItem[]): string[] {
  return items.flatMap((item) => [item.href, ...collectHrefs(item.children ?? [])]).filter(Boolean)
}

function leaves(items: ModuleNavItem[]): ModuleNavItem[] {
  return items.flatMap((item) => (item.children?.length ? leaves(item.children) : item.href ? [item] : []))
}

/** A card's part of its section's answer (null until the answer arrives). */
function part<P>(load: SectionLoad<HrDashboard>, pick: (summary: HrDashboard) => P | null | undefined): SectionLoad<P> {
  return { loading: load.loading, error: load.error, data: load.data ? (pick(load.data) ?? null) : null }
}

/** The answer came and holds nothing of this part (the user may read none of its pages): the card is left out. */
function arrivedEmpty(load: SectionLoad<HrDashboard>, pick: (summary: HrDashboard) => unknown) {
  return !load.error && load.data != null && pick(load.data) == null
}

/**
 * The HR & Payroll module's home page: the header with headline figures and quick actions, what is waiting for the user
 * and what needs attention, the workforce, attendance, leave and payroll, what is coming up, and every HR page the user may
 * open. Each card loads on its own (GET /hr/dashboard/summary/{section}) and shows only what the user's menus allow (the API
 * checks every part again); figures are the top bar's company's.
 */
export function HrHomeWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [eventFilter, setEventFilter] = useState<"all" | "hr" | "celebrations">("all")
  const knownOrganizationId = useSyncExternalStore(subscribeOrganization, readSelectedOrganizationId, () => null)
  const userName = useHeroUserName()
  const organizationId = knownOrganizationId ?? ""

  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId }), [apiUrl, organizationId])
  const requestKey = JSON.stringify([knownOrganizationId, refreshVersion])
  const refresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  const handleError = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  // The HR pages the user sees in the sidebar (links, quick actions and the pages card follow it).
  const [access, setAccess] = useState<Access | null>(null)
  useEffect(() => {
    if (!organizationId) return
    let cancelled = false
    loadVisibleGroups("hr-payroll", ctx)
      .then((groups) => {
        if (!cancelled) setAccess({ key: requestKey, groups, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = caught instanceof Error ? caught.message : "Unable to load your HR pages."
        setAccess({ key: requestKey, groups: [], error: handleError(message) ? "" : message })
      })
    return () => {
      cancelled = true
    }
  }, [ctx, handleError, organizationId, requestKey])
  const accessLoading = Boolean(organizationId) && access?.key !== requestKey
  const groups = useMemo(() => access?.groups ?? [], [access])
  const hrefs = useMemo(() => new Set(groups.flatMap((group) => collectHrefs(group.items))), [groups])
  const canOpen = useCallback(
    (href: string) => {
      if (hrefs.has(href)) return true
      const base = href.split("?")[0]
      return hrefs.has(base) || [...hrefs].some((known) => known.split("?")[0] === base)
    },
    [hrefs],
  )

  const loadSection = useCallback((section: HrHomeSection) => fetchHrHomeSection(ctx, section), [ctx])
  const sections = useSectionLoads<HrHomeSection, HrDashboard>({
    sections: HR_HOME_SECTIONS,
    load: loadSection,
    requestKey,
    enabled: Boolean(organizationId),
    onError: handleError,
    fallback: "Unable to load this part of the HR overview.",
  })
  const s = sections.state
  const first = HR_HOME_SECTIONS.map((section) => s[section].data).find(Boolean) ?? null
  const workforce = s.workforce.data?.workforce
  const attendance = s.attendance.data?.attendance
  const leave = s.leave.data?.leave
  const todo = s.todo.data?.todo
  const refreshing = HR_HOME_SECTIONS.some((section) => s[section].loading)

  const present = attendance?.statuses.find((x) => x.status === "PRESENT")?.count
  const forMe = todo?.filter((item) => item.forMe).reduce((sum, item) => sum + item.count, 0)
  const critical = todo?.filter((item) => item.severity === "CRITICAL").length ?? 0
  const headlines: HrHeadline[] = [
    {
      key: "employees",
      label: "Active employees",
      value: arrivedEmpty(s.workforce, (x) => x.workforce) ? "-" : (workforce?.activeEmployees ?? null),
      detail: workforce ? `+${workforce.joinedThisMonth} joined · ${workforce.separatedThisMonth} left this month` : undefined,
      href: HR_PAGE.employees,
    },
    {
      key: "present",
      label: "Present",
      value: arrivedEmpty(s.attendance, (x) => x.attendance)
        ? "-"
        : attendance
          ? attendance.presentRate == null
            ? "-"
            : `${attendance.presentRate.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`
          : null,
      detail: attendance?.attendanceDate ? `${present ?? 0} of ${attendance.employeesCounted} · ${attendance.late} late` : attendance ? "No day worked out yet" : undefined,
      href: HR_PAGE.attendanceDays,
    },
    {
      key: "leave",
      label: "On leave today",
      value: arrivedEmpty(s.leave, (x) => x.leave) ? "-" : (leave?.onLeaveToday ?? null),
      detail: leave ? `${leave.upcoming7Days} more starting in 7 days` : undefined,
      href: HR_PAGE.leaveCalendar,
    },
    {
      key: "todo",
      label: "Waiting for you",
      value: s.todo.error ? "-" : (forMe ?? null),
      detail: todo ? (critical ? `${critical} critical item${critical === 1 ? "" : "s"} to fix` : "Approvals and your own tasks") : undefined,
      tone: critical ? "red" : forMe ? "amber" : undefined,
    },
  ]
  const quickActions = accessLoading ? [] : HR_QUICK_ACTIONS.filter((action) => canOpen(action.href))

  const showWorkforce = !arrivedEmpty(s.workforce, (x) => x.workforce)
  const showAttendance = !arrivedEmpty(s.attendance, (x) => x.attendance)
  const showLeave = !arrivedEmpty(s.leave, (x) => x.leave)
  const showPayroll = !arrivedEmpty(s.payroll, (x) => x.payroll)
  const showEvents = !arrivedEmpty(s.events, (x) => x.events)
  const pageGroups = groups.filter((group) => leaves(group.items).length)

  // The module's panel clips what overflows: the page scrolls on its own, as the other module home pages do.
  return (
    <ScrollArea className="h-full" viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full">
      <div className="min-w-0 space-y-3 p-2 [contain:inline-size] sm:space-y-4 sm:p-3 lg:p-4">
        <HrHomeHero
          userName={userName}
          companyName={first?.companyName}
          today={first?.today}
          headlines={headlines}
          quickActions={quickActions}
          canOpen={canOpen}
          refreshing={refreshing}
          onRefresh={refresh}
        />
  
        {knownOrganizationId === "" ? (
          <HomeCard title="Choose an organization" icon={Building2}>
            <EmptyNote text="Pick an organization from the top bar to see its HR overview." />
          </HomeCard>
        ) : null}
  
        {knownOrganizationId !== "" ? (
          <>
            <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-3">
              <div className="min-w-0 xl:col-span-1">
                <HrHomeTodo
                  items={todo ?? null}
                  loading={s.todo.loading}
                  error={s.todo.error}
                  onRetry={() => sections.retry("todo")}
                  canOpen={canOpen}
                />
              </div>
              {showWorkforce ? (
                <div className="min-w-0 xl:col-span-2">
                  <HrWorkforceCard state={part(s.workforce, (x) => x.workforce)} onRetry={() => sections.retry("workforce")} canOpen={canOpen} />
                </div>
              ) : null}
            </div>
  
            {showAttendance || showLeave ? (
              <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-3">
                {showAttendance ? (
                  <div className={showLeave ? "min-w-0 xl:col-span-2" : "min-w-0 xl:col-span-3"}>
                    <HrAttendanceCard state={part(s.attendance, (x) => x.attendance)} onRetry={() => sections.retry("attendance")} canOpen={canOpen} />
                  </div>
                ) : null}
                {showLeave ? (
                  <div className={showAttendance ? "min-w-0" : "min-w-0 xl:col-span-3"}>
                    <HrLeaveCard state={part(s.leave, (x) => x.leave)} onRetry={() => sections.retry("leave")} canOpen={canOpen} />
                  </div>
                ) : null}
              </div>
            ) : null}
  
            {showPayroll || showEvents ? (
              <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-3">
                {showPayroll ? (
                  <div className={showEvents ? "min-w-0 xl:col-span-2" : "min-w-0 xl:col-span-3"}>
                    <HrPayrollCard state={part(s.payroll, (x) => x.payroll)} onRetry={() => sections.retry("payroll")} canOpen={canOpen} />
                  </div>
                ) : null}
                {showEvents ? (
                  <div className={showPayroll ? "min-w-0" : "min-w-0 xl:col-span-3"}>
                    <HrEventsCard
                      state={part(s.events, (x) => x.events)}
                      onRetry={() => sections.retry("events")}
                      canOpen={canOpen}
                      filter={eventFilter}
                      onFilter={setEventFilter}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
  
            <HomeCard
              title="All HR & Payroll pages"
              note="Every page of the module you can open, as in the left menu."
              icon={LayoutGrid}
              iconClassName="bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15"
            >
              {accessLoading ? (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {Array.from({ length: 4 }, (_, index) => (
                    <Skeleton key={index} className="h-28 rounded-lg" />
                  ))}
                </div>
              ) : access?.error ? (
                <EmptyNote text={access.error} />
              ) : pageGroups.length ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {pageGroups.map((group) => (
                    <div key={group.label} className="min-w-0 rounded-lg border border-slate-200/70 p-2.5 dark:border-white/10">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-50">{group.label}</p>
                      {group.description ? (
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{group.description}</p>
                      ) : null}
                      <ul className="mt-1.5 space-y-0.5">
                        {leaves(group.items).map((page) => (
                          // Label too: a submenu may link a page the group lists as well (Leave → Leave Reports, HR Reports).
                          <li key={`${page.label}|${page.href}`}>
                            <Link
                              href={page.href}
                              className="group flex min-w-0 items-center justify-between gap-2 rounded-md px-1.5 py-1 text-xs text-slate-700 transition hover:bg-amber-50 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white"
                            >
                              <span className="truncate">{page.label}</span>
                              <ArrowRight className="size-3 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-amber-600 dark:text-slate-600 dark:group-hover:text-amber-300" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyNote text="No HR & Payroll page is open to you yet. Ask an organization admin for menu permission." />
              )}
            </HomeCard>
          </>
        ) : null}
      </div>
    </ScrollArea>
  )
}
