"use client"

// A list's Reminders column and its "Set reminder" dialog (Job Entry, TNA): the signed-in user's own reminders per row
// (O2S /support/reminder/counts, React Query, refreshed by every reminder save through REMINDERS_QUERY_KEY), and the
// dialog for one row. Usage:
//   const reminders = useRowReminders(ctx, "job", jobs.map((job) => job.id))
//   <ReminderCountCell count={reminders.counts[job.id]} onOpen={() => reminders.open(target)} … />  + {reminders.dialog}

import { useCallback, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { RecordRemindersDialog, type ReminderTarget } from "./component/record-reminders-dialog"
import { fetchReminderCounts, type ApiContext } from "./reminders.api"
import type { ReminderCount } from "./reminders.types"
import { REMINDERS_QUERY_KEY } from "./use-reminders"

export function useRowReminders(ctx: ApiContext, entityType: string, ids: string[]) {
  const idList = useMemo(() => [...new Set(ids.filter(Boolean))].slice(0, 200), [ids])
  const counts = useQuery({
    queryKey: [REMINDERS_QUERY_KEY, "counts", ctx.organizationId, entityType, idList.join(",")],
    queryFn: () => fetchReminderCounts(ctx, { entityType }, idList),
    enabled: Boolean(ctx.organizationId) && idList.length > 0,
    staleTime: 30_000,
  })
  const byId = useMemo(
    () => Object.fromEntries((counts.data ?? []).map((count) => [count.id, count])) as Record<string, ReminderCount>,
    [counts.data],
  )

  const [opened, setOpened] = useState<{ key: number; target: ReminderTarget } | null>(null)
  const open = useCallback((target: ReminderTarget) => setOpened((current) => ({ key: (current?.key ?? 0) + 1, target })), [])
  const close = useCallback(() => setOpened(null), [])

  const dialog = opened ? <RecordRemindersDialog key={opened.key} ctx={ctx} target={opened.target} onClose={close} /> : null

  return { counts: byId, open, dialog }
}
