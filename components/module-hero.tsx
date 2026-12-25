"use client"

import { useSyncExternalStore, type ReactNode } from "react"
import Link from "@/components/app-link"
import { Loader2, RefreshCcw, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getAuthUserLabel, parseStoredAuthUser } from "@/lib/auth-session"
import { cn } from "@/lib/utils"

/** One headline figure: null shows a skeleton (still loading). */
export type ModuleHeroHeadline = {
  key: string
  label: string
  value: number | string | null
  detail?: string
  /** A page it opens (shown as a link only when `canOpen` allows it) … */
  href?: string
  /** … or an action on the page itself (a dashboard tab). */
  onOpen?: () => void
  /** amber: waiting for someone; red: gone wrong (always with the words in `detail`, never colour alone). */
  tone?: "amber" | "red"
}

export type ModuleHeroQuickAction = { label: string; hint: string; href: string; icon: LucideIcon }

export type ModuleHeroChip = { key: string; icon: LucideIcon; label: string }

const NUMBER = new Intl.NumberFormat("en-US")

const BOX_CLASS = "block min-w-0 rounded-xl border border-slate-200/80 bg-white/80 p-3 text-left dark:border-white/10 dark:bg-white/[0.04]"
const BOX_HOVER_CLASS = "transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-sm dark:hover:border-amber-400/30"

const subscribeNothing = () => () => {}

let userNameCache: { raw: string | null; name: string } | null = null

function readUserName() {
  const raw = window.localStorage.getItem("auth_user")
  if (userNameCache?.raw !== raw) userNameCache = { raw, name: getAuthUserLabel(parseStoredAuthUser(raw), "") }
  return userNameCache.name
}

/** The signed-in user's name for the greeting ("" on the server). */
export function useHeroUserName() {
  return useSyncExternalStore(subscribeNothing, readUserName, () => "")
}

function greetingOf(hour: number) {
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
}

/**
 * A module home page's header (HR & Payroll, Merchandising, Commercial, Quality): the module, a greeting, one line on what
 * the page shows, chips (company, day …), Refresh, up to four headline figures and the quick actions. It follows the
 * light / dark theme. `children` sits under the headlines (the Merchandising Dashboard's report tabs).
 */
export function ModuleHero({
  icon: Icon,
  eyebrow,
  userName,
  description,
  chips = [],
  headlines = [],
  quickActions = [],
  canOpen = () => true,
  refreshing,
  onRefresh,
  children,
}: {
  icon: LucideIcon
  eyebrow: string
  userName: string
  description: string
  chips?: ModuleHeroChip[]
  headlines?: ModuleHeroHeadline[]
  quickActions?: ModuleHeroQuickAction[]
  canOpen?: (href: string) => boolean
  refreshing: boolean
  onRefresh: () => void
  children?: ReactNode
}) {
  const greeting = greetingOf(new Date().getHours())

  return (
    <section className="relative overflow-hidden rounded-2xl border border-amber-200/70 bg-white/85 p-4 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur sm:p-5 dark:border-white/10 dark:bg-slate-950/75 dark:shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
      <div aria-hidden className="pointer-events-none absolute -top-24 -left-16 size-72 rounded-full bg-amber-400/20 blur-3xl dark:bg-amber-500/15" />
      <div aria-hidden className="pointer-events-none absolute -right-16 -bottom-28 size-72 rounded-full bg-sky-400/15 blur-3xl dark:bg-sky-500/10" />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.18em] text-amber-800 uppercase dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
            <Icon className="size-3" aria-hidden />
            {eyebrow}
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl dark:text-slate-50" suppressHydrationWarning>
            {greeting}
            {userName ? `, ${userName}` : ""}
          </h1>
          <p className="max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm dark:text-slate-300">{description}</p>
          {chips.length ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
              {chips.map((chip) => {
                const ChipIcon = chip.icon
                return (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 dark:border-white/10 dark:bg-white/5"
                  >
                    <ChipIcon className="size-3" aria-hidden />
                    {chip.label}
                  </span>
                )
              })}
            </div>
          ) : null}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing}
          className="h-8 shrink-0 self-start rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
        >
          {refreshing ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCcw className="size-3.5" />}
          Refresh
        </Button>
      </div>

      {headlines.length ? (
        <div className="relative mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {headlines.map((item) => {
            const body = (
              <>
                <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                {item.value == null ? (
                  <Skeleton className="mt-1 h-7 w-16 rounded-md" />
                ) : (
                  <p
                    className={cn(
                      "truncate text-2xl leading-tight font-semibold text-slate-950 tabular-nums dark:text-slate-50",
                      item.tone === "amber" && "text-amber-700 dark:text-amber-300",
                      item.tone === "red" && "text-red-700 dark:text-red-300",
                    )}
                  >
                    {typeof item.value === "number" ? NUMBER.format(item.value) : item.value}
                  </p>
                )}
                {item.detail ? <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{item.detail}</p> : null}
              </>
            )
            if (item.onOpen) {
              return (
                <button key={item.key} type="button" onClick={item.onOpen} className={cn(BOX_CLASS, BOX_HOVER_CLASS)}>
                  {body}
                </button>
              )
            }
            return item.href && canOpen(item.href) ? (
              <Link key={item.key} href={item.href} className={cn(BOX_CLASS, BOX_HOVER_CLASS)}>
                {body}
              </Link>
            ) : (
              <div key={item.key} className={BOX_CLASS}>
                {body}
              </div>
            )
          })}
        </div>
      ) : null}

      {quickActions.length ? (
        <div className="relative mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {quickActions.map((action) => {
            const ActionIcon = action.icon
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group flex min-w-0 items-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 p-2 transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-sm dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-amber-400/30"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-100 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20">
                  <ActionIcon className="size-3.5" aria-hidden />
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

      {children ? <div className="relative mt-3">{children}</div> : null}
    </section>
  )
}
