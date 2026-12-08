import type {
  ApiResponse,
  PaginatedResponse,
  ForwarderFilterValues,
  ForwarderFormValues,
  ForwarderRecord,
} from "./forwarder.types"

const RESOURCE = "/api/v1/forwarder"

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
    throw new Error(payload?.message || "You do not have permission to complete this forwarder action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the forwarder request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<ForwarderFilterValues>) {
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

function buildForwarderPayload(values: ForwarderFormValues) {
  return {
    name: values.name.trim(),
    contactPerson: optionalString(values.contactPerson) ?? null,
    phone: optionalString(values.phone) ?? null,
    email: optionalString(values.email) ?? null,
    address: optionalString(values.address) ?? null,
    description: optionalString(values.description) ?? null,
    isActive: values.isActive,
  }
}

export async function fetchForwarders({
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
  filters: Partial<ForwarderFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<ForwarderRecord>> {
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

  const payload = await readJsonResponse<PaginatedResponse<ForwarderRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The forwarder list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchForwarder({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<ForwarderRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<ForwarderRecord>(response)

  if (!payload.data) throw new Error("The forwarder record was returned without data.")

  return payload.data
}

export async function createForwarder({
  apiUrl,
  accessToken,
  values,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  values: ForwarderFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, RESOURCE), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildForwarderPayload(values)),
  })

  const payload = await readJsonResponse<ForwarderRecord>(response)

  if (!payload.data) {
    throw new Error("The forwarder was saved, but the created record was not returned.")
  }

  return payload.data
}

export async function updateForwarder({
  apiUrl,
  accessToken,
  id,
  values,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  values: ForwarderFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildForwarderPayload(values)),
  })

  const payload = await readJsonResponse<ForwarderRecord>(response)

  if (!payload.data) {
    throw new Error("The forwarder was updated, but the updated record was not returned.")
  }

  return payload.data
}

export async function softDeleteForwarder({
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

export async function restoreForwarder({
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

export async function permanentlyDeleteForwarder({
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
