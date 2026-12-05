import type {
  ApiResponse,
  FabricSourceFilterValues,
  FabricSourceFormValues,
  FabricSourceRecord,
  PaginatedResponse,
} from "./fabric-source.types"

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
    throw new Error(payload?.message || "You do not have permission to complete this fabric source action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the fabric source request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<FabricSourceFilterValues>) {
  const name = filters.name?.trim() ?? ""
  const isActive = filters.isActive?.trim() ?? ""

  if (name) url.searchParams.set("name", name)
  if (isActive) url.searchParams.set("isActive", isActive)
}

function buildFabricSourcePayload({ name, isActive }: FabricSourceFormValues) {
  return {
    name: name.trim(),
    isActive,
  }
}

export async function fetchFabricSources({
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
  filters: Partial<FabricSourceFilterValues>
}): Promise<PaginatedResponse<FabricSourceRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/fabric-source")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<FabricSourceRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The fabric source list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchFabricSource({
  apiUrl,
  accessToken,
  organizationId,
  id,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  id: string
}): Promise<FabricSourceRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/fabric-source/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<FabricSourceRecord>(response)

  if (!payload.data) {
    throw new Error("The fabric source record was returned without data.")
  }

  return payload.data
}

export async function createFabricSource({
  apiUrl,
  accessToken,
  organizationId,
  payload,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  payload: FabricSourceFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/fabric-source"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildFabricSourcePayload(payload)),
  })

  const payloadData = await readJsonResponse<FabricSourceRecord>(response)

  if (!payloadData.data?.id) {
    throw new Error("The fabric source was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateFabricSource({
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
  payload: FabricSourceFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/fabric-source/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildFabricSourcePayload(payload)),
  })

  await readJsonResponse<FabricSourceRecord>(response)
}

/** The API has no soft delete for fabric sources: this removes the row (refused while a budget uses it). */
export async function deleteFabricSource({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/fabric-source/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
