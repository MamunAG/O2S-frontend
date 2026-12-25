"use client"

import Link from "@/components/app-link"
import { useState } from "react"
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, ListTodo, UserCheck } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { formatCount } from "@/features/home/home.types"
import { EmptyNote, HomeCard, SectionFailure } from "@/features/home/component/home-ui"
import { cn } from "@/lib/utils"

import type { HrSeverity, HrTodoItem } from "../hr-home.api"
import { TODO_LINKS } from "../hr-home.links"

// Status colours are reserved for state and always come with their icon and word (never colour alone).
const SEVERITY: Record<HrSeverity, { label: string; icon: typeof Info; badge: string; bar: string }> = {
  CRITICAL: {
    label: "Critical",
    icon: AlertOctagon,
    badge: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20",
    bar: "bg-[#dc3c3d]",
  },
  WARNING: {
    label: "Warning",
    icon: AlertTriangle,
    badge: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
    bar: "bg-[#fbb315]",
  },
  INFO: {
    label: "To do",
    icon: Info,
    badge: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15",
    bar: "bg-slate-300 dark:bg-slate-600",
  },
}

const AREA_LABEL: Record<string, string> = {
  employees: "Employees",
  attendance: "Attendance",
  leave: "Leave",
  payroll: "Payroll",
  setup: "Setup",
}

const SHOWN = 6

type Tab = "mine" | "team"

/**
 * What needs doing in HR & Payroll: "Waiting for you" = what the user can act on themselves (approvals for them, their own
 * returned leave, their prepared runs), "Needs attention" = the rest, worst first. Each row opens its page.
 */
export function HrHomeTodo({
  items,
  loading,
  error,
  onRetry,
  canOpen,
}: {
  items: HrTodoItem[] | null
  loading: boolean
  error: string
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  const mine = (items ?? []).filter((item) => item.forMe)
  const team = (items ?? []).filter((item) => !item.forMe)
  const [chosen, setChosen] = useState<Tab | null>(null)
  const [showAll, setShowAll] = useState(false)
  // Until the user picks a tab: their own list when it holds anything.
  const tab: Tab = chosen ?? (mine.length || !team.length ? "mine" : "team")
  const list = tab === "mine" ? mine : team
  const visible = showAll ? list : list.slice(0, SHOWN)

  return (
    <HomeCard
      title="To do"
      note="Pending approvals and what needs fixing, most urgent first."
      icon={ListTodo}
      iconClassName="bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20"
      className="h-full"
    >
      <div className="inline-flex w-full rounded-lg border border-slate-200 p-0.5 dark:border-white/10" role="tablist" aria-label="To do lists">
        {(
          [
            ["mine", "Waiting for you", mine.length],
            ["team", "Needs attention", team.length],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setChosen(id)
              setShowAll(false)
            }}
            className={cn(
              "inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-slate-600 transition dark:text-slate-300",
              tab === id && "bg-slate-900 text-white dark:bg-white dark:text-slate-900",
            )}
          >
            {id === "mine" ? <UserCheck className="size-3.5" aria-hidden /> : <AlertTriangle className="size-3.5" aria-hidden />}
            {label}
            {items ? (
              <span
                className={cn(
                  "rounded-full px-1.5 text-[10px] tabular-nums",
                  tab === id ? "bg-white/20 dark:bg-slate-900/10" : "bg-slate-100 dark:bg-white/10",
                )}
              >
                {count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {error ? (
        <SectionFailure message={error} onRetry={onRetry} />
      ) : items == null ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyNote
          text={
            tab === "mine"
              ? "All caught up: nothing is waiting for you."
              : "Nothing needs attention in the pages you can open."
          }
          className="min-h-40 gap-2 border-emerald-200 text-emerald-700 dark:border-emerald-400/20 dark:text-emerald-300"
        />
      ) : (
        <div aria-busy={loading} className={cn("space-y-1.5 transition-opacity", loading && "opacity-60")}>
          <ul className="space-y-1.5">
            {visible.map((item) => {
              const severity = SEVERITY[item.severity] ?? SEVERITY.INFO
              const SeverityIcon = severity.icon
              const href = TODO_LINKS[item.key]
              const open = href && canOpen(href)
              const body = (
                <>
                  <span className={cn("w-1 self-stretch rounded-full", severity.bar)} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[10px] font-semibold ring-1", severity.badge)}>
                        <SeverityIcon className="size-3" aria-hidden />
                        {severity.label}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{AREA_LABEL[item.area] ?? item.area}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-semibold text-slate-900 dark:text-slate-50" title={item.title}>
                      {item.title}
                    </span>
                    {item.detail ? (
                      <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400" title={item.detail}>
                        {item.detail}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-lg font-semibold text-slate-950 tabular-nums dark:text-slate-50">{formatCount(item.count)}</span>
                </>
              )
              const rowClass =
                "flex min-w-0 items-center gap-2.5 rounded-lg border border-slate-200/70 bg-white/70 p-2 dark:border-white/10 dark:bg-white/[0.03]"
              return (
                <li key={item.key}>
                  {open ? (
                    <Link
                      href={href}
                      className={cn(rowClass, "transition hover:border-amber-300 hover:bg-amber-50/40 dark:hover:border-amber-400/30 dark:hover:bg-amber-500/5")}
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className={rowClass}>{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
          {list.length > SHOWN ? (
            <button
              type="button"
              onClick={() => setShowAll((current) => !current)}
              className="text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-300"
            >
              {showAll ? "Show fewer" : `Show all ${list.length}`}
            </button>
          ) : null}
        </div>
      )}

      {items && items.length === 0 && !error ? (
        <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-3.5" aria-hidden />
          Everything in HR &amp; Payroll is up to date.
        </p>
      ) : null}
    </HomeCard>
  )
}
