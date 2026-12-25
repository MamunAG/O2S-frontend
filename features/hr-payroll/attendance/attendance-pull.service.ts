import { hrRequest, type HrRequestContext } from "../shared/hr-api"

export type AttendancePullTargetField =
  | "externalEventId"
  | "employeeId"
  | "employeeCode"
  | "punchedAt"
  | "direction"
  | "deviceIdentifier"
  | "metadata"

export type AttendancePullMapping = {
  sourcePath: string
  targetField: AttendancePullTargetField
}

export type AttendancePullSecretLocation = "HEADER" | "QUERY" | "BODY"

export type AttendancePullPayload = {
  integrationId?: string
  name: string
  source: string
  companyId: string | null
  endpointUrl: string
  method: "GET" | "POST"
  headers: Record<string, unknown>
  query: Record<string, unknown>
  body?: unknown
  /** The whole list: one left out is removed, one with its id and no value keeps its saved value. */
  secrets: Array<{
    id?: string
    location: AttendancePullSecretLocation
    key: string
    value?: string
  }>
  responseItemsPath?: string | null
  mappings: AttendancePullMapping[]
  directionMap: Record<string, string>
  cursorResponsePath?: string | null
  scheduleIntervalMinutes?: number | null
  isActive: boolean
}

export type AttendancePullIntegration = {
  id: string
  name: string
  source: string
  /** Whose employee codes the vendor sends; none = any company. */
  companyId?: string | null
  companyName?: string | null
  endpointUrl: string
  method: "GET" | "POST"
  headers?: Record<string, unknown> | null
  query?: Record<string, unknown> | null
  body?: unknown
  /** The values are never returned: `configured` says one is saved. */
  secrets?: Array<{
    id: string
    location: AttendancePullSecretLocation
    key: string
    configured?: boolean
  }> | null
  responseItemsPath?: string | null
  mappings: AttendancePullMapping[]
  directionMap?: Record<string, string> | null
  cursorResponsePath?: string | null
  lastCursor?: string | null
  scheduleIntervalMinutes?: number | null
  isActive: boolean
  nextRunAt?: string | null
  lastRunAt?: string | null
  lastSuccessAt?: string | null
  lastStatus?: string | null
  lastError?: string | null
  lastResult?: AttendancePullRunResult | null
  createdDate?: string | null
  createdByName?: string | null
  updatedDate?: string | null
  updatedByName?: string | null
}

/** A run's result (sync now, and the scheduled job's lastResult). */
export type AttendancePullRunResult = {
  trigger?: string
  fetched?: number
  inserted?: number
  duplicates?: number
  rejected?: number
  /** Why items were refused: an unknown employee, or "<event id>: <reason>". */
  missingEmployees?: string[]
  /** Refused by earlier runs and tried again in this one. */
  retried?: number
  /** Refused items kept for the next run. */
  waiting?: number
}

export type AttendancePullTestResult = {
  itemCount: number
  availablePaths: string[]
  sample: unknown[]
  mappedPreview: unknown[]
  /** Why sample items would be refused. */
  mappingErrors?: string[]
  cursorPreview?: unknown
}

const path = "/api/v1/hr/attendance/pull-integrations"

export function listAttendancePullIntegrations(context: HrRequestContext) {
  return hrRequest<AttendancePullIntegration[]>(context, path)
}

export function saveAttendancePullIntegration(
  context: HrRequestContext,
  payload: AttendancePullPayload,
  id?: string
) {
  return hrRequest<AttendancePullIntegration>(
    context,
    id ? `${path}/${id}` : path,
    {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload),
    }
  )
}

export function testAttendancePullIntegration(
  context: HrRequestContext,
  payload: AttendancePullPayload
) {
  return hrRequest<AttendancePullTestResult>(context, `${path}/test-request`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export function syncAttendancePullIntegration(
  context: HrRequestContext,
  id: string
) {
  return hrRequest<AttendancePullRunResult>(context, `${path}/${id}/sync`, {
    method: "POST",
  })
}

export function deleteAttendancePullIntegration(
  context: HrRequestContext,
  id: string
) {
  return hrRequest<{ deleted: boolean }>(context, `${path}/${id}`, {
    method: "DELETE",
  })
}
