// Helpers of the Reminders page, its dialogs and the home card: dates (the device's time zone on screen, UTC with its
// offset on the wire), labels and the payloads O2S takes.

import { formatAuditDateTime } from "@/components/app-audit-columns"

import type {
  FollowFormValues,
  RecordWatchRecord,
  ReminderFormValues,
  ReminderRecord,
  ReminderRepeat,
  ReminderStatus,
} from "./reminders.types"

const pad = (value: number) => String(value).padStart(2, "0")

/** A Date as the device's yyyy-MM-dd / HH:mm. */
export function localDate(value: Date) {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}
export function localTime(value: Date) {
  return `${pad(value.getHours())}:${pad(value.getMinutes())}`
}

/** The device's day + time as an instant (null when either is missing or not a date). */
export function toInstant(date: string, time: string) {
  if (!date || !time) return null
  const parsed = new Date(`${date}T${time}:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** A sensible first time for a new reminder: tomorrow at 09:00. */
export function defaultReminderTime() {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  return { date: localDate(tomorrow), time: "09:00" }
}

export function emptyReminderForm(entityType = "", entity: ReminderFormValues["entity"] = null): ReminderFormValues {
  const { date, time } = defaultReminderTime()
  return {
    title: "",
    note: "",
    entityType,
    entity,
    date,
    time,
    repeatType: "NONE",
    repeatUntil: "",
    notifyInApp: true,
    notifyEmail: true,
    link: "",
    pageName: "",
    otherPageId: "",
  }
}

export function emptyFollowForm(entityType = "", entity: FollowFormValues["entity"] = null): FollowFormValues {
  return { entityType, entity, notifyInApp: true, notifyEmail: true, link: "" }
}

/** A saved reminder as the dialog's values. */
export function reminderToForm(reminder: ReminderRecord): ReminderFormValues {
  const at = new Date(reminder.remindAt)
  const until = reminder.repeatUntil ? new Date(reminder.repeatUntil) : null
  return {
    title: reminder.title ?? "",
    note: reminder.note ?? "",
    entityType: reminder.entityType ?? "",
    entity: reminder.entityId ? { id: reminder.entityId, label: reminder.entityLabel ?? reminder.entityId } : null,
    date: Number.isNaN(at.getTime()) ? "" : localDate(at),
    time: Number.isNaN(at.getTime()) ? "" : localTime(at),
    repeatType: reminder.repeatType ?? "NONE",
    repeatUntil: until && !Number.isNaN(until.getTime()) ? localDate(until) : "",
    notifyInApp: reminder.notifyInApp,
    notifyEmail: reminder.notifyEmail,
    link: reminder.link ?? "",
    pageName: reminder.pageName ?? "",
    otherPageId: reminder.otherPageId ?? "",
  }
}

export function followToForm(follow: RecordWatchRecord): FollowFormValues {
  return {
    entityType: follow.entityType,
    entity: { id: follow.entityId, label: follow.entityLabel ?? follow.entityId },
    notifyInApp: follow.notifyInApp,
    notifyEmail: follow.notifyEmail,
    link: follow.link ?? "",
  }
}

/** What is wrong with the reminder dialog's values ("" = nothing). */
export function reminderFormProblem(values: ReminderFormValues) {
  if (!values.title.trim() && !values.entity) return "Give the reminder a title, or pick the record it is about."
  if (values.entityType && !values.entity) return "Pick the record, or clear the record type."
  const at = toInstant(values.date, values.time)
  if (!at) return "Choose the day and the time."
  if (at.getTime() <= Date.now()) return "The time has passed: choose a time in the future."
  if (values.repeatType !== "NONE" && values.repeatUntil && values.repeatUntil < values.date)
    return "Repeat until cannot be before the first reminder."
  if (!values.notifyInApp && !values.notifyEmail) return "Choose how to be reminded: a notification, an email or both."
  return ""
}

export function followFormProblem(values: FollowFormValues) {
  if (!values.entityType || !values.entity) return "Pick the record to follow."
  if (!values.notifyInApp && !values.notifyEmail) return "Choose how to be told: a notification, an email or both."
  return ""
}

/** The reminder body O2S takes (remindAt with the device's offset; repeat until the end of that day). */
export function buildReminderPayload(values: ReminderFormValues) {
  const at = toInstant(values.date, values.time)
  const until = values.repeatType !== "NONE" && values.repeatUntil ? toInstant(values.repeatUntil, "23:59") : null
  return {
    title: values.title.trim() || null,
    note: values.note.trim() || null,
    entityType: values.entity ? values.entityType : null,
    entityId: values.entity?.id ?? null,
    // the page's row stays with a reminder set on it (a TNA task), unless its record was changed or cleared
    pageName: values.pageName.trim() || null,
    otherPageId: values.otherPageId.trim() || null,
    link: values.link.trim() || null,
    remindAt: at ? at.toISOString() : null,
    repeatType: values.repeatType,
    repeatUntil: until ? until.toISOString() : null,
    notifyInApp: values.notifyInApp,
    notifyEmail: values.notifyEmail,
  }
}

export function buildFollowPayload(values: FollowFormValues) {
  return {
    entityType: values.entityType,
    entityId: values.entity?.id ?? null,
    link: values.link.trim() || null,
    notifyInApp: values.notifyInApp,
    notifyEmail: values.notifyEmail,
  }
}

export const formatWhen = (value?: string | null) => formatAuditDateTime(value)

const DAY_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" })

/** The day of a time ("Dec 17, 2026"), in the device's time zone. */
export function formatDay(value?: string | null) {
  if (!value) return "-"
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : DAY_FORMAT.format(parsed)
}

/** "in 3 h", "in 2 days", "5 min ago": how far a time is from now. */
export function relativeTime(value?: string | null) {
  if (!value) return ""
  const at = new Date(value).getTime()
  if (Number.isNaN(at)) return ""
  const minutes = Math.round((at - Date.now()) / 60000)
  const span = Math.abs(minutes)
  const text =
    span < 1 ? "now" : span < 60 ? `${span} min` : span < 48 * 60 ? `${Math.round(span / 60)} h` : `${Math.round(span / 1440)} days`
  if (text === "now") return "now"
  return minutes > 0 ? `in ${text}` : `${text} ago`
}

const REPEAT_TEXT: Record<ReminderRepeat, string> = {
  NONE: "Once",
  DAILY: "Every day",
  WEEKLY: "Every week",
  MONTHLY: "Every month",
}
export const repeatText = (value?: ReminderRepeat | null) => REPEAT_TEXT[value ?? "NONE"] ?? "Once"

const STATUS_TEXT: Record<ReminderStatus, string> = {
  PENDING: "Pending",
  SENT: "Sent",
  CANCELLED: "Cancelled",
  FAILED: "Failed",
}
export const statusText = (value: ReminderStatus) => STATUS_TEXT[value] ?? value

export function statusClassName(value: ReminderStatus) {
  switch (value) {
    case "PENDING":
      return "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-400/30 dark:bg-blue-400/10 dark:text-blue-200"
    case "SENT":
      return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200"
    case "FAILED":
      return "border-red-200 bg-red-50 text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200"
    default:
      return "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
  }
}

/** "TNA · TNA Task": the record type, and the page it was set from when that is another one (a TNA's task row). */
export function reminderRecordKind(reminder: Pick<ReminderRecord, "entityType" | "entityTypeTitle" | "pageName">) {
  const type = reminder.entityTypeTitle ?? reminder.entityType ?? ""
  const page = reminder.pageName?.trim() ?? ""
  if (!page || page.toLowerCase() === type.toLowerCase()) return type
  return type ? `${type} · ${page}` : page
}

/** "Notification + email", "Email", ... */
export function channelText(record: { notifyInApp: boolean; notifyEmail: boolean }) {
  if (record.notifyInApp && record.notifyEmail) return "Notification + email"
  if (record.notifyEmail) return "Email"
  if (record.notifyInApp) return "Notification"
  return "None"
}

/** The record type of a page: the type whose list page the path is on (the longest link wins). */
export function recordTypeOfPath<T extends { link: string }>(types: T[], pathname: string) {
  return (
    types
      .filter((type) => type.link && (pathname === type.link || pathname.startsWith(`${type.link}/`)))
      .sort((a, b) => b.link.length - a.link.length)[0] ?? null
  )
}

/** A reminder or follow's page in the app: its own link, else its record type's list. */
export function recordLink(record: { link?: string | null }, typeLink?: string | null) {
  const link = record.link?.trim() || typeLink?.trim() || ""
  return link.startsWith("/") && !link.startsWith("//") ? link : ""
}
