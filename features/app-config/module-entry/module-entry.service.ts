import type {
  ApiResponse,
  ModuleEntryFilterValues,
  ModuleEntryFormValues,
  ModuleEntryRecord,
  PaginatedResponse,
} from "./module-entry.types"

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

  if (contentType) {
    headers["Content-Type"] = contentType
  }

  if (organizationId) {
    headers["x-organization-id"] = organizationId
  }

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
    throw new Error(payload?.message || "You do not have permission to complete this module entry action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the module entry request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<ModuleEntryFilterValues>) {
  for (const [key, value] of Object.entries(filters)) {
    const trimmedValue = value?.trim()
    if (trimmedValue) url.searchParams.set(key, trimmedValue)
  }
}

function buildModuleEntryPayload(values: ModuleEntryFormValues) {
  return {
    moduleName: values.moduleName.trim(),
    displayOrder: Number(values.displayOrder) || 0,
    isActive: values.isActive,
  }
}

export async function fetchModuleEntries({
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
  filters: Partial<ModuleEntryFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<ModuleEntryRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/module-entry")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  if (deletedOnly) {
    url.searchParams.set("deletedOnly", "true")
  }
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<ModuleEntryRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The module entry list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchModuleEntry({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<ModuleEntryRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/module-entry/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<ModuleEntryRecord>(response)

  if (!payload.data) {
    throw new Error("The module entry record was returned without data.")
  }

  return payload.data
}

export async function createModuleEntry({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: ModuleEntryFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/module-entry"), {
    method: "POST",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildModuleEntryPayload(payload)),
  })

  const payloadData = await readJsonResponse<ModuleEntryRecord>(response)

  if (!payloadData.data) {
    throw new Error("The module entry was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateModuleEntry({
  apiUrl,
  accessToken,
  id,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: ModuleEntryFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/module-entry/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildModuleEntryPayload(payload)),
  })

  const payloadData = await readJsonResponse<ModuleEntryRecord>(response)

  if (!payloadData.data) {
    throw new Error("The module entry was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

export async function softDeleteModuleEntry({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/module-entry/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreModuleEntry({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/module-entry/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteModuleEntry({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/module-entry/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
