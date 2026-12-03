import type {
  ApiResponse,
  GmtPartFilterValues,
  GmtPartFormValues,
  GmtPartRecord,
  PaginatedResponse,
} from "./gmt-part.types"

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
    throw new Error(payload?.message || "You do not have permission to complete this GMT part action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the GMT part request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<GmtPartFilterValues>) {
  const partName = filters.partName?.trim() ?? ""

  if (partName) url.searchParams.set("partName", partName)
}

function buildGmtPartPayload({ partName, description, sortOrder, isConsiderAsRib, isCollarCuffPart, isActive }: GmtPartFormValues) {
  return {
    partName: partName.trim(),
    description: description.trim() || null,
    sortOrder: Number(sortOrder.trim()),
    isConsiderAsRib,
    isCollarCuffPart,
    isActive,
  }
}

export async function fetchGmtParts({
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
  filters: Partial<GmtPartFilterValues>
}): Promise<PaginatedResponse<GmtPartRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/gmt-part")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<GmtPartRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The GMT part list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchGmtPart({
  apiUrl,
  accessToken,
  organizationId,
  id,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  id: string
}): Promise<GmtPartRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/gmt-part/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<GmtPartRecord>(response)

  if (!payload.data) {
    throw new Error("The GMT part record was returned without data.")
  }

  return payload.data
}

export async function createGmtPart({
  apiUrl,
  accessToken,
  organizationId,
  payload,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  payload: GmtPartFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/gmt-part"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildGmtPartPayload(payload)),
  })

  const payloadData = await readJsonResponse<GmtPartRecord>(response)

  if (!payloadData.data) {
    throw new Error("The GMT part was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateGmtPart({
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
  payload: GmtPartFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/gmt-part/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildGmtPartPayload(payload)),
  })

  const payloadData = await readJsonResponse<GmtPartRecord>(response)

  if (!payloadData.data) {
    throw new Error("The GMT part was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

/** The API has no soft delete for GMT parts: this removes the row (refused while costings / budgets use it). */
export async function deleteGmtPart({ apiUrl, accessToken, organizationId, id }: { apiUrl: string; accessToken: string; organizationId?: string; id: string }) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/gmt-part/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
