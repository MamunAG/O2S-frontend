import { requireSelectedOrganizationId } from "@/lib/organization-selection"

import { buildHrUrl, type HrRequestContext } from "./hr-api"

// The Excel upload of an HR setup page (the API's Features/Hr/SetupFile) and of attendance punches. Template and export go through `hrDownload`.

export type SetupFileError = { row: number; column: string; value?: string | null; message: string }
export type SetupFileReport = { rowCount: number; errors: SetupFileError[] }
export type SetupFilePreview = { row: number; code: string; name: string; lines: number; detail?: string | null }
/** What the save deletes for good first (attendance punches): these employees' records on the dates of their rows. */
export type SetupFileReplaces = { count: number; employees: number; fromDate: string; toDate: string }
export type SetupFileVerified = {
  rowCount: number
  recordCount: number
  records: SetupFilePreview[]
  replaces?: SetupFileReplaces | null
}
export type SetupFileSaved = { inserted: number; deleted?: number }

/** The API's 400 with the file's problems. */
export class SetupFileReportError extends Error {
  constructor(message: string, readonly report: SetupFileReport) {
    super(message)
  }
}

/** The API's 403: only an organization admin saves an uploaded file. */
export class SetupFileForbiddenError extends Error {}

function isReport(data: unknown): data is SetupFileReport {
  return typeof data === "object" && data !== null && "rowCount" in data && "errors" in data && Array.isArray(data.errors)
}

async function send<T>(context: HrRequestContext, path: string, file: File, companyId: string): Promise<T> {
  const body = new FormData()
  body.append("file", file)
  const response = await fetch(buildHrUrl(context.apiUrl, path, { companyId }), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${context.accessToken}`,
      Accept: "application/json",
      "x-organization-id": requireSelectedOrganizationId(context.organizationId),
    },
    body,
  })
  const payload = (await response.json().catch(() => null)) as { success?: boolean; message?: string; data?: T | null } | null
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  if (response.ok && payload?.success === true && payload.data) return payload.data
  const data: unknown = payload?.data
  if (response.status === 400 && isReport(data)) throw new SetupFileReportError(payload?.message || "The file has problems.", data)
  if (response.status === 403 && typeof data === "object" && data !== null && "organizationAdminRequired" in data) {
    throw new SetupFileForbiddenError(payload?.message || "Only an organization admin can save an uploaded file.")
  }
  throw new Error(payload?.message || "Unable to read the uploaded file right now.")
}

/** Step 1: checks every row and saves nothing. companyId = whose records they become. */
export const verifySetupFile = (context: HrRequestContext, resource: string, file: File, companyId: string) =>
  send<SetupFileVerified>(context, `${resource}/upload/verify`, file, companyId)

/** Step 2 (organization admins only): the API checks the file again, then saves every record or none. */
export const saveSetupFile = (context: HrRequestContext, resource: string, file: File, companyId: string) =>
  send<SetupFileSaved>(context, `${resource}/upload`, file, companyId)
