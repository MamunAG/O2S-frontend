"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Bell, Loader2 } from "lucide-react"
import { toast } from "sonner"

import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerFirebaseToken,
  reportPushError,
} from "@/features/notifications/notification.service"
import type { NotificationRecord } from "@/features/notifications/notification.types"
import {
  isFirebaseMessagingConfigured,
  listenForForegroundMessages,
  missingFirebaseConfigKeys,
  requestFirebaseMessagingToken,
} from "@/lib/firebase-client"
import { cn } from "@/lib/utils"

const NOTIFICATION_PAGE_SIZE = 10
// Set once the app has asked for the notification permission in this session (signing in again asks again).
const PUSH_PROMPTED_KEY = "o2s_push_permission_prompted"

function formatNotificationTime(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ""
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date)
}

/** A reminder's or a follow's notice carries the token of its unsubscribe link. */
function unsubscribeTokenOf(notification: NotificationRecord) {
  const token = notification.metadata?.unsubscribeToken
  return typeof token === "string" ? token.trim() : ""
}

function resolveNavigationPath(link?: string | null) {
  if (!link) {
    return "/"
  }

  try {
    const url = new URL(link, window.location.origin)
    if (url.origin !== window.location.origin) return "/"
    return `${url.pathname}${url.search}${url.hash}` || "/"
  } catch {
    return link.startsWith("/") && !link.startsWith("//") ? link : "/"
  }
}

export function NotificationBell() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(1)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [workingId, setWorkingId] = useState("")
  const [markingAll, setMarkingAll] = useState(false)
  const [pushState, setPushState] = useState<"unsupported" | NotificationPermission>(() => typeof window === "undefined" || !("Notification" in window) ? "unsupported" : Notification.permission)
  const [enablingPush, setEnablingPush] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  const hasUnread = unreadCount > 0
  const unreadLabel = useMemo(() => (unreadCount > 9 ? "9+" : String(unreadCount)), [unreadCount])

  const loadNotifications = useCallback(async ({ silent = false, nextPage = 1, append = false } = {}) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")

    if (!apiUrl || !accessToken) {
      return
    }

    if (append) {
      setLoadingMore(true)
    } else if (!silent) {
      setLoading(true)
    }

    try {
      const result = await fetchNotifications({
        apiUrl,
        accessToken,
        page: nextPage,
        limit: NOTIFICATION_PAGE_SIZE,
      })

      setNotifications((currentNotifications) =>
        append ? [...currentNotifications, ...result.items] : result.items,
      )
      setUnreadCount(result.unreadCount)
      setPage(result.meta.page)
      setHasNextPage(result.meta.hasNextPage)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load notifications right now."
      toast.error(message)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadNotifications({ silent: true }), 0)

    const interval = window.setInterval(() => {
      void loadNotifications({ silent: true })
    }, 60_000)

    return () => { window.clearTimeout(initialLoad); window.clearInterval(interval) }
  }, [loadNotifications])

  async function enablePushNotifications() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")
    if (!apiUrl || !accessToken || !isFirebaseMessagingConfigured()) return
    setEnablingPush(true)
    try {
      const token = await requestFirebaseMessagingToken().catch((error: unknown) => {
        void reportPushError({ apiUrl, accessToken, stage: "token", error })
        throw error
      })
      setPushState(Notification.permission)
      if (token) {
        await registerFirebaseToken({ apiUrl, accessToken, token }).catch((error: unknown) => {
          void reportPushError({ apiUrl, accessToken, stage: "register", error })
          throw error
        })
        toast.success("Push notifications enabled.")
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to enable push notifications.")
    } finally {
      setEnablingPush(false)
    }
  }

  // After signing in: ask for the notification permission once per session while it is undecided. Chrome / Edge show the
  // browser's prompt straight away; Firefox / Safari only allow it after a click, so a toast with an Enable button follows.
  const enablePushRef = useRef(enablePushNotifications)
  useEffect(() => {
    enablePushRef.current = enablePushNotifications
  })
  useEffect(() => {
    if (pushState !== "default" || !isFirebaseMessagingConfigured()) return
    if (!window.localStorage.getItem("access_token") || window.sessionStorage.getItem(PUSH_PROMPTED_KEY)) return
    window.sessionStorage.setItem(PUSH_PROMPTED_KEY, "1")
    const pending = window.setTimeout(async () => {
      try {
        const permission = await Notification.requestPermission()
        // granted: the effect below gets the device token and registers it.
        setPushState(permission)
        if (permission !== "default") return
      } catch {
        // a browser that refuses to ask without a click: the toast's button asks
      }
      toast("Turn on notifications", {
        description: "Get reminders, approvals and leave decisions on this device even when the app is closed.",
        duration: 20000,
        action: { label: "Enable", onClick: () => void enablePushRef.current() },
      })
    }, 1200)
    return () => window.clearTimeout(pending)
  }, [pushState])

  // A build without the Firebase web settings can never push: say so on Discord (once per session).
  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")
    const missing = missingFirebaseConfigKeys()
    if (!apiUrl || !accessToken || missing.length === 0) return
    void reportPushError({
      apiUrl,
      accessToken,
      stage: "config",
      error: `The web app has no Firebase setting for ${missing.join(", ")}, so it cannot register for push.`,
    })
  }, [])

  useEffect(() => {
    if (pushState !== "granted" || !isFirebaseMessagingConfigured()) return
    const pending = window.setTimeout(async () => {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL; const accessToken = window.localStorage.getItem("access_token")
      if (!apiUrl || !accessToken) return
      // Retried on the next authenticated mount; a failure is reported to the Discord live-error channel.
      let token: string | null = null
      try {
        token = await requestFirebaseMessagingToken()
      } catch (error) {
        void reportPushError({ apiUrl, accessToken, stage: "token", error })
        return
      }
      if (!token) return
      try {
        await registerFirebaseToken({ apiUrl, accessToken, token })
      } catch (error) {
        void reportPushError({ apiUrl, accessToken, stage: "register", error })
      }
    }, 0)
    return () => window.clearTimeout(pending)
  }, [pushState])

  useEffect(() => {
    let unsubscribe: (() => void) | undefined

    void listenForForegroundMessages((payload) => {
      const title = payload.notification?.title || payload.data?.title || "New notification"
      const body = payload.notification?.body || payload.data?.body || ""
      const link = payload.fcmOptions?.link || payload.data?.link

      toast.info(title, {
        description: body,
        action: link
          ? {
              label: "Open",
              onClick: () => router.push(resolveNavigationPath(link)),
            }
          : undefined,
      })
      void loadNotifications({ silent: true })
      if (payload.data?.type?.startsWith("LEAVE_")) window.dispatchEvent(new CustomEvent("leave-notification", { detail: payload.data }))
    }).then((cleanup) => {
      unsubscribe = cleanup
    })

    return () => {
      unsubscribe?.()
    }
  }, [loadNotifications, router])

  async function handleNotificationClick(notification: NotificationRecord) {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")

    if (!apiUrl || !accessToken) {
      return
    }

    setWorkingId(notification.id)

    try {
      if (!notification.isRead) {
        await markNotificationRead({
          apiUrl,
          accessToken,
          notificationId: notification.id,
        })
      }

      setNotifications((currentNotifications) =>
        currentNotifications.map((item) =>
          item.id === notification.id
            ? {
                ...item,
                isRead: true,
                readAt: new Date().toISOString(),
              }
            : item,
        ),
      )
      setUnreadCount((currentCount) =>
        notification.isRead ? currentCount : Math.max(currentCount - 1, 0),
      )
      setOpen(false)
      router.push(resolveNavigationPath(notification.link))
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to open this notification right now."
      toast.error(message)
    } finally {
      setWorkingId("")
    }
  }

  async function handleMarkAllRead() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")

    if (!apiUrl || !accessToken) {
      return
    }

    setMarkingAll(true)

    try {
      const result = await markAllNotificationsRead({
        apiUrl,
        accessToken,
      })
      setNotifications(result.items)
      setUnreadCount(result.unreadCount)
      setPage(result.meta.page)
      setHasNextPage(result.meta.hasNextPage)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to mark notifications as read right now."
      toast.error(message)
    } finally {
      setMarkingAll(false)
    }
  }

  function handleLoadMore() {
    if (!hasNextPage || loadingMore) {
      return
    }

    void loadNotifications({
      silent: true,
      nextPage: page + 1,
      append: true,
    })
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Notifications"
        title="Notifications"
        className={cn(
          "relative inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/20",
          open ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900" : "",
        )}
        onClick={() => {
          setOpen((currentOpen) => !currentOpen)
          void loadNotifications({ silent: true })
        }}
      >
        <Bell className="h-4 w-4" />
        {hasUnread ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[0.625rem] font-bold leading-none text-white shadow-sm">
            {unreadLabel}
          </span>
        ) : null}
        <span className="sr-only">Notifications</span>
      </button>

      {open ? (
        <div className="fixed inset-x-3 top-[3.75rem] z-50 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[22rem] rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/15 dark:border-white/10 dark:bg-slate-950 dark:shadow-black/40">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
            <div>
              <p className="text-sm font-bold text-slate-950 dark:text-white">Notifications</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Most recent first
              </p>
            </div>
            <button
              type="button"
              className="rounded-full px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              disabled={!hasUnread || markingAll}
              onClick={() => void handleMarkAllRead()}
            >
              {markingAll ? "Saving" : "Mark all read"}
            </button>
          </div>

          <div className="max-h-[min(28rem,calc(100dvh-11rem))] overflow-y-auto p-2">
            {pushState !== "unsupported" && pushState !== "granted" && isFirebaseMessagingConfigured() ? <div className="mb-2 rounded-2xl border bg-slate-50 p-3 dark:bg-white/5"><p className="text-xs font-semibold">Browser notifications</p><p className="mt-1 text-xs text-slate-500">Enable push alerts for leave decisions and approvals.</p><button type="button" className="mt-2 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900" disabled={enablingPush || pushState === "denied"} onClick={() => void enablePushNotifications()}>{pushState === "denied" ? "Blocked in browser settings" : enablingPush ? "Enabling…" : "Enable notifications"}</button></div> : null}
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-slate-500 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading notifications
              </div>
            ) : notifications.length > 0 ? (
              <>
                {notifications.map((notification) => (
                  <div key={notification.id} className="relative">
                    <button
                      type="button"
                      className={cn(
                        "w-full cursor-pointer rounded-2xl px-3 py-3 text-left transition hover:bg-slate-100 disabled:cursor-wait dark:hover:bg-white/10",
                        notification.isRead ? "opacity-75" : "bg-slate-50 dark:bg-white/5",
                      )}
                      disabled={workingId === notification.id}
                      onClick={() => void handleNotificationClick(notification)}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            "mt-1 h-2 w-2 shrink-0 rounded-full",
                            notification.isRead ? "bg-slate-300 dark:bg-slate-700" : "bg-red-500",
                          )}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-slate-950 dark:text-white">
                            {notification.title}
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-300">
                            {notification.body}
                          </span>
                          <span className="mt-2 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-slate-400">
                            {formatNotificationTime(notification.created_at)}
                          </span>
                        </span>
                      </div>
                    </button>
                    {unsubscribeTokenOf(notification) ? (
                      // A reminder's or a follow's notice: its unsubscribe page (outside the item's button).
                      <Link
                        href={`/unsubscribe?token=${encodeURIComponent(unsubscribeTokenOf(notification))}`}
                        onClick={() => setOpen(false)}
                        className="absolute bottom-3 right-3 text-[0.68rem] font-semibold text-slate-500 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-white"
                      >
                        Unsubscribe
                      </Link>
                    ) : null}
                  </div>
                ))}
                {hasNextPage ? (
                  <button
                    type="button"
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                    disabled={loadingMore}
                    onClick={handleLoadMore}
                  >
                    {loadingMore ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    {loadingMore ? "Loading more" : "Load more"}
                  </button>
                ) : null}
              </>
            ) : (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No notifications yet
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Access requests, approvals, reminders and changes to records you follow will appear here.
                </p>
              </div>
            )}
          </div>
          <div className="border-t p-2 dark:border-white/10"><Link href="/notifications" onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 text-center text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/10">View all notifications</Link></div>
        </div>
      ) : null}
    </div>
  )
}
