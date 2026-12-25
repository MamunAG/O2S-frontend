"use client"

import Link from "@/components/app-link"
import { useState } from "react"
import { AlertOctagon, AlertTriangle, Info, ListTodo } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { ATTENTION_LINKS, MODULE_LOOK, moduleKeyOf } from "../home.links"
import { formatCount, type HomeAttentionItem, type HomeSeverity } from "../home.types"
import { EmptyNote, HomeCard, SectionFailure } from "./home-ui"

// Status colours are reserved for state and always come with their icon and word (never colour alone).
const SEVERITY: Record<HomeSeverity, { label: string; icon: typeof Info; badge: string; bar: string }> = {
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

const SHOWN = 7

/** What needs doing across the app, worst first: each row says how many, why, and opens its screen. */
export function HomeAttention({
  items,
  loading,
  error,
  onRetry,
  canOpen,
}: {
  items: HomeAttentionItem[] | null
  loading: boolean
  error: string
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  const [showAll, setShowAll] = useState(false)
  const list = items ?? []
  const visible = showAll ? list : list.slice(0, SHOWN)

  return (
    <HomeCard
      title="Needs attention"
      note="এখন যা করা দরকার: দেরি হয়ে যাওয়া, শীঘ্রই সময় শেষ হবে বা অনুমোদনের অপেক্ষায়; সবচেয়ে জরুরি আগে।"
      icon={ListTodo}
      iconClassName="bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20"
      action={
        list.length ? (
          <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums dark:bg-white dark:text-slate-900">
            {list.length}
          </span>
        ) : null
      }
      className="h-full"
    >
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
          text="All clear: nothing overdue or waiting for you in the screens you can open."
          className="min-h-40 gap-2 border-emerald-200 text-emerald-700 dark:border-emerald-400/20 dark:text-emerald-300"
        />
      ) : (
        <div aria-busy={loading} className={cn("space-y-1.5 transition-opacity", loading && "opacity-60")}>
          <ul className="space-y-1.5">
            {visible.map((item) => {
              const severity = SEVERITY[item.severity] ?? SEVERITY.INFO
              const SeverityIcon = severity.icon
              const moduleKey = moduleKeyOf(item.module)
              const href = ATTENTION_LINKS[item.key]
              const open = href && canOpen(href)
              const body = (
                <>
                  <span className={cn("w-1 self-stretch rounded-full", severity.bar)} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[10px] font-semibold ring-1",
                          severity.badge,
                        )}
                      >
                        <SeverityIcon className="size-3" aria-hidden />
                        {severity.label}
                      </span>
                      {moduleKey ? (
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{MODULE_LOOK[moduleKey].label}</span>
                      ) : (
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{item.module}</span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-semibold text-slate-900 dark:text-slate-50">{item.title}</span>
                    {item.detail ? (
                      <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{item.detail}</span>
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
                      className={cn(rowClass, "transition hover:border-blue-300 hover:bg-blue-50/40 dark:hover:border-blue-400/30 dark:hover:bg-blue-500/5")}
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
    </HomeCard>
  )
}
