// O2S calls of the Reminders page, the Remind / Follow dialogs and the home card: /api/v1/{organizationId}/support/reminder
// and /support/record-watch through GMT costing's `request` (lib/o2s passes O2S routes through, a page becomes
// { items, meta }). The unsubscribe page calls the anonymous /api/v1/subscriptions/unsubscribe (no token).

import { request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type {
  FollowFilters,
  RecordOption,
  RecordSubscriptionStatus,
  RecordType,
  RecordWatchRecord,
  ReminderCount,
  ReminderFilters,
  ReminderRecord,
  ReminderSummary,
  UnsubscribeInfo,
} from "./reminders.types"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const REMINDER = "/support/reminder"
const WATCH = "/support/record-watch"

export const fetchReminders = (ctx: ApiContext, filters: ReminderFilters, page: number, limit: number) =>
  request<Page<ReminderRecord>>(ctx, `${REMINDER}/paginated-list`, {
    query: { pageNumber: page, pageSize: limit, search: filters.search.trim(), status: filters.status, entityType: filters.entityType },
    fallback: "Unable to load your reminders.",
  })

/** Reminders on rows of a page: the caller's own, by record type (`entityType`) or by page (`pageName`), per id. */
export const fetchReminderCounts = (ctx: ApiContext, by: { entityType?: string; pageName?: string }, ids: string[]) =>
  request<ReminderCount[]>(ctx, `${REMINDER}/counts`, {
    query: { entityType: by.entityType ?? "", pageName: by.pageName ?? "", ids: ids.join(",") },
    fallback: "Unable to load your reminders.",
  })

/** The caller's reminders on one row of a page (pageName + otherPageId) or one record, newest time first. */
export const fetchRowReminders = (ctx: ApiContext, by: { entityType?: string; entityId?: string; pageName?: string; otherPageId?: string }) =>
  request<Page<ReminderRecord>>(ctx, `${REMINDER}/paginated-list`, {
    query: {
      pageNumber: 1,
      pageSize: 100,
      entityType: by.entityType ?? "",
      entityId: by.entityId ?? "",
      pageName: by.pageName ?? "",
      otherPageId: by.otherPageId ?? "",
    },
    fallback: "Unable to load your reminders.",
  })

export const fetchReminderSummary = (ctx: ApiContext) =>
  request<ReminderSummary>(ctx, `${REMINDER}/summary`, { fallback: "Unable to load your reminders." })

export const fetchRecordTypes = (ctx: ApiContext) =>
  request<RecordType[]>(ctx, `${REMINDER}/record-types`, { fallback: "Unable to load the record types." })

export async function fetchRecordOptions(ctx: ApiContext, entityType: string, search: string, page: number, limit: number) {
  const result = await request<Page<RecordOption>>(ctx, `${REMINDER}/record-options`, {
    query: { entityType, search: search.trim(), pageNumber: page, pageSize: limit },
    fallback: "Unable to load the records.",
  })
  return { items: result.items, hasNextPage: Boolean(result.meta?.hasNextPage) }
}

export const createReminder = (ctx: ApiContext, body: unknown) =>
  request<ReminderRecord>(ctx, REMINDER, { method: "POST", body, fallback: "Unable to save the reminder." })

export const updateReminder = (ctx: ApiContext, id: string, body: unknown) =>
  request<ReminderRecord>(ctx, `${REMINDER}/${id}`, { method: "PUT", body, fallback: "Unable to save the reminder." })

export const cancelReminder = (ctx: ApiContext, id: string) =>
  request<ReminderRecord>(ctx, `${REMINDER}/${id}/cancel`, { method: "PUT", fallback: "Unable to cancel the reminder." })

export const deleteReminder = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, `${REMINDER}/${id}`, { method: "DELETE", fallback: "Unable to delete the reminder." })

export const fetchFollows = (ctx: ApiContext, filters: FollowFilters, page: number, limit: number) =>
  request<Page<RecordWatchRecord>>(ctx, `${WATCH}/paginated-list`, {
    query: { pageNumber: page, pageSize: limit, search: filters.search.trim(), entityType: filters.entityType },
    fallback: "Unable to load the records you follow.",
  })

export const fetchRecordStatus = (ctx: ApiContext, entityType: string, entityId: string) =>
  request<RecordSubscriptionStatus>(ctx, `${WATCH}/status`, { query: { entityType, entityId }, fallback: "Unable to load the record." })

export const followRecord = (ctx: ApiContext, body: unknown) =>
  request<RecordWatchRecord>(ctx, WATCH, { method: "POST", body, fallback: "Unable to follow the record." })

export const updateFollow = (ctx: ApiContext, id: string, body: unknown) =>
  request<RecordWatchRecord>(ctx, `${WATCH}/${id}`, { method: "PUT", body, fallback: "Unable to save the follow." })

export const unfollowRecord = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, `${WATCH}/${id}`, { method: "DELETE", fallback: "Unable to unfollow the record." })

type Envelope<T> = { success?: boolean; message?: string; data?: T }

/** The anonymous unsubscribe link: what the token names (GET) or stop it (POST, scope "email" | "all"). */
export async function callUnsubscribe(apiUrl: string, token: string, scope?: "email" | "all") {
  const url = new URL("/api/v1/subscriptions/unsubscribe", apiUrl)
  if (!scope) url.searchParams.set("token", token)
  const response = await fetch(url, {
    method: scope ? "POST" : "GET",
    headers: { Accept: "application/json", ...(scope ? { "Content-Type": "application/json" } : {}) },
    body: scope ? JSON.stringify({ token, scope }) : undefined,
    cache: "no-store",
  })
  const payload = (await response.json().catch(() => null)) as Envelope<UnsubscribeInfo> | null
  if (!response.ok || payload?.success === false || !payload?.data) {
    throw new Error(payload?.message && payload.message !== "OK" ? payload.message : "This unsubscribe link could not be read.")
  }
  return payload.data
}
