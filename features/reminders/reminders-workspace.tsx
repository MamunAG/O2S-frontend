"use client"

// Reminders & follows: the caller's own reminders (set on any record of the app, or on nothing) and the records they
// follow, each with how they are told (notification, email or both). Every member manages only their own, in the
// selected organization; no menu permission is needed.

import { useCallback, useEffect, useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { Bell, Eye } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import { cancelReminder, deleteReminder, fetchFollows, fetchReminders, fetchReminderSummary, unfollowRecord } from "./reminders.api"
import {
  EMPTY_FOLLOW_FILTERS,
  EMPTY_REMINDER_FILTERS,
  type FollowFilters,
  type RecordWatchRecord,
  type ReminderFilters,
  type ReminderRecord,
} from "./reminders.types"
import { followToForm, reminderToForm } from "./reminders.utils"
import { FollowsSection } from "./component/follows-section"
import { RemindersSection } from "./component/reminders-section"
import { useSubscriptionDialogs } from "./component/subscription-dialogs"
import {
  endSessionOnAuthFailure,
  errorMessage,
  isAuthFailure,
  REMINDERS_QUERY_KEY,
  useRecordTypes,
  useRemindersContext,
} from "./use-reminders"

export type RemindersTab = "reminders" | "follows"

type Confirm =
  | { kind: "delete-reminder"; reminder: ReminderRecord }
  | { kind: "unfollow"; follow: RecordWatchRecord }

const TABS: Array<{ value: RemindersTab; label: string; icon: typeof Bell }> = [
  { value: "reminders", label: "My reminders", icon: Bell },
  { value: "follows", label: "Records I follow", icon: Eye },
]

export function RemindersWorkspace({ apiUrl, initialTab = "reminders" }: { apiUrl: string; initialTab?: RemindersTab }) {
  const client = useQueryClient()
  const { ctx, organizationId, knownOrganizationId } = useRemindersContext(apiUrl)
  const enabled = Boolean(organizationId)
  const [tab, setTab] = useState<RemindersTab>(initialTab)

  const [reminderFilters, setReminderFilters] = useState<ReminderFilters>(EMPTY_REMINDER_FILTERS)
  const [reminderPage, setReminderPage] = useState(1)
  const [reminderLimit, setReminderLimit] = useState(10)
  const [followFilters, setFollowFilters] = useState<FollowFilters>(EMPTY_FOLLOW_FILTERS)
  const [followPage, setFollowPage] = useState(1)
  const [followLimit, setFollowLimit] = useState(10)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [working, setWorking] = useState(false)

  const types = useRecordTypes(ctx)
  const summary = useQuery({
    queryKey: [REMINDERS_QUERY_KEY, "summary", organizationId],
    queryFn: () => fetchReminderSummary(ctx),
    enabled,
  })
  const reminders = useQuery({
    queryKey: [REMINDERS_QUERY_KEY, "list", organizationId, reminderFilters, reminderPage, reminderLimit],
    queryFn: () => fetchReminders(ctx, reminderFilters, reminderPage, reminderLimit),
    enabled,
    placeholderData: keepPreviousData,
  })
  const follows = useQuery({
    queryKey: [REMINDERS_QUERY_KEY, "follows", organizationId, followFilters, followPage, followLimit],
    queryFn: () => fetchFollows(ctx, followFilters, followPage, followLimit),
    enabled,
    placeholderData: keepPreviousData,
  })

  const { openReminder, openFollow, dialogs } = useSubscriptionDialogs(ctx)

  const failure = reminders.error ?? follows.error ?? summary.error ?? types.error
  useEffect(() => {
    if (failure) endSessionOnAuthFailure(failure)
  }, [failure])

  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: [REMINDERS_QUERY_KEY] })
  }, [client])

  const editReminder = useCallback((reminder: ReminderRecord) => openReminder(reminderToForm(reminder), reminder.id), [openReminder])
  const editFollow = useCallback((follow: RecordWatchRecord) => openFollow(followToForm(follow), follow.id), [openFollow])
  const remindAbout = useCallback(
    (follow: RecordWatchRecord) =>
      openReminder({
        entityType: follow.entityType,
        entity: { id: follow.entityId, label: follow.entityLabel ?? follow.entityId },
        link: follow.link ?? "",
      }),
    [openReminder],
  )

  const runCancel = useCallback(
    async (reminder: ReminderRecord) => {
      try {
        await cancelReminder(ctx, reminder.id)
        toast.success("Reminder cancelled.")
        await client.invalidateQueries({ queryKey: [REMINDERS_QUERY_KEY] })
      } catch (error) {
        if (!endSessionOnAuthFailure(error)) toast.error(errorMessage(error, "Unable to cancel the reminder."))
      }
    },
    [client, ctx],
  )
  const askDelete = useCallback((reminder: ReminderRecord) => setConfirm({ kind: "delete-reminder", reminder }), [])
  const askUnfollow = useCallback((follow: RecordWatchRecord) => setConfirm({ kind: "unfollow", follow }), [])

  async function runConfirm() {
    if (!confirm) return
    setWorking(true)
    try {
      if (confirm.kind === "delete-reminder") {
        await deleteReminder(ctx, confirm.reminder.id)
        toast.success("Reminder deleted.")
      } else {
        await unfollowRecord(ctx, confirm.follow.id)
        toast.success(`You no longer follow ${confirm.follow.entityLabel ?? "the record"}.`)
      }
      setConfirm(null)
      await client.invalidateQueries({ queryKey: [REMINDERS_QUERY_KEY] })
    } catch (error) {
      if (!endSessionOnAuthFailure(error)) toast.error(errorMessage(error, "Unable to finish this."))
    } finally {
      setWorking(false)
    }
  }

  const counts = summary.data
  const badges = counts
    ? [
        { label: `${counts.pendingCount} pending`, variant: "secondary" as const },
        ...(counts.dueTodayCount > 0 ? [{ label: `${counts.dueTodayCount} due in 24 h`, variant: "default" as const }] : []),
        { label: `${counts.followCount} followed`, variant: "outline" as const },
      ]
    : []

  return (
    <div className="space-y-4 p-2 sm:p-3 lg:p-4">
      <ModulePageHeader
        eyebrow="My account"
        title="Reminders & follows"
        description="Reminders you set and records you follow, by notification, email or both."
        badges={badges}
        onRefresh={refresh}
        actions={
          <AppActionButton icon={<Eye />} onClick={() => openFollow()} disabled={!enabled}>
            Follow a record
          </AppActionButton>
        }
        onCreate={enabled ? () => openReminder() : undefined}
        createLabel="New reminder"
      />

      {knownOrganizationId === "" ? (
        <Card className="border-dashed">
          <CardContent className="px-4 py-6 text-center text-sm text-slate-600 dark:text-slate-300">
            Choose or create an organization first: reminders and follows belong to one.
          </CardContent>
        </Card>
      ) : null}

      {failure && !isAuthFailure(failure) ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          {errorMessage(failure, "Unable to load your reminders.")}
        </div>
      ) : null}

      <div role="tablist" aria-label="Reminders and follows" className="flex flex-wrap gap-1">
        {TABS.map(({ value, label, icon: Icon }) => {
          const count = value === "reminders" ? counts?.pendingCount : counts?.followCount
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition",
                tab === value
                  ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                  : "border-slate-200 bg-white/80 text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {label}
              {count != null ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[11px] tabular-nums",
                    tab === value ? "bg-white/20 dark:bg-slate-900/15" : "bg-slate-100 dark:bg-white/10",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      {tab === "reminders" ? (
        <RemindersSection
          data={reminders.data?.items ?? []}
          meta={reminders.data?.meta ?? null}
          page={reminderPage}
          limit={reminderLimit}
          loading={enabled && (reminders.isLoading || (reminders.isFetching && reminders.isPlaceholderData))}
          filters={reminderFilters}
          types={types.data ?? []}
          onFilterChange={(next) => {
            setReminderFilters(next)
            setReminderPage(1)
          }}
          onPageChange={setReminderPage}
          onLimitChange={setReminderLimit}
          onCreate={() => openReminder()}
          onEdit={editReminder}
          onCancel={runCancel}
          onDelete={askDelete}
        />
      ) : (
        <FollowsSection
          data={follows.data?.items ?? []}
          meta={follows.data?.meta ?? null}
          page={followPage}
          limit={followLimit}
          loading={enabled && (follows.isLoading || (follows.isFetching && follows.isPlaceholderData))}
          filters={followFilters}
          types={types.data ?? []}
          onFilterChange={(next) => {
            setFollowFilters(next)
            setFollowPage(1)
          }}
          onPageChange={setFollowPage}
          onLimitChange={setFollowLimit}
          onCreate={() => openFollow()}
          onEdit={editFollow}
          onRemind={remindAbout}
          onUnfollow={askUnfollow}
        />
      )}

      {dialogs}

      <AppConfirmDialog
        open={confirm != null}
        title={confirm?.kind === "unfollow" ? "Unfollow this record?" : "Delete this reminder?"}
        description={
          confirm?.kind === "unfollow"
            ? `You will no longer be told about changes to ${confirm.follow.entityLabel ?? "this record"}. You can follow it again at any time.`
            : `"${confirm?.kind === "delete-reminder" ? confirm.reminder.title : ""}" is removed for good. To only stop it, cancel it instead.`
        }
        confirmLabel={confirm?.kind === "unfollow" ? "Unfollow" : "Delete"}
        destructive
        working={working}
        onOpenChange={(open) => (open || working ? undefined : setConfirm(null))}
        onConfirm={() => void runConfirm()}
      />
    </div>
  )
}
