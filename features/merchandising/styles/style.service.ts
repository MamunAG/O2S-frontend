import type {
  ApiResponse,
  PaginatedResponse,
  StyleFilterValues,
  StyleFormValues,
  StyleRecord,
} from "./style.types"

type BackendFileRecord = {
  success?: boolean
  file_id: string
  file_url: string
  thumbnail_url?: string
  original_name: string
  file_name: string
  file_size: number
  mime_type: string
  file_type: string
  file_category: string
  message?: string
  public_url?: string
  uploaded_by?: string
  uploaded_at?: string
  updated_at?: string
  deleted_at?: string | null
}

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
    throw new Error(payload?.message || "You do not have permission to complete this style action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the style request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<StyleFilterValues>) {
  for (const [key, value] of Object.entries(filters)) {
    const trimmedValue = value?.trim()
    if (trimmedValue) url.searchParams.set(key, trimmedValue)
  }
}

// null, not undefined: a field left out of the payload keeps its stored value, so it could never be cleared.
function optionalString(value: string) {
  const trimmedValue = value.trim()
  return trimmedValue || null
}

function normalizeNumber(value: string) {
  const trimmedValue = value.trim()
  return trimmedValue ? Number(trimmedValue) : 0
}

function buildStylePayload(payload: StyleFormValues) {
  return {
    productType: optionalString(payload.productType),
    buyerId: payload.buyerId.trim(),
    styleNo: payload.styleNo.trim(),
    styleName: optionalString(payload.styleName),
    itemType: optionalString(payload.itemType),
    productDepartment: optionalString(payload.productDepartment),
    // Sent on every save: an update replaces the whole style, so leaving them out would clear them.
    brandId: payload.brandId || null,
    buyerDepartmentId: payload.buyerDepartmentId || null,
    cmSewing: normalizeNumber(payload.cmSewing),
    currencyId: payload.currencyId,
    smvSewing: normalizeNumber(payload.smvSewing),
    smvSewingSideSeam: normalizeNumber(payload.smvSewingSideSeam),
    smvCutting: normalizeNumber(payload.smvCutting),
    smvCuttingSideSeam: normalizeNumber(payload.smvCuttingSideSeam),
    smvFinishing: normalizeNumber(payload.smvFinishing),
    imageId: payload.imageId || null,
    remarks: optionalString(payload.remarks),
    isActive: payload.isActive,
    itemUom: optionalString(payload.itemUom),
    productFamily: optionalString(payload.productFamily),
    // A row with nothing picked yet is not a mapping.
    styleToColorMaps: payload.colors.filter((item) => item.value).map((item) => ({ colorId: item.value })),
    styleToSizeMaps: payload.sizes.filter((item) => item.value).map((item) => ({ sizeId: item.value })),
    styleToEmbellishmentMaps: payload.embellishments
      .filter((item) => item.value)
      .map((item) => ({ embellishmentId: item.value })),
  }
}

export async function fetchStyles({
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
  filters: Partial<StyleFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<StyleRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/style")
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

  const payload = await readJsonResponse<PaginatedResponse<StyleRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The style list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchStyle({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<StyleRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/style/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<StyleRecord>(response)

  if (!payload.data) {
    throw new Error("The style record was returned without data.")
  }

  return payload.data
}

export async function createStyle({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: StyleFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/style"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildStylePayload(payload)),
  })

  const payloadData = await readJsonResponse<StyleRecord>(response)

  if (!payloadData.data) {
    throw new Error("The style was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function uploadStyleImageFile({
  apiUrl,
  accessToken,
  file,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  file: File
  organizationId?: string
}): Promise<BackendFileRecord> {
  const formData = new FormData()
  formData.append("file", file)

  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/files/upload"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    body: formData,
  })

  if (response.status === 413) {
    throw new Error("The selected image is too large. Please choose a smaller image.")
  }

  const payload = await readJsonResponse<BackendFileRecord>(response)

  if (!payload.data) {
    throw new Error("The uploaded image was saved, but no file record was returned.")
  }

  return payload.data
}

export async function updateStyle({
  apiUrl,
  accessToken,
  id,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: StyleFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/style/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildStylePayload(payload)),
  })

  const payloadData = await readJsonResponse<StyleRecord>(response)

  if (!payloadData.data) {
    throw new Error("The style was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

export async function softDeleteStyle({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/style/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreStyle({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/style/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteStyle({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/style/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
