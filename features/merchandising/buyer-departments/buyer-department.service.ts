import type {
  ApiResponse,
  PaginatedResponse,
  BuyerDepartmentFilterValues,
  BuyerDepartmentFormValues,
  BuyerDepartmentRecord,
} from "./buyer-department.types"

const RESOURCE = "/api/v1/buyer-department"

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
    throw new Error(payload?.message || "You do not have permission to complete this buyer department action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the buyer department request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<BuyerDepartmentFilterValues>) {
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

function buildBuyerDepartmentPayload(values: BuyerDepartmentFormValues) {
  return {
    name: values.name.trim(),
    buyerId: values.buyer?.value || null,
    description: optionalString(values.description) ?? null,
    isActive: values.isActive,
  }
}

export async function fetchBuyerDepartments({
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
  filters: Partial<BuyerDepartmentFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<BuyerDepartmentRecord>> {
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

  const payload = await readJsonResponse<PaginatedResponse<BuyerDepartmentRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The buyer department list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchBuyerDepartment({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<BuyerDepartmentRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<BuyerDepartmentRecord>(response)

  if (!payload.data) throw new Error("The buyer department record was returned without data.")

  return payload.data
}

export async function createBuyerDepartment({
  apiUrl,
  accessToken,
  values,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  values: BuyerDepartmentFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, RESOURCE), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildBuyerDepartmentPayload(values)),
  })

  const payload = await readJsonResponse<BuyerDepartmentRecord>(response)

  if (!payload.data) {
    throw new Error("The buyer department was saved, but the created record was not returned.")
  }

  return payload.data
}

export async function updateBuyerDepartment({
  apiUrl,
  accessToken,
  id,
  values,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  values: BuyerDepartmentFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `${RESOURCE}/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildBuyerDepartmentPayload(values)),
  })

  const payload = await readJsonResponse<BuyerDepartmentRecord>(response)

  if (!payload.data) {
    throw new Error("The buyer department was updated, but the updated record was not returned.")
  }

  return payload.data
}

export async function softDeleteBuyerDepartment({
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

export async function restoreBuyerDepartment({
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

export async function permanentlyDeleteBuyerDepartment({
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
