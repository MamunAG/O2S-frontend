"use client"

// The home page's short list: the caller's next reminders and the latest changes to records they follow, with the
// counts and a quick "New reminder". Every member has it (their own rows only; no menu).

import Link from "@/components/app-link"
import { useQuery } from "@tanstack/react-query"
import { BellRing, Eye, Plus } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { EmptyNote, HomeCard, OpenLink, SectionFailure } from "@/features/home/component/home-ui"

import { fetchReminderSummary, type ApiContext } from "../reminders.api"
import { REMINDERS_PAGE } from "../reminders.types"
import { channelText, formatWhen, relativeTime, reminderRecordKind } from "../reminders.utils"
import { errorMessage, REMINDERS_QUERY_KEY } from "../use-reminders"
import { useSubscriptionDialogs } from "./subscription-dialogs"

const ALWAYS = () => true

function Count({ label, value, href, alert = false }: { label: string; value: number; href: string; alert?: boolean }) {
  return (
    <Link
      href={href}
      className="min-w-0 rounded-lg border border-slate-200/70 px-2.5 py-1.5 transition hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"
    >
      <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p
        className={
          alert && value > 0
            ? "text-lg font-semibold tabular-nums text-blue-700 dark:text-blue-300"
            : "text-lg font-semibold tabular-nums text-slate-950 dark:text-slate-50"
        }
      >
        {value}
      </p>
    </Link>
  )
}

export function RemindersHomeCard({ ctx }: { ctx: ApiContext }) {
  const summary = useQuery({
    queryKey: [REMINDERS_QUERY_KEY, "summary", ctx.organizationId],
    queryFn: () => fetchReminderSummary(ctx),
    enabled: Boolean(ctx.organizationId),
  })
  const { openReminder, dialogs } = useSubscriptionDialogs(ctx)
  const data = summary.data

  return (
    <HomeCard
      title="Reminders & follows"
      note="আপনার পরের রিমাইন্ডারগুলো আর আপনি যেসব রেকর্ড ফলো করেন তাতে সর্বশেষ পরিবর্তন; নোটিফিকেশন, ইমেইল বা দুটোতেই জানানো হয়।"
      icon={BellRing}
      iconClassName="bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-400/10 dark:text-blue-200 dark:ring-blue-400/20"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openReminder()}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-300"
          >
            <Plus className="size-3" aria-hidden />
            New reminder
          </button>
          <OpenLink href={REMINDERS_PAGE} label="All" canOpen={ALWAYS} />
        </div>
      }
    >
      {summary.isLoading ? (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      ) : summary.error ? (
        <SectionFailure message={errorMessage(summary.error, "Unable to load your reminders.")} onRetry={() => void summary.refetch()} />
      ) : data ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Count label="Pending" value={data.pendingCount} href={REMINDERS_PAGE} />
            <Count label="Due in 24 h" value={data.dueTodayCount} href={REMINDERS_PAGE} alert />
            <Count label="Following" value={data.followCount} href={`${REMINDERS_PAGE}?tab=follows`} />
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Next reminders</p>
            {data.upcoming.length ? (
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {data.upcoming.map((reminder) => (
                  <li key={reminder.id} className="flex min-w-0 items-start justify-between gap-2 py-1.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100" title={reminder.title}>
                        {reminder.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={channelText(reminder)}>
                        {formatWhen(reminder.remindAt)}
                        {/* what it is about: "TNA · TNA Task: JOB-1027 · Zara", else how it is sent */}
                        {reminder.entityType || reminder.pageName
                          ? ` · ${reminderRecordKind(reminder)}${reminder.entityLabel ? `: ${reminder.entityLabel}` : ""}`
                          : ` · ${channelText(reminder)}`}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-400/10 dark:text-blue-200">
                      {relativeTime(reminder.remindAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyNote text="No reminder set. Use New reminder, or Remind / follow in the top bar on any page." className="min-h-14" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Latest on records you follow</p>
            {data.recentFollows.length ? (
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {data.recentFollows.map((follow) => (
                  <li key={follow.id} className="flex min-w-0 items-start gap-2 py-1.5">
                    <Eye className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                        {follow.entityTypeTitle ?? follow.entityType} {follow.entityLabel}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={follow.lastChange ?? undefined}>
                        {follow.recordDeletedAt ? "Deleted" : follow.lastChange || "No change yet"}
                        {follow.lastNotifiedAt ? ` · ${relativeTime(follow.lastNotifiedAt)}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyNote text="You follow no record yet: follow a job, an L/C or a shipment to hear about its changes." className="min-h-14" />
            )}
          </div>
        </div>
      ) : null}
      {dialogs}
    </HomeCard>
  )
}
