import { commissionRatePayload } from "@/features/merchandising/commission/component/commission-rate-fields"
import type { ApiResponse, JobAiAssistResult, JobFilterValues, JobFormValues, JobNumberSummary, JobPoSummaryResult, JobPoUploadReport, JobPoUploadVerified, JobRecord, NextJobNumber, PaginatedResponse } from "./job.types"
import type { AiAssistMasterDataMatches } from "./component/job-ai-assist.store"

function buildApiUrl(apiUrl: string, path: string) {
  return new URL(path, apiUrl)
}

function buildRequestHeaders({
  accessToken,
  organizationId,
  contentType,
}: {
  accessToken: string
  organizationId?: string
  contentType?: string
}) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
  }

  if (contentType) headers["Content-Type"] = contentType
  if (organizationId) headers["x-organization-id"] = organizationId

  return headers
}

/** A 400 whose data is the upload report: the missing styles / colors / sizes and the problems, by row. */
export class JobPoUploadReportError extends Error {
  constructor(
    message: string,
    readonly report: JobPoUploadReport,
  ) {
    super(message)
    this.name = "JobPoUploadReportError"
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value != null
}

function isUploadReport(data: unknown): data is JobPoUploadReport {
  return isRecord(data) && Array.isArray(data.missing) && Array.isArray(data.errors)
}

async function readJsonResponse<T>(response: Response) {
  let payload: ApiResponse<T> | null = null

  try {
    payload = (await response.json()) as ApiResponse<T>
  } catch {
    payload = null
  }

  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  if (response.status === 403) throw new Error(payload?.message || "You do not have permission to complete this purchase order action.")
  if (!response.ok || !payload?.success) throw new Error(payload?.message || "Unable to complete the purchase order request right now.")

  return payload
}

function appendFilterParams(url: URL, filters: Partial<JobFilterValues>) {
  if (filters.factoryId?.trim()) url.searchParams.set("factoryId", filters.factoryId.trim())
  if (filters.buyerId?.trim()) url.searchParams.set("buyerId", filters.buyerId.trim())
  if (filters.merchandiserId?.trim()) url.searchParams.set("merchandiserId", filters.merchandiserId.trim())
  if (filters.seasonId?.trim()) url.searchParams.set("seasonId", filters.seasonId.trim())
  if (filters.merchandiserTeamId?.trim()) url.searchParams.set("merchandiserTeamId", filters.merchandiserTeamId.trim())
  if (filters.ordertype?.trim()) url.searchParams.set("ordertype", filters.ordertype.trim())
  if (filters.pono?.trim()) url.searchParams.set("pono", filters.pono.trim())
  if (filters.isActive?.trim()) url.searchParams.set("isActive", filters.isActive.trim())
  if (filters.isConfirmed?.trim()) url.searchParams.set("isConfirmed", filters.isConfirmed.trim())
  if (filters.isAmended?.trim()) url.searchParams.set("isAmended", filters.isAmended.trim())
}

function optionalString(value: string) {
  const trimmedValue = value.trim()
  return trimmedValue || undefined
}

function normalizeNumber(value: string) {
  const trimmedValue = value.trim()
  return trimmedValue ? Number(trimmedValue) : 0
}

/**
 * M-13: how a save of a confirmed job is recorded, sent only when `withAmendment` (the job is confirmed and a tracked
 * value changed). A correction carries only its reason; the API refuses the buyer fields on one.
 */
function amendmentPayload(values: JobFormValues, withAmendment: boolean) {
  const a = values.amendment
  if (!withAmendment) return { isCorrection: false, amendmentReason: null }
  const correction = a.entryType === "CORRECTION"
  return {
    isCorrection: correction,
    amendmentReason: a.reason.trim() || null,
    amendmentDate: correction ? null : a.date || null,
    amendmentBuyerReference: correction ? null : a.buyerReference.trim() || null,
    amendmentFileAttachmentId: correction ? null : a.file?.id ?? null,
    amendmentBuyerConfirmedDate: correction ? null : a.buyerConfirmedDate || null,
    amendmentBuyerConfirmedByName: correction ? null : a.buyerConfirmedByName.trim() || null,
  }
}

function buildJobPayload(values: JobFormValues, withAmendment = false) {
  return {
    ...amendmentPayload(values, withAmendment),
    jobNo: optionalString(values.jobNo),
    factoryId: values.factoryId.trim(),
    buyerId: values.buyerId.trim(),
    merchandiserId: optionalString(values.merchandiserId),
    ordertype: optionalString(values.ordertype),
    totalPoQty: normalizeNumber(values.totalPoQty),
    poReceiveDate: optionalString(values.poReceiveDate),
    isActive: values.isActive,
    // Sent on every save: an update replaces the whole job, so leaving them out would clear the override.
    ...commissionRatePayload(values, true),
    // Sent on every save too: an update without it takes the job off its quotation.
    priceQuotationId: values.priceQuotationId || null,
    jobDetails: values.jobDetails.map((detail) => ({
      pono: detail.pono.trim(),
      styleId: detail.styleId.trim(),
      sizeId: String(detail.sizeId),
      colorId: String(detail.colorId),
      // Sent on every line: an update replaces the lines, so leaving it out would clear the season.
      seasonId: detail.seasonId || null,
      quantity: normalizeNumber(detail.quantity),
      fob: normalizeNumber(detail.fob),
      cm: normalizeNumber(detail.cm),
      deliveryDate: optionalString(detail.deliveryDate),
      cuttingLimitPercentage: normalizeNumber(detail.cuttingLimitPercentage),
      remarks: optionalString(detail.remarks),
    })),
  }
}

export async function fetchJobs({
  apiUrl,
  accessToken,
  page,
  limit,
  filters,
  deletedOnly = false,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  page: number
  limit: number
  filters: Partial<JobFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<JobRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/job")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  if (deletedOnly) url.searchParams.set("deletedOnly", "true")
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<JobRecord>>(response)
  if (!payload.data?.items || !payload.data?.meta) throw new Error("The purchase order list was returned without pagination data.")
  return payload.data
}

export async function fetchJob({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<JobRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/job/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<JobRecord>(response)
  if (!payload.data) throw new Error("The purchase order record was returned without data.")
  return payload.data
}

export async function fetchJobNumbersByBuyer({
  apiUrl,
  accessToken,
  buyerId,
  factoryId,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  buyerId: string
  /** Only this factory's jobs (Order Placement: the factory selected in the top bar). */
  factoryId?: string
  organizationId?: string
}): Promise<JobNumberSummary[]> {
  const url = buildApiUrl(apiUrl, "/api/v1/job/numbers-by-buyer")
  url.searchParams.set("buyerId", buyerId.trim())
  if (factoryId?.trim()) url.searchParams.set("factoryId", factoryId.trim())

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<JobNumberSummary[]>(response)
  if (!Array.isArray(payload.data)) throw new Error("The job number list was returned without data.")
  return payload.data
}

export async function fetchNextJobNumber({
  apiUrl,
  accessToken,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
}): Promise<NextJobNumber> {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/job/next-number"), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<NextJobNumber>(response)
  if (!payload.data) throw new Error("The next job number was not returned.")
  return payload.data
}

export async function fetchJobPoSummary({
  apiUrl,
  accessToken,
  pono,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  pono: string
  organizationId?: string
}): Promise<JobPoSummaryResult> {
  const url = buildApiUrl(apiUrl, "/api/v1/job/po-summary")
  url.searchParams.set("pono", pono.trim())

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<JobPoSummaryResult>(response)
  if (!payload.data) throw new Error("No PO summary was returned for this request.")
  return payload.data
}

export async function downloadJobPoDetailsUploadTemplate({
  apiUrl,
  accessToken,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/job/po-details/template/upload"), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  // The API generates the .xlsx per request; a JSON answer is a failure, with its message.
  if (!response.ok || response.headers.get("Content-Type")?.includes("json")) {
    await readJsonResponse(response)
    throw new Error("The PO details template was returned without a file.")
  }

  return response.blob()
}

/** A PO summary search as an .xlsx: per-PO totals, then the lines. */
export async function downloadJobPoSummaryExport({
  apiUrl,
  accessToken,
  pono,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  pono: string
  organizationId?: string
}): Promise<Blob> {
  const url = buildApiUrl(apiUrl, "/api/v1/job/po-summary/export")
  url.searchParams.set("pono", pono)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  // A JSON answer is a failure (nothing matches, ...), with its message.
  if (!response.ok || response.headers.get("Content-Type")?.includes("json")) {
    await readJsonResponse(response)
    throw new Error("The PO summary export was returned without a file.")
  }

  return response.blob()
}

/** The jobs the filters match as an .xlsx (a row per job line). */
export async function downloadJobsExport({
  apiUrl,
  accessToken,
  filters,
  jobId,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  filters: Partial<JobFilterValues>
  /** One job only (the editor's Export). */
  jobId?: string
  organizationId?: string
}): Promise<Blob> {
  const url = buildApiUrl(apiUrl, "/api/v1/job/export")
  appendFilterParams(url, filters)
  if (jobId) url.searchParams.set("jobId", jobId)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  // A JSON answer is a failure (no jobs match, too many lines, ...), with its message.
  if (!response.ok || response.headers.get("Content-Type")?.includes("json")) {
    await readJsonResponse(response)
    throw new Error("The job export was returned without a file.")
  }

  return response.blob()
}

/** Checks every row of a PO file and saves nothing: the job lines, or a JobPoUploadReportError with the report. */
export async function verifyJobPoDetailsUpload({
  apiUrl,
  accessToken,
  file,
  buyerId,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  file: File
  /** The job's buyer: the file's styles must be this buyer's. */
  buyerId: string
  organizationId?: string
}): Promise<JobPoUploadVerified> {
  const body = new FormData()
  body.append("file", file)
  body.append("buyerId", buyerId)

  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/job/po-details/upload"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    body,
  })

  if (response.status === 400) {
    const failure = (await response.clone().json().catch(() => null)) as ApiResponse | null
    if (isUploadReport(failure?.data)) {
      throw new JobPoUploadReportError(failure?.message || "The file has problems.", failure.data)
    }
  }

  const payload = await readJsonResponse<JobPoUploadVerified>(response)
  if (!payload.data) throw new Error("The PO details check completed without a summary.")
  return payload.data
}

export async function createJob({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: JobFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/job"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildJobPayload(payload)),
  })

  const payloadData = await readJsonResponse<JobRecord>(response)
  if (!payloadData.data) throw new Error("The purchase order was saved, but the created record was not returned.")
  return payloadData.data
}

export async function updateJob({
  apiUrl,
  accessToken,
  id,
  payload,
  withAmendment = false,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: JobFormValues
  /** The job is confirmed and a tracked value changed: send how the change is recorded (amendment / correction). */
  withAmendment?: boolean
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/job/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildJobPayload(payload, withAmendment)),
  })

  const payloadData = await readJsonResponse<JobRecord>(response)
  if (!payloadData.data) throw new Error("The purchase order was updated, but the updated record was not returned.")
  return payloadData.data
}

export async function softDeleteJob({ apiUrl, accessToken, id, organizationId }: { apiUrl: string; accessToken: string; id: string; organizationId?: string }) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/job/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })
  await readJsonResponse(response)
}

export async function restoreJob({ apiUrl, accessToken, id, organizationId }: { apiUrl: string; accessToken: string; id: string; organizationId?: string }) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/job/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })
  await readJsonResponse(response)
}

export async function permanentlyDeleteJob({ apiUrl, accessToken, id, organizationId }: { apiUrl: string; accessToken: string; id: string; organizationId?: string }) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/job/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })
  await readJsonResponse(response)
}

export async function analyzeJobAiAssistFile({
  apiUrl,
  accessToken,
  file,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  file: File
  organizationId?: string
}): Promise<JobAiAssistResult> {
  const formData = new FormData()
  formData.append("file", file)

  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/job/ai-assist"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    body: formData,
  })

  const payload = await readJsonResponse<JobAiAssistResult>(response)
  if (!payload.data?.rows) throw new Error("AI Assist finished, but no PO detail rows were returned.")
  return payload.data
}

export async function resolveJobAiAssistRow({
  apiUrl,
  accessToken,
  row,
  buyerId,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  row: {
    poNumber: string
    styleNo: string
    styleName: string
    color: string
    size: string
    quantity: number | string
    deliveryDate: string | null
    fob: number | string | null
  }
  buyerId?: string
  organizationId?: string
}): Promise<AiAssistMasterDataMatches> {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/job/ai-assist/resolve-row"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify({
      poNumber: row.poNumber,
      styleNo: row.styleNo,
      styleName: row.styleName,
      color: row.color,
      size: row.size,
      quantity: row.quantity,
      deliveryDate: row.deliveryDate,
      fob: row.fob,
      buyerId,
    }),
  })

  const payload = await readJsonResponse<AiAssistMasterDataMatches>(response)
  if (!payload.data) throw new Error("AI Assist resolved the row, but no master data response was returned.")
  return payload.data
}
