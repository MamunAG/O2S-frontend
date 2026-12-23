// Test push (O2S /api/v1/notifications/test-push, role admin only): the user picker and the send.

export type TestPushUser = {
  id: string
  userName?: string | null
  fullName?: string | null
  email?: string | null
  isActive: boolean
  deviceCount: number
  /** The user's profile setting: off = nothing is pushed to them. */
  notificationsEnabled: boolean
  lastSeenDate?: string | null
}

export type TestPushDeviceStatus = "SENT" | "REMOVED" | "FAILED" | "NOT_SENT"

export type TestPushDevice = {
  platform: string
  userAgent?: string | null
  lastSeenDate: string
  tokenEnd: string
  status: TestPushDeviceStatus
  errorCode?: string | null
  error?: string | null
}

export type TestPushResult = {
  ok: boolean
  message: string
  pushConfigured: boolean
  userName?: string | null
  deviceCount: number
  /** The user's profile setting: off = nothing is pushed to them. */
  notificationsEnabled: boolean
  sentCount: number
  failedCount: number
  removedCount: number
  devices: TestPushDevice[]
}

type Envelope<T> = { success?: boolean; message?: string; data?: T }

async function read<T>(response: Response, fallback: string): Promise<T> {
  let payload: Envelope<T> | null = null
  try {
    payload = (await response.json()) as Envelope<T>
  } catch {
    payload = null
  }
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  if (!response.ok || !payload?.success || payload.data == null) throw new Error(payload?.message || fallback)
  return payload.data
}

function headers(accessToken: string, json = false) {
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
    ...(json ? { "Content-Type": "application/json" } : {}),
  }
}

export async function fetchTestPushUsers(apiUrl: string, accessToken: string, name: string): Promise<TestPushUser[]> {
  const url = new URL("/api/v1/notifications/test-push/users", apiUrl)
  if (name.trim()) url.searchParams.set("name", name.trim())
  const response = await fetch(url, { headers: headers(accessToken), cache: "no-store" })
  return read<TestPushUser[]>(response, "The users could not be loaded.")
}

export async function sendTestPush(
  apiUrl: string,
  accessToken: string,
  body: { userId: string; title: string; body: string },
): Promise<TestPushResult> {
  const response = await fetch(new URL("/api/v1/notifications/test-push", apiUrl), {
    method: "POST",
    headers: headers(accessToken, true),
    body: JSON.stringify({ userId: body.userId, title: body.title.trim() || null, body: body.body.trim() || null }),
  })
  return read<TestPushResult>(response, "The test push could not be sent.")
}
