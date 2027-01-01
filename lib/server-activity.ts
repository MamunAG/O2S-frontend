// What the API is doing right now, for the "Preparing your workspace" indicator (components/server-wait-indicator.tsx).
//
// lib/o2s/adapter.ts reports every request it sends to the backend (start → answer). The indicator subscribes to this
// store. The hosting (IIS on MonsterASP) stops the app after a quiet spell, so the first request
// after a while can wait 10–60 s for the app to start: a request that starts long after the server last answered is
// marked `coldLikely`, and the indicator explains the wait instead of showing an empty screen.

/** How long without an answer before the next request probably wakes the server (IIS idles an app pool after 20 min). */
const COLD_AFTER_MS = 15 * 60_000
const LAST_ANSWER_KEY = "o2s_last_server_answer_at"

export type PendingRequest = {
  id: number
  path: string
  /** What the user is waiting for, in their words ("Loading your companies"). */
  label: string
  /** True for the requests that build the workspace (session, organizations, companies, menus). */
  isStartup: boolean
  startedAt: number
  /** The server had not answered for a long time (or never in this browser) when this request started. */
  coldLikely: boolean
}

export type ServerActivity = { pending: PendingRequest[] }

/** `isStartup`: a step of building the workspace (the card names it); the others only get a label. */
const STEPS: { match: RegExp; label: string; isStartup: boolean }[] = [
  { match: /\/account\/refresh/, label: "Restoring your session", isStartup: true },
  { match: /\/account\/login/, label: "Signing you in", isStartup: true },
  { match: /\/account\/organizations(\?|$)/, label: "Loading your organizations", isStartup: true },
  { match: /\/account\/switch-organization/, label: "Opening your organization", isStartup: true },
  { match: /\/user-company-permission\/mine/, label: "Loading your companies", isStartup: true },
  { match: /\/user-menu-permission\/current/, label: "Loading your modules and menus", isStartup: true },
  { match: /\/support\/assistant\/ask/, label: "Writing the answer", isStartup: false },
  { match: /\/notifications/, label: "Loading notifications", isStartup: false },
]

let nextId = 1
let snapshot: ServerActivity = { pending: [] }
const listeners = new Set<() => void>()

function emit(next: ServerActivity) {
  snapshot = next
  listeners.forEach((listener) => listener())
}

function readLastAnswerAt(): number {
  try {
    return Number(window.localStorage.getItem(LAST_ANSWER_KEY)) || 0
  } catch {
    return 0
  }
}

function writeLastAnswerAt(at: number) {
  try {
    window.localStorage.setItem(LAST_ANSWER_KEY, String(at))
  } catch {
    // private mode / storage blocked: every first request just counts as cold
  }
}

/** Marks a request to the backend as started; call the returned function once it has an answer (or failed). */
export function trackServerRequest(path: string): (answered: boolean) => void {
  if (typeof window === "undefined") return () => {}
  const step = STEPS.find((item) => item.match.test(path))
  const now = Date.now()
  const request: PendingRequest = {
    id: nextId++,
    path,
    label: step?.label ?? "Loading data",
    isStartup: step?.isStartup ?? false,
    startedAt: now,
    coldLikely: now - readLastAnswerAt() > COLD_AFTER_MS,
  }
  emit({ pending: [...snapshot.pending, request] })

  let done = false
  return (answered) => {
    if (done) return
    done = true
    // Any answer (even an error status) means the server is up; a network failure does not.
    if (answered) writeLastAnswerAt(Date.now())
    emit({ pending: snapshot.pending.filter((item) => item.id !== request.id) })
  }
}

export function subscribeServerActivity(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getServerActivity() {
  return snapshot
}
