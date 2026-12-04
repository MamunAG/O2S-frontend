import type {
  ApiResponse,
  TechnicalSheetFilterValues,
  TechnicalSheetFormValues,
  TechnicalSheetRecord,
  PaginatedResponse,
} from "./technical-sheet.types"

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

async function readJsonResponse<T>(response: Response) {
  let payload: ApiResponse<T> | null = null

  try {
    payload = (await response.json()) as ApiResponse<T>
  } catch {
    payload = null
  }

  if (response.status === 401) {
    throw new Error("Your session expired. Please sign in again.")
  }

  if (response.status === 403) {
    throw new Error(payload?.message || "You do not have permission to complete this technical sheet action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the technical sheet request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<TechnicalSheetFilterValues>) {
  const technicalSheetNo = filters.technicalSheetNo?.trim() ?? ""
  const buyerId = filters.buyerId?.trim() ?? ""
  const styleId = filters.styleId?.trim() ?? ""

  if (technicalSheetNo) url.searchParams.set("technicalSheetNo", technicalSheetNo)
  if (buyerId) url.searchParams.set("buyerId", buyerId)
  if (styleId) url.searchParams.set("styleId", styleId)
}

function optionalString(value: string) {
  return value.trim() || null
}

function buildTechnicalSheetPayload(values: TechnicalSheetFormValues) {
  return {
    technicalSheetNo: values.technicalSheetNo.trim(),
    buyerId: values.buyerId || null,
    styleId: values.styleId || null,
    technicalDate: optionalString(values.technicalDate),
    bodyGsm: optionalString(values.bodyGsm),
    neckGsm: optionalString(values.neckGsm),
    sizeName: optionalString(values.sizeName),
    remarks: optionalString(values.remarks),
  }
}

export async function fetchTechnicalSheets({
  apiUrl,
  accessToken,
  organizationId,
  page,
  limit,
  filters,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  page: number
  limit: number
  filters: Partial<TechnicalSheetFilterValues>
}): Promise<PaginatedResponse<TechnicalSheetRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/technical-sheet")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<TechnicalSheetRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The technical sheet list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchTechnicalSheet({
  apiUrl,
  accessToken,
  organizationId,
  id,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  id: string
}): Promise<TechnicalSheetRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/technical-sheet/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<TechnicalSheetRecord>(response)

  if (!payload.data) {
    throw new Error("The technical sheet record was returned without data.")
  }

  return payload.data
}

export async function createTechnicalSheet({
  apiUrl,
  accessToken,
  organizationId,
  payload,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  payload: TechnicalSheetFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/technical-sheet"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildTechnicalSheetPayload(payload)),
  })

  const payloadData = await readJsonResponse<TechnicalSheetRecord>(response)

  if (!payloadData.data?.id) {
    throw new Error("The technical sheet was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateTechnicalSheet({
  apiUrl,
  accessToken,
  organizationId,
  id,
  payload,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  id: string
  payload: TechnicalSheetFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/technical-sheet/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildTechnicalSheetPayload(payload)),
  })

  await readJsonResponse<TechnicalSheetRecord>(response)
}

/** The API has no soft delete for technical sheets: this removes the row (refused while a GMT costing or budget uses it). */
export async function deleteTechnicalSheet({
  apiUrl,
  accessToken,
  organizationId,
  id,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  id: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/technical-sheet/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
