import type {
  ApiResponse,
  PaginatedResponse,
  SampleTypeFilterValues,
  SampleTypeFormValues,
  SampleTypeRecord,
} from "./sample-type.types"

const RESOURCE = "/api/v1/sample-type"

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
    throw new Error(payload?.message || "You do not have permission to complete this sample type action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the sample type request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<SampleTypeFilterValues>) {
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = value?.trim()
    if (trimmed) url.searchParams.set(key, trimmed)
  }
}

function optionalString(value: string) {
  const trimmedValue = value.trim()
  return trimmedValue || undefined
}

// Keep when the form has a number field; delete otherwise (eslint flags unused functions).
// function optionalNumber(value: string) {
//   const trimmedValue = value.trim()
//   return trimmedValue ? Number(trimmedValue) : undefined
// }

function buildSampleTypePayload(values: SampleTypeFormValues) {
  return {
    name: values.name.trim(),
    description: optionalString(values.description) ?? null,
    isActive: values.isActive,
  }
}

export async function fetchSampleTypes({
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
  filters: Partial<SampleTypeFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<SampleTypeRecord>> {
  const url = buildApiUrl(apiUrl, RESOURCE)
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))

  if (deletedOnly) url.searchParams.set("deletedOnly", "true")
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<SampleTypeRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The sample type list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchSampleType({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<SampleTypeRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<SampleTypeRecord>(response)

  if (!payload.data) throw new Error("The sample type record was returned without data.")

  return payload.data
}

export async function createSampleType({
  apiUrl,
  accessToken,
  values,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  values: SampleTypeFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, RESOURCE), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildSampleTypePayload(values)),
  })

  const payload = await readJsonResponse<SampleTypeRecord>(response)

  if (!payload.data) {
    throw new Error("The sample type was saved, but the created record was not returned.")
  }

  return payload.data
}

export async function updateSampleType({
  apiUrl,
  accessToken,
  id,
  values,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  values: SampleTypeFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildSampleTypePayload(values)),
  })

  const payload = await readJsonResponse<SampleTypeRecord>(response)

  if (!payload.data) {
    throw new Error("The sample type was updated, but the updated record was not returned.")
  }

  return payload.data
}

export async function softDeleteSampleType({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreSampleType({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteSampleType({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
