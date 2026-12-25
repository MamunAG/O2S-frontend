"use client"

// "Set reminder" on a row of a list (Job Entry's job, a TNA's task): the caller's own reminders already on it (cancel,
// delete, or edit on the Reminders page) and a grid of new ones — one row per event ("Fabric dyeing approval",
// 25-Dec-26; "Accessories receive", 27-Dec-26), each a reminder of its own, saved together. With `events` (a TNA's
// tasks) every row picks the task it is about, which fills its title and day. Reminders are the signed-in user's only.

import { useMemo, useState } from "react"
import Link from "@/components/app-link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Bell, ExternalLink, FileText, Loader2, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"

import { AppCombobox } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"
import { appGridCell } from "@/components/app-grid-keyboard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import { cancelReminder, createReminder, deleteReminder, fetchRowReminders, type ApiContext } from "../reminders.api"
import { REMINDERS_PAGE, type ReminderRecord } from "../reminders.types"
import { defaultReminderTime, formatWhen, localDate, relativeTime, statusClassName, statusText, toInstant } from "../reminders.utils"
import { endSessionOnAuthFailure, errorMessage, REMINDERS_QUERY_KEY } from "../use-reminders"
import { ChannelChoice, FieldLabel } from "./record-picker"

/** Something on the row a reminder can be about (a TNA's task): its id on the page, name and day (yyyy-MM-dd). */
export type ReminderEvent = { id: string; label: string; date?: string | null }

/** The row the reminders hang on. */
export type ReminderTarget = {
  /** The record (a record type's code, "job" / "tna") and its id: the API checks the caller may see it. */
  entityType: string
  entityId: string
  /** What the dialog calls it ("JOB-0012", "TNA of JOB-0012"). */
  label: string
  /** The page and its row id ("Job" + the job); with `events`, `eventPageName` + the event's id instead. */
  pageName: string
  otherPageId: string
  /** The page the reminder opens (a path of the app). */
  link?: string
  /** The row's events (a TNA's tasks): each new reminder picks one. */
  events?: ReminderEvent[]
  eventPageName?: string
  /** The event the first new row is about (a TNA task's bell). */
  initialEventId?: string
  /** Titles offered while typing (the row's usual events); one with a date (an L/C's expiry) fills the day when picked. */
  suggestions?: Array<string | ReminderSuggestion>
}

export type ReminderSuggestion = { label: string; date?: string | null }

type Row = { key: string; event: ReminderEvent | null; title: string; date: string; time: string }

type EventOption = { value: string; label: string; event: ReminderEvent }

const CANCEL_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
const SAVE_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
const SECTION_BUTTON_CLASS = "h-6 rounded-lg px-2 text-xs [&_svg]:size-3"
const HEAD_CLASS = "bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-slate-400"
const TD_CLASS = "px-1.5 py-1 align-top"
const CELL_INPUT_CLASS = "h-7 w-full text-xs"
const GRID_ID = "record-reminders-new"

let rowSerial = 0
const newRowKey = () => `row-${++rowSerial}`

/** A new row's day: the event's day when it is still ahead, else tomorrow. */
function firstDay(event: ReminderEvent | null) {
  const today = localDate(new Date())
  const day = event?.date?.slice(0, 10) ?? ""
  return day && day >= today ? day : defaultReminderTime().date
}

function newRow(event: ReminderEvent | null = null): Row {
  return { key: newRowKey(), event, title: event?.label ?? "", date: firstDay(event), time: "09:00" }
}

function rowProblem(row: Row, index: number, needsEvent: boolean) {
  const at = `Row ${index + 1}`
  if (needsEvent && !row.event) return `${at}: pick the task.`
  if (!row.title.trim()) return `${at}: say what to remind you of.`
  const when = toInstant(row.date, row.time)
  if (!when) return `${at}: choose the day and the time.`
  if (when.getTime() <= Date.now()) return `${at}: the time has passed, choose a time in the future.`
  return ""
}

export function RecordRemindersDialog({
  ctx,
  target,
  onClose,
}: {
  ctx: ApiContext
  target: ReminderTarget
  onClose: () => void
}) {
  const client = useQueryClient()
  const hasEvents = Boolean(target.events?.length)
  // Mounted once per opening (keyed by the caller), so the first row is made here, never copied in from an effect.
  const [rows, setRows] = useState<Row[]>(() => [
    newRow(
      target.events?.find((event) => event.id === target.initialEventId) ??
        (target.events?.length === 1 ? target.events[0] : null),
    ),
  ])
  const [note, setNote] = useState("")
  const [channels, setChannels] = useState({ notifyInApp: true, notifyEmail: true })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const existingKey = [REMINDERS_QUERY_KEY, "row", ctx.organizationId, target.entityType, target.entityId]
  const existing = useQuery({
    queryKey: existingKey,
    queryFn: () => fetchRowReminders(ctx, { entityType: target.entityType, entityId: target.entityId }),
    enabled: Boolean(ctx.organizationId),
  })

  const eventOptions = useMemo<EventOption[]>(
    () => (target.events ?? []).map((event) => ({ value: event.id, label: event.label, event })),
    [target.events],
  )
  const eventLabels = useMemo(() => new Map((target.events ?? []).map((event) => [event.id, event.label])), [target.events])
  const suggestionsId = `${GRID_ID}-suggestions`
  const suggestions = useMemo<ReminderSuggestion[]>(
    () => (target.suggestions ?? []).map((item) => (typeof item === "string" ? { label: item } : item)),
    [target.suggestions],
  )

  function changeTitle(row: Row, title: string) {
    // a suggestion with a day still ahead (the L/C's expiry) brings its day along
    const day = suggestions.find((item) => item.label === title)?.date?.slice(0, 10) ?? ""
    updateRow(row.key, day && day >= localDate(new Date()) ? { title, date: day } : { title })
  }

  const columns = useMemo<AppGridColumn[]>(
    () => [
      { id: "sl", width: 40, resizable: false },
      ...(hasEvents ? [{ id: "task", width: 180 }] : []),
      { id: "title", width: 200, fill: true },
      { id: "date", width: 140 },
      { id: "time", width: 130 },
      { id: "actions", width: 36, resizable: false },
    ],
    [hasEvents],
  )

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function pickEvent(row: Row, event: ReminderEvent | null) {
    // the title follows the task until the user writes their own
    const followsTask = !row.title.trim() || row.title === row.event?.label
    updateRow(row.key, {
      event,
      title: followsTask ? (event?.label ?? "") : row.title,
      date: event?.date && event.date.slice(0, 10) >= localDate(new Date()) ? event.date.slice(0, 10) : row.date,
    })
  }

  function reminderText(reminder: ReminderRecord) {
    if (!hasEvents || reminder.pageName !== target.eventPageName || !reminder.otherPageId) return ""
    return eventLabels.get(reminder.otherPageId) ?? ""
  }

  async function refresh() {
    await client.invalidateQueries({ queryKey: [REMINDERS_QUERY_KEY] })
  }

  async function save() {
    const problem = rows.length === 0 ? "Add a row for each thing to be reminded of." : rows.map((row, index) => rowProblem(row, index, hasEvents)).find(Boolean)
    if (problem) {
      setError(problem)
      return
    }
    if (!channels.notifyInApp && !channels.notifyEmail) {
      setError("Choose how to be reminded: a notification, an email or both.")
      return
    }
    setSubmitting(true)
    setError("")
    let saved = 0
    try {
      for (const row of rows) {
        const at = toInstant(row.date, row.time)
        await createReminder(ctx, {
          title: row.title.trim(),
          note: note.trim() || null,
          entityType: target.entityType,
          entityId: target.entityId,
          pageName: row.event ? (target.eventPageName ?? target.pageName) : target.pageName,
          otherPageId: row.event ? row.event.id : target.otherPageId,
          link: target.link ?? null,
          remindAt: at ? at.toISOString() : null,
          repeatType: "NONE",
          repeatUntil: null,
          notifyInApp: channels.notifyInApp,
          notifyEmail: channels.notifyEmail,
        })
        saved += 1
        // a saved row leaves the grid, so a failure part way never sets the same reminder twice
        setRows((current) => current.filter((item) => item.key !== row.key))
      }
      toast.success(saved === 1 ? "Reminder set." : `${saved} reminders set.`)
      await refresh()
      onClose()
    } catch (failure) {
      if (endSessionOnAuthFailure(failure)) return
      const message = errorMessage(failure, "Unable to save the reminder.")
      setError(saved > 0 ? `${saved} saved; the next one was not: ${message}` : message)
      toast.error(message)
      if (saved > 0) await refresh()
    } finally {
      setSubmitting(false)
    }
  }

  async function act(reminder: ReminderRecord, kind: "cancel" | "delete") {
    setBusyId(reminder.id)
    try {
      if (kind === "cancel") await cancelReminder(ctx, reminder.id)
      else await deleteReminder(ctx, reminder.id)
      toast.success(kind === "cancel" ? "Reminder cancelled." : "Reminder deleted.")
      setConfirmDeleteId(null)
      await refresh()
    } catch (failure) {
      if (endSessionOnAuthFailure(failure)) return
      toast.error(errorMessage(failure, kind === "cancel" ? "Unable to cancel the reminder." : "Unable to delete the reminder."))
    } finally {
      setBusyId(null)
    }
  }

  const reminders = existing.data?.items ?? []
  const today = localDate(new Date())

  return (
    <Dialog open onOpenChange={(open) => (!open && !submitting ? onClose() : undefined)}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-3xl">
        <form
          // min-w-0: a grid item of the dialog, it would otherwise grow to the new-reminders grid's width (R25)
          className="flex max-h-[95dvh] w-full min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle className="truncate">Reminders on {target.label}</DialogTitle>
              <DialogDescription>
                Only you see these. We remind you at each time by notification, email or both.
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </div>
            ) : null}
          </div>

          <ScrollArea
            className="min-h-0 w-full min-w-0 max-w-full flex-1"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            <div className="space-y-4 px-6 py-4">
              <section className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Already set</h3>
                  <Link
                    href={REMINDERS_PAGE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-300"
                  >
                    Edit on the Reminders page
                    <ExternalLink className="size-3" aria-hidden />
                  </Link>
                </div>
                {existing.isLoading ? (
                  <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Loader2 className="size-3.5 animate-spin" /> Loading your reminders…
                  </p>
                ) : existing.error ? (
                  <p className="text-xs text-red-700 dark:text-red-300">{errorMessage(existing.error, "Unable to load your reminders.")}</p>
                ) : reminders.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">You have no reminder on it yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-200/70 rounded-lg border border-slate-200/70 dark:divide-white/10 dark:border-white/10">
                    {reminders.map((reminder) => {
                      const taskName = reminderText(reminder)
                      const task = taskName && taskName !== reminder.title.trim() ? taskName : ""
                      const busy = busyId === reminder.id
                      return (
                        <li key={reminder.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium" title={reminder.title}>
                              {reminder.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {task ? `${task} · ` : ""}
                              {formatWhen(reminder.remindAt)}
                              {reminder.status === "PENDING" ? ` (${relativeTime(reminder.remindAt)})` : ""}
                            </p>
                          </div>
                          <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", statusClassName(reminder.status))}>
                            {statusText(reminder.status)}
                          </Badge>
                          <div className="flex items-center gap-1">
                            {reminder.status === "PENDING" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className={SECTION_BUTTON_CLASS}
                                disabled={busy || submitting}
                                onClick={() => void act(reminder, "cancel")}
                              >
                                <X />
                                Cancel
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn(
                                SECTION_BUTTON_CLASS,
                                "text-red-700 hover:text-red-800 dark:text-red-300",
                                confirmDeleteId === reminder.id && "border-red-300 bg-red-50 dark:border-red-500/40 dark:bg-red-500/10",
                              )}
                              disabled={busy || submitting}
                              onClick={() =>
                                confirmDeleteId === reminder.id ? void act(reminder, "delete") : setConfirmDeleteId(reminder.id)
                              }
                            >
                              {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
                              {confirmDeleteId === reminder.id ? "Sure? Delete" : "Delete"}
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              <section className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">New reminders</h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={SECTION_BUTTON_CLASS}
                    disabled={submitting}
                    onClick={() => setRows((current) => [...current, newRow()])}
                  >
                    <Plus />
                    Add row
                  </Button>
                </div>
                {rows.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                    Use Add row for each thing to be reminded of.
                  </div>
                ) : (
                  <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border [contain:inline-size] border-slate-200/70 dark:border-white/10">
                    <AppGridTable gridId={GRID_ID} columns={columns} className="text-left text-xs">
                      <thead className={HEAD_CLASS}>
                        <tr>
                          <AppGridTh column="sl" className="px-1.5 py-1.5 text-center">SL</AppGridTh>
                          {hasEvents ? <AppGridTh column="task" className="px-1.5 py-1.5">Task</AppGridTh> : null}
                          <AppGridTh column="title" className="px-1.5 py-1.5">Remind me of</AppGridTh>
                          <AppGridTh column="date" className="px-1.5 py-1.5">Day</AppGridTh>
                          <AppGridTh column="time" className="px-1.5 py-1.5">Time</AppGridTh>
                          <AppGridTh column="actions" className="sticky right-0 z-10 border-l border-slate-200/70 bg-slate-50 px-0.5 py-1.5 dark:border-white/10 dark:bg-slate-900">
                            <span className="sr-only">Actions</span>
                          </AppGridTh>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                        {rows.map((row, index) => {
                          let column = 0
                          const cell = () => appGridCell(GRID_ID, index, column++)
                          return (
                            <tr key={row.key} className="bg-white dark:bg-transparent">
                              <td className={cn(TD_CLASS, "pt-2 text-center text-slate-500")}>{index + 1}</td>
                              {hasEvents ? (
                                <td className={TD_CLASS}>
                                  <AppCombobox<EventOption>
                                    items={eventOptions}
                                    value={eventOptions.find((option) => option.value === row.event?.id) ?? null}
                                    onValueChange={(option) => pickEvent(row, option?.event ?? null)}
                                    placeholder="Pick the task"
                                    emptyMessage="No task"
                                    disabled={submitting}
                                    inputClassName={CELL_INPUT_CLASS}
                                    contentClassName="min-w-60"
                                    itemClassName="py-1.5"
                                    renderItem={(option) => (
                                      <span className="flex min-w-0 flex-col">
                                        <span className="truncate">{option.label}</span>
                                        {option.event.date ? (
                                          <span className="text-[11px] font-normal text-slate-500">{option.event.date.slice(0, 10)}</span>
                                        ) : null}
                                      </span>
                                    )}
                                    inputProps={cell()}
                                  />
                                </td>
                              ) : null}
                              <td className={TD_CLASS}>
                                <Input
                                  value={row.title}
                                  maxLength={200}
                                  list={suggestions.length ? suggestionsId : undefined}
                                  onChange={(event) => changeTitle(row, event.target.value)}
                                  placeholder={hasEvents ? "e.g. Follow up the lab dip" : "e.g. Fabric dyeing approval received"}
                                  disabled={submitting}
                                  className={CELL_INPUT_CLASS}
                                  {...cell()}
                                />
                              </td>
                              <td className={TD_CLASS}>
                                <AppDatePicker
                                  value={row.date}
                                  onValueChange={(date) => updateRow(row.key, { date })}
                                  min={today}
                                  required
                                  disabled={submitting}
                                  className={CELL_INPUT_CLASS}
                                  {...cell()}
                                />
                              </td>
                              <td className={TD_CLASS}>
                                <Input
                                  type="time"
                                  value={row.time}
                                  onChange={(event) => updateRow(row.key, { time: event.target.value })}
                                  disabled={submitting}
                                  className={CELL_INPUT_CLASS}
                                  {...cell()}
                                />
                              </td>
                              <td className="sticky right-0 z-10 w-8 border-l border-slate-200/70 bg-white px-0.5 py-1 align-top dark:border-white/10 dark:bg-slate-950">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-7 rounded-full text-slate-500 hover:text-red-700"
                                  disabled={submitting}
                                  onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                                >
                                  <X className="size-3.5" />
                                  <span className="sr-only">Remove row {index + 1}</span>
                                </Button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </AppGridTable>
                  </div>
                )}
                {suggestions.length ? (
                  <datalist id={suggestionsId}>
                    {suggestions.map((suggestion) => (
                      <option key={suggestion.label} value={suggestion.label} label={suggestion.date ? suggestion.date.slice(0, 10) : undefined} />
                    ))}
                  </datalist>
                ) : null}
              </section>

              <ChannelChoice
                notifyInApp={channels.notifyInApp}
                notifyEmail={channels.notifyEmail}
                onChange={(next) => setChannels((current) => ({ ...current, ...next }))}
                disabled={submitting}
              />

              <div className="min-w-0 space-y-0.5">
                <FieldLabel htmlFor="recordReminderNote">Note</FieldLabel>
                <Textarea
                  id="recordReminderNote"
                  rows={2}
                  maxLength={1000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Added to every new reminder: who to call, what to check ..."
                  disabled={submitting}
                />
              </div>
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter>
              <Button type="button" variant="outline" className={CANCEL_CLASS} onClick={onClose} disabled={submitting}>
                Close
              </Button>
              <Button type="submit" className={SAVE_CLASS} disabled={submitting || rows.length === 0}>
                {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                {rows.length > 1 ? `Save ${rows.length} reminders` : "Save reminder"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** The Reminders column of a list: the caller's pending reminders on the row (a bell + count), a click opens them. */
export function ReminderCountCell({
  count,
  label,
  onOpen,
}: {
  count?: { pendingCount: number; sentCount: number; totalCount: number; nextRemindAt?: string | null } | null
  label: string
  onOpen: () => void
}) {
  const pending = count?.pendingCount ?? 0
  const sent = count?.sentCount ?? 0
  const title =
    pending > 0
      ? `${pending} pending${sent ? `, ${sent} sent` : ""} · next ${formatWhen(count?.nextRemindAt)}`
      : sent > 0
        ? `${sent} sent, none pending: set a reminder on ${label}`
        : `No reminder: set one on ${label}`
  return (
    <button
      type="button"
      onClick={onOpen}
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold tabular-nums transition-colors",
        pending > 0
          ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200"
          : "border-transparent text-slate-400 hover:border-slate-200 hover:text-slate-700 dark:hover:border-white/10 dark:hover:text-slate-200",
      )}
    >
      <Bell className="size-3" aria-hidden />
      {pending > 0 ? pending : sent > 0 ? <span className="font-normal">{sent} sent</span> : <span className="font-normal">Set</span>}
    </button>
  )
}
