// Reminders and follows: the caller's own (O2S /{organizationId}/support/reminder and /support/record-watch). Times on
// the wire are UTC with their offset; the screen shows them in the device's time zone.

export type ReminderStatus = "PENDING" | "SENT" | "CANCELLED" | "FAILED"
export type ReminderRepeat = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY"

export type ReminderRecord = {
  id: string
  title: string
  note?: string | null
  entityType?: string | null
  entityId?: string | null
  entityLabel?: string | null
  entityTypeTitle?: string | null
  /** The screen it was set from (a menu name: "Job", "TNA Task") and its row there. */
  pageName?: string | null
  otherPageId?: string | null
  link?: string | null
  remindAt: string
  repeatType: ReminderRepeat
  repeatUntil?: string | null
  notifyInApp: boolean
  notifyEmail: boolean
  status: ReminderStatus
  sentCount: number
  lastSentAt?: string | null
  cancelledAt?: string | null
  lastError?: string | null
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
}

export type RecordWatchRecord = {
  id: string
  entityType: string
  entityId: string
  entityLabel?: string | null
  entityTypeTitle?: string | null
  link?: string | null
  notifyInApp: boolean
  notifyEmail: boolean
  noticeCount: number
  lastNotifiedAt?: string | null
  lastChange?: string | null
  recordDeletedAt?: string | null
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
}

export type RecordType = { code: string; title: string; module: string; menuName: string; link: string }

export type RecordOption = { id: string; label: string; description?: string | null }

export type ReminderSummary = {
  pendingCount: number
  dueTodayCount: number
  sentCount: number
  followCount: number
  upcoming: ReminderRecord[]
  recentFollows: RecordWatchRecord[]
}

export type RecordSubscriptionStatus = {
  entityType: string
  entityId: string
  entityLabel?: string | null
  watch?: RecordWatchRecord | null
  pendingReminderCount: number
}

export type UnsubscribeInfo = {
  kind: "reminder" | "watch"
  title: string
  entityTypeTitle?: string | null
  entityLabel?: string | null
  organizationName?: string | null
  notifyInApp: boolean
  notifyEmail: boolean
  active: boolean
  status?: ReminderStatus | null
  message?: string | null
}

export type ReminderFilters = { search: string; status: string; entityType: string }
export const EMPTY_REMINDER_FILTERS: ReminderFilters = { search: "", status: "", entityType: "" }

export type FollowFilters = { search: string; entityType: string }
export const EMPTY_FOLLOW_FILTERS: FollowFilters = { search: "", entityType: "" }

/** The reminder dialog's values (date and time in the device's time zone). */
export type ReminderFormValues = {
  title: string
  note: string
  entityType: string
  entity: RecordOption | null
  date: string
  time: string
  repeatType: ReminderRepeat
  repeatUntil: string
  notifyInApp: boolean
  notifyEmail: boolean
  link: string
  /** Kept as they were on edit (the page's row the reminder hangs on), never shown as fields. */
  pageName: string
  otherPageId: string
}

export type FollowFormValues = {
  entityType: string
  entity: RecordOption | null
  notifyInApp: boolean
  notifyEmail: boolean
  link: string
}

export const REMINDER_STATUS_OPTIONS: Array<{ value: ReminderStatus; label: string }> = [
  { value: "PENDING", label: "Pending" },
  { value: "SENT", label: "Sent" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "FAILED", label: "Failed" },
]

export const REPEAT_OPTIONS: Array<{ value: ReminderRepeat; label: string }> = [
  { value: "NONE", label: "Once" },
  { value: "DAILY", label: "Every day" },
  { value: "WEEKLY", label: "Every week" },
  { value: "MONTHLY", label: "Every month" },
]

export const REMINDERS_PAGE = "/reminders"

/** The caller's own reminders on one row of a page (O2S /support/reminder/counts). */
export type ReminderCount = {
  id: string
  pendingCount: number
  sentCount: number
  totalCount: number
  nextRemindAt?: string | null
}
