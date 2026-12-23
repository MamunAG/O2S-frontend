"use client"

// IAM → Test Push Notification (global admins only): send a push straight to one user's registered devices and see,
// per device, what Firebase did. Nothing is saved; the API (role admin) answers why when nothing could be sent.

import { useCallback, useState, useSyncExternalStore } from "react"
import { BellRing, CheckCircle2, CircleAlert, Loader2, Send, ShieldAlert, Smartphone, UserRound } from "lucide-react"

import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
import { ModulePageHeader } from "@/components/module-page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { isGlobalAdmin, parseStoredAuthUser, type AuthUser } from "@/lib/auth-session"
import { cn } from "@/lib/utils"

import {
  fetchTestPushUsers,
  sendTestPush,
  type TestPushDevice,
  type TestPushDeviceStatus,
  type TestPushResult,
  type TestPushUser,
} from "./test-push.service"
import { ThisBrowserPanel } from "./this-browser-panel"

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

type UserPick = { value: string; label: string; description?: string; user?: TestPushUser }

// The signed-in user, read once on the client (null on the server).
function subscribeNever() {
  return () => undefined
}
let cachedUserRaw: string | null | undefined
let cachedUser: AuthUser | null = null
function readStoredUser() {
  const raw = window.localStorage.getItem("auth_user")
  if (raw !== cachedUserRaw) {
    cachedUserRaw = raw
    cachedUser = parseStoredAuthUser(raw)
  }
  return cachedUser
}

function userLabel(user: TestPushUser) {
  return user.fullName || user.userName || user.email || user.id
}

function devicesText(count: number) {
  return count === 0 ? "no device" : count === 1 ? "1 device" : `${count} devices`
}

function toPick(user: TestPushUser): UserPick {
  const login = [user.userName, user.email].filter(Boolean).join(" · ")
  return {
    value: user.id,
    label: userLabel(user),
    description: `${login}${login ? " · " : ""}${devicesText(user.deviceCount)}${user.isActive ? "" : " · inactive"}${user.notificationsEnabled === false ? " · notifications off" : ""}`,
    user,
  }
}

function formatTime(value?: string | null) {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date)
}

/** "Chrome on Windows" from a user agent; the raw text when nothing is recognised. */
function browserName(userAgent?: string | null) {
  if (!userAgent) return "Unknown browser"
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Firefox\//.test(userAgent)
          ? "Firefox"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : null
  const system = /Windows/.test(userAgent)
    ? "Windows"
    : /Android/.test(userAgent)
      ? "Android"
      : /iPhone|iPad/.test(userAgent)
        ? "iOS"
        : /Mac OS X/.test(userAgent)
          ? "macOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : null
  return browser ? `${browser}${system ? ` on ${system}` : ""}` : userAgent.slice(0, 60)
}

const STATUS: Record<TestPushDeviceStatus, { label: string; className: string }> = {
  SENT: { label: "Sent", className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300" },
  REMOVED: { label: "Expired, removed", className: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300" },
  FAILED: { label: "Failed", className: "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-300" },
  NOT_SENT: { label: "Not sent", className: "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300" },
}

function DeviceRow({ device }: { device: TestPushDevice }) {
  const status = STATUS[device.status] ?? STATUS.NOT_SENT
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-white/10">
      <div className="flex flex-wrap items-center gap-2">
        <Smartphone className="size-3.5 text-slate-500" aria-hidden />
        <span className="font-medium text-slate-800 dark:text-slate-100">{browserName(device.userAgent)}</span>
        <span className="text-slate-500 dark:text-slate-400">
          {device.platform} · token …{device.tokenEnd} · last seen {formatTime(device.lastSeenDate)}
        </span>
        <span className={cn("ml-auto rounded-full border px-2 py-0.5 text-[11px] font-medium", status.className)}>{status.label}</span>
      </div>
      {device.error ? (
        <p className="text-slate-600 dark:text-slate-300">
          {device.errorCode ? <span className="font-mono text-[11px]">{device.errorCode}: </span> : null}
          {device.error}
        </p>
      ) : null}
    </li>
  )
}

export function TestPushWorkspace({ apiUrl }: { apiUrl: string }) {
  const me = useSyncExternalStore(subscribeNever, readStoredUser, () => null)
  const admin = isGlobalAdmin(me)

  const [target, setTarget] = useState<UserPick | null>(null)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<TestPushResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const accessToken = () => window.localStorage.getItem("access_token") ?? ""

  const loadUsers = useCallback(
    async ({ query }: AppComboboxLoadParams) => {
      const users = await fetchTestPushUsers(apiUrl, window.localStorage.getItem("access_token") ?? "", query)
      return { items: users.map(toPick), hasNextPage: false }
    },
    [apiUrl],
  )

  async function pickMyself() {
    if (!me?.id) return
    setError(null)
    try {
      const users = await fetchTestPushUsers(apiUrl, accessToken(), me.user_name || me.email || "")
      const mine = users.find((user) => user.id === me.id)
      setTarget(
        mine
          ? toPick(mine)
          : { value: me.id, label: me.display_name || me.name || me.user_name || "Me", description: "You" },
      )
      setResult(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your account could not be loaded.")
    }
  }

  async function send() {
    if (!target) {
      setError("Choose the user to send the test push to.")
      return
    }
    setSending(true)
    setError(null)
    setResult(null)
    try {
      const answer = await sendTestPush(apiUrl, accessToken(), { userId: target.value, title, body })
      setResult(answer)
      // The picker shows the device count as it now is (expired tokens are removed by the send).
      if (target.user) {
        const deviceCount = answer.deviceCount - answer.removedCount
        setTarget(toPick({ ...target.user, deviceCount }))
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The test push could not be sent.")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className="min-w-0 space-y-4 py-3 [contain:inline-size] sm:py-4">
          <ModulePageHeader
            eyebrow="Security"
            title="Test Push Notification"
            description="Send a push notification to one user's devices and see, device by device, whether it went through."
            badges={[{ label: "Admins only", variant: "secondary" }]}
          />

          {!admin ? (
            <Alert>
              <ShieldAlert aria-hidden />
              <AlertTitle>Only an admin can send a test push</AlertTitle>
              <AlertDescription>Ask an admin of the app to check push notifications for you.</AlertDescription>
            </Alert>
          ) : (
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
              <Card className={CARD_CLASS}>
                <CardContent className="space-y-3 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="testPushUser" className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        User <span className="text-destructive">*</span>
                      </label>
                      <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => void pickMyself()} disabled={sending}>
                        <UserRound className="size-3.5" aria-hidden />
                        Myself
                      </Button>
                    </div>
                    <AppCombobox<UserPick>
                      value={target}
                      onValueChange={(next) => {
                        setTarget(next)
                        setResult(null)
                        setError(null)
                      }}
                      loadItems={loadUsers}
                      placeholder="Search by name, login or email..."
                      emptyMessage="No user matches."
                      disabled={sending}
                      inputProps={{ id: "testPushUser" }}
                      renderItem={(item) => (
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{item.label}</span>
                          {item.description ? (
                            <span className="truncate text-[11px] font-normal text-slate-500 dark:text-slate-400">{item.description}</span>
                          ) : null}
                        </span>
                      )}
                    />
                    {target?.user ? (
                      <p className={cn("text-[11px]", target.user.deviceCount === 0 ? "text-amber-700 dark:text-amber-300" : "text-slate-500 dark:text-slate-400")}>
                        {target.user.deviceCount === 0
                          ? "No device registered for push: nothing can be sent until they allow notifications in the app."
                          : `${devicesText(target.user.deviceCount)} registered · last seen ${formatTime(target.user.lastSeenDate)}`}
                      </p>
                    ) : null}
                    {target?.user?.notificationsEnabled === false ? (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">
                        Notifications are off in their profile, so nothing is pushed to them (Account → Preferences turns them on).
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="testPushTitle" className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Title
                    </label>
                    <Input
                      id="testPushTitle"
                      value={title}
                      maxLength={200}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Test push notification"
                      disabled={sending}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="testPushBody" className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Message
                    </label>
                    <Textarea
                      id="testPushBody"
                      value={body}
                      maxLength={1000}
                      rows={3}
                      onChange={(event) => setBody(event.target.value)}
                      placeholder="Left empty: a short message saying who sent it."
                      disabled={sending}
                    />
                  </div>
                  <Button type="button" className="w-full" onClick={() => void send()} disabled={sending || !target}>
                    {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
                    {sending ? "Sending..." : "Send test push"}
                  </Button>
                  <div className="border-t border-slate-200 pt-3 dark:border-white/10">
                    <ThisBrowserPanel apiUrl={apiUrl} onRegistered={() => void pickMyself()} />
                  </div>
                </CardContent>
              </Card>

              <Card className={CARD_CLASS}>
                <CardContent className="space-y-3 p-4">
                  {error ? (
                    <Alert variant="destructive">
                      <CircleAlert aria-hidden />
                      <AlertTitle>Could not send</AlertTitle>
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  ) : null}
                  {result ? (
                    <>
                      <Alert
                        variant={result.ok ? "default" : "destructive"}
                        className={result.ok ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-100" : undefined}
                      >
                        {result.ok ? <CheckCircle2 aria-hidden /> : <CircleAlert aria-hidden />}
                        <AlertTitle>{result.ok ? "Push sent" : "Push not delivered"}</AlertTitle>
                        <AlertDescription>{result.message}</AlertDescription>
                      </Alert>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary">Server push {result.pushConfigured ? "on" : "off"}</Badge>
                        <Badge variant="secondary">Devices {result.deviceCount}</Badge>
                        {result.notificationsEnabled === false ? <Badge variant="secondary">Profile notifications off</Badge> : null}
                        <Badge variant="secondary">Sent {result.sentCount}</Badge>
                        {result.failedCount ? <Badge variant="destructive">Failed {result.failedCount}</Badge> : null}
                        {result.removedCount ? <Badge variant="outline">Removed {result.removedCount}</Badge> : null}
                      </div>
                      {result.devices.length ? (
                        <ul className="space-y-2">
                          {result.devices.map((device) => (
                            <DeviceRow key={`${device.tokenEnd}-${device.lastSeenDate}`} device={device} />
                          ))}
                        </ul>
                      ) : null}
                    </>
                  ) : !error ? (
                    <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                      <BellRing className="size-6" aria-hidden />
                      <p>Choose a user (or yourself) and send. The result shows here, device by device.</p>
                      <p className="max-w-md text-xs">
                        A user gets push only on a browser where they allowed notifications while signed in (the bell → Enable push
                        notifications).
                      </p>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
