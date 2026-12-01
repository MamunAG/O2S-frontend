import type {
  ApiResponse,
  MenuFilterValues,
  MenuFormValues,
  MenuRecord,
  PaginatedResponse,
} from "./menu.types"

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
    throw new Error(payload?.message || "You do not have permission to complete this menu action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the menu request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<MenuFilterValues>) {
  for (const [key, value] of Object.entries(filters)) {
    const trimmedValue = value?.trim()
    if (trimmedValue) url.searchParams.set(key, trimmedValue)
  }
}

function buildMenuPayload(values: MenuFormValues) {
  return {
    menuName: values.menuName.trim(),
    moduleId: values.moduleId,
    displayOrder: Number(values.displayOrder) || 0,
    isActive: values.isActive,
  }
}

export async function fetchMenus({
  apiUrl,
  accessToken,
  page,
  limit,
  filters = {},
  deletedOnly = false,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  page: number
  limit: number
  filters?: Partial<MenuFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<MenuRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/menu")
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

  const payload = await readJsonResponse<PaginatedResponse<MenuRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The menu list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchMenu({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<MenuRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/menu/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<MenuRecord>(response)

  if (!payload.data) {
    throw new Error("The menu record was returned without data.")
  }

  return payload.data
}

export async function createMenu({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: MenuFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/menu"), {
    method: "POST",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildMenuPayload(payload)),
  })

  const payloadData = await readJsonResponse<MenuRecord>(response)

  if (!payloadData.data) {
    throw new Error("The menu was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateMenu({
  apiUrl,
  accessToken,
  id,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: MenuFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/menu/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildMenuPayload(payload)),
  })

  const payloadData = await readJsonResponse<MenuRecord>(response)

  if (!payloadData.data) {
    throw new Error("The menu was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

export async function softDeleteMenu({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/menu/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreMenu({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/menu/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteMenu({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/menu/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
