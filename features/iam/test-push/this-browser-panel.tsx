"use client"

// Test Push → "This browser": registers the browser the admin is using for push, step by step, and says which step failed
// and why (Firebase web settings, browser support, permission, Firebase's device token, the API's registration). A failure
// is also reported to the Discord live-error channel.

import { useState } from "react"
import { CheckCircle2, CircleAlert, CircleDashed, Loader2, MonitorSmartphone } from "lucide-react"

import { Button } from "@/components/ui/button"
import { registerFirebaseToken, reportPushError } from "@/features/notifications/notification.service"
import { diagnosePushSupport, firebaseConfigProblems, firebaseConfigSummary, requestFirebaseMessagingToken } from "@/lib/firebase-client"
import { cn } from "@/lib/utils"

type StepState = "pending" | "ok" | "failed" | "skipped"

type Step = { key: string; label: string; state: StepState; detail?: string }

const STEPS: Array<Pick<Step, "key" | "label">> = [
  { key: "config", label: "Firebase web settings in this build" },
  { key: "support", label: "Browser supports push" },
  { key: "permission", label: "Notification permission" },
  { key: "token", label: "Device token from Firebase" },
  { key: "register", label: "Token saved for your account" },
]

function errorText(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : ""
  return code && !message.includes(code) ? `${code}: ${message}` : message
}

/** Firebase's own words are cryptic; add what usually causes them. */
function tokenHint(error: unknown) {
  const text = errorText(error).toLowerCase()
  if (text.includes("installations") || text.includes("api key") || text.includes("api-key")) {
    const s = firebaseConfigSummary()
    return ` Firebase refused this app's web settings (400 INVALID_ARGUMENT means the appId does not fit the project or the API key). This build uses project ${s.projectId}, appId ${s.appId}, messagingSenderId ${s.messagingSenderId}, API key …${s.apiKeyEnd}: compare them with Firebase console > Project settings > General > Your apps > the Web app (</>), and check the API key in Google Cloud > Credentials (not deleted; its restrictions allow this site and the Firebase Installations API).`
  }
  if (text.includes("vapid") || text.includes("applicationserverkey") || text.includes("subscribe")) {
    return " The web push key (VAPID, o2s_fb_webpushcertificates_keypair) looks wrong: copy the key pair from Firebase → Project settings → Cloud Messaging → Web Push certificates."
  }
  if (text.includes("service worker") || text.includes("serviceworker")) {
    return " The service worker /firebase-messaging-sw.js could not be registered (the site must be https)."
  }
  return ""
}

export function ThisBrowserPanel({ apiUrl, onRegistered }: { apiUrl: string; onRegistered: () => void }) {
  const [steps, setSteps] = useState<Step[]>(() => STEPS.map((step) => ({ ...step, state: "pending" })))
  const [running, setRunning] = useState(false)
  const [ran, setRan] = useState(false)

  async function run() {
    const accessToken = window.localStorage.getItem("access_token") ?? ""
    const next: Step[] = STEPS.map((step) => ({ ...step, state: "pending" }))
    const set = (key: string, state: StepState, detail?: string) => {
      const step = next.find((item) => item.key === key)
      if (step) Object.assign(step, { state, detail })
      setSteps(next.map((item) => ({ ...item })))
    }
    const fail = (key: string, detail: string, error?: unknown) => {
      set(key, "failed", detail)
      for (const step of next) if (step.state === "pending") step.state = "skipped"
      setSteps(next.map((item) => ({ ...item })))
      if (error !== undefined && accessToken) void reportPushError({ apiUrl, accessToken, stage: key === "register" ? "register" : key === "config" ? "config" : "token", error })
    }

    setRunning(true)
    setRan(true)
    setSteps(next.map((item) => ({ ...item })))
    try {
      const support = await diagnosePushSupport()
      if (support.missing.length) {
        fail("config", `Missing: ${support.missing.join(", ")}. Set the o2s_fb_* (or NEXT_PUBLIC_FIREBASE_*) variables on the hosting and redeploy.`, `The web app has no Firebase setting for ${support.missing.join(", ")}.`)
        return
      }
      const problems = firebaseConfigProblems()
      if (problems.length) {
        fail("config", `${problems.join(" ")} Fix the o2s_fb_* (or NEXT_PUBLIC_FIREBASE_*) variables on the hosting and redeploy.`, `The web app's Firebase settings are wrong: ${problems.join(" ")}`)
        return
      }
      set("config", "ok")
      if (!support.supported) {
        fail("support", support.unsupportedReason ?? "This browser cannot take push notifications.")
        return
      }
      set("support", "ok")
      if (support.permission === "denied") {
        fail("permission", "Blocked for this site. Allow notifications in the browser's site settings (the lock icon by the address), then try again.")
        return
      }

      let token: string | null
      try {
        token = await requestFirebaseMessagingToken()
      } catch (error) {
        set("permission", Notification.permission === "granted" ? "ok" : "failed")
        fail("token", `${errorText(error)}${tokenHint(error)}`, error)
        return
      }
      if (Notification.permission !== "granted") {
        fail("permission", "Notifications were not allowed. Choose Allow when the browser asks, then try again.")
        return
      }
      set("permission", "ok")
      if (!token) {
        fail("token", "Firebase gave no token.", "Firebase gave no device token.")
        return
      }
      set("token", "ok", `…${token.slice(-8)}`)

      try {
        await registerFirebaseToken({ apiUrl, accessToken, token })
      } catch (error) {
        fail("register", errorText(error), error)
        return
      }
      set("register", "ok", "This browser can now get push notifications; send yourself a test push.")
      onRegistered()
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <MonitorSmartphone className="mt-0.5 size-4 text-slate-500" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-semibold">This browser</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Register the browser you are using now for push and see which step fails, if one does.
          </p>
        </div>
      </div>
      {ran ? (
        <ol className="space-y-1.5">
          {steps.map((step) => (
            <li key={step.key} className="flex gap-2 text-xs">
              {step.state === "ok" ? (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
              ) : step.state === "failed" ? (
                <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden />
              ) : running && step.state === "pending" ? (
                <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin text-slate-400" aria-hidden />
              ) : (
                <CircleDashed className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden />
              )}
              <span className="min-w-0">
                <span className={cn("font-medium", step.state === "failed" && "text-red-700 dark:text-red-300", step.state === "skipped" && "text-slate-400")}>
                  {step.label}
                  {step.state === "ok" ? " — OK" : step.state === "failed" ? " — failed" : step.state === "skipped" ? " — not reached" : ""}
                </span>
                {step.detail ? <span className="block break-words text-slate-600 dark:text-slate-300">{step.detail}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      <Button type="button" variant="outline" className="w-full" onClick={() => void run()} disabled={running}>
        {running ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MonitorSmartphone className="size-4" aria-hidden />}
        {running ? "Registering..." : ran ? "Try again" : "Register this browser for push"}
      </Button>
    </div>
  )
}
