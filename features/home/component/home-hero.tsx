"use client"

import Link from "@/components/app-link"
import { Bell, CheckCircle2, LayoutGrid, AlertTriangle } from "lucide-react"

import AppRefreshButton from "@/components/app-refresh-button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { MODULE_LOOK, type QuickAction } from "../home.links"
import { formatDay } from "../home.types"

function greeting(hour: number) {
  if (hour < 5) return "Working late"
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function Chip({ icon: Icon, children, tone }: { icon: typeof Bell; children: React.ReactNode; tone?: "alert" | "good" }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
        tone === "alert"
          ? "border-red-200 bg-red-50 text-red-700 dark:border-red-400/20 dark:bg-red-500/10 dark:text-red-300"
          : tone === "good"
            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300"
            : "border-slate-200 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{children}</span>
    </span>
  )
}

/** The welcome: who and where, how much of the app is theirs, what needs them, and the jobs they start most. */
export function HomeHero({
  userName,
  organizationName,
  today,
  moduleCount,
  screenCount,
  accessLoading,
  attentionCount,
  criticalCount,
  attentionLoading,
  unreadNotifications,
  quickActions,
  onRefresh,
}: {
  userName: string
  organizationName?: string | null
  today?: string | null
  moduleCount: number
  screenCount: number
  accessLoading: boolean
  attentionCount: number
  criticalCount: number
  attentionLoading: boolean
  unreadNotifications?: number | null
  quickActions: QuickAction[]
  onRefresh: () => void
}) {
  const now = new Date()
  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/70 bg-white/80 p-4 shadow-[0_20px_60px_rgba(15,23,42,0.10)] backdrop-blur sm:p-6 dark:border-white/10 dark:bg-slate-950/70 dark:shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-blue-400/15 blur-3xl dark:bg-blue-500/15"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 left-1/3 size-72 rounded-full bg-emerald-400/10 blur-3xl dark:bg-emerald-500/10"
      />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
            {organizationName || "O2S"} · Order To Ship
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50" suppressHydrationWarning>
            {greeting(now.getHours())}
            {userName ? `, ${userName}` : ""}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
            Enquiries, orders, samples, shipments, L/Cs, quality, people and payroll in one place. Here is where things
            stand {today ? `on ${formatDay(today)}` : "today"}.
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {accessLoading ? (
              <Skeleton className="h-6 w-56 rounded-full" />
            ) : (
              <Chip icon={LayoutGrid}>
                {moduleCount} {moduleCount === 1 ? "module" : "modules"} · {screenCount} screens open to you
              </Chip>
            )}
            {attentionLoading ? (
              <Skeleton className="h-6 w-44 rounded-full" />
            ) : attentionCount > 0 ? (
              <Chip icon={AlertTriangle} tone={criticalCount > 0 ? "alert" : undefined}>
                {attentionCount} {attentionCount === 1 ? "thing needs" : "things need"} attention
                {criticalCount > 0 ? ` · ${criticalCount} critical` : ""}
              </Chip>
            ) : (
              <Chip icon={CheckCircle2} tone="good">
                Nothing needs your attention
              </Chip>
            )}
            {unreadNotifications ? (
              <Chip icon={Bell}>
                {unreadNotifications} unread {unreadNotifications === 1 ? "notification" : "notifications"}
              </Chip>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AppRefreshButton title="Refresh" triggerRefresh={onRefresh} />
        </div>
      </div>

      {quickActions.length ? (
        <div className="relative mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {quickActions.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group flex min-w-0 items-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 p-2 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-blue-400/30"
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg ring-1",
                    MODULE_LOOK[action.module].chip,
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-50">{action.label}</span>
                  <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">{action.hint}</span>
                </span>
              </Link>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
