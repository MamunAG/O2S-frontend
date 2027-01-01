// The last error toast of this tab, so the help assistant can offer "ask about this error". Kept in memory only, for the
// user and organization it was shown to; it is sent to the API only when the user asks about it.

import { readSelectedOrganizationId } from "@/lib/organization-selection"

const KEEP_MS = 15 * 60_000

export type LastError = { message: string; at: number; owner: string }

let last: LastError | null = null
const listeners = new Set<() => void>()

/** Who is signed in and in which organization: what the tab remembers must not reach the next user. */
export function sessionOwner() {
  if (typeof window === "undefined") return ""
  let userId = ""
  try {
    userId = String((JSON.parse(window.localStorage.getItem("auth_user") ?? "null") as { id?: unknown } | null)?.id ?? "")
  } catch {
    userId = ""
  }
  return userId ? `${userId}:${readSelectedOrganizationId() ?? ""}` : ""
}

function emit() {
  for (const listener of listeners) listener()
}

/** Called by components/ui/sonner.tsx for every toast.error. */
export function rememberError(message: unknown) {
  if (typeof message !== "string" || !message.trim() || /session expired|unauthorized/i.test(message)) return
  last = { message: message.trim(), at: Date.now(), owner: sessionOwner() }
  emit()
}

export function forgetError() {
  last = null
  emit()
}

export function subscribeLastError(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function readLastError(): LastError | null {
  return last && last.owner === sessionOwner() && Date.now() - last.at < KEEP_MS ? last : null
}
