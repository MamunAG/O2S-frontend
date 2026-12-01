import type {
  ApiResponse,
  MaterialFilterValues,
  MaterialFormValues,
  MaterialRecord,
  MaterialUploadReport,
  MaterialUploadSaved,
  MaterialUploadVerified,
  PaginatedResponse,
} from "./material.types"
import { MATERIAL_IMAGE_TOO_LARGE_MESSAGE } from "./material.constants"

/** The uploaded file has problems (400): nothing was saved. */
export class MaterialUploadReportError extends Error {
  constructor(
    message: string,
    readonly report: MaterialUploadReport,
  ) {
    super(message)
  }
}

/** The file is valid, but only an organization admin can save it (403 on save). */
export class MaterialUploadForbiddenError extends Error {}

type BackendFileRecord = {
  id?: string
  file_id: string
  file_name?: string
  original_name?: string
  file_path?: string
  file_url?: string
  public_url?: string
  thumbnail_url?: string
  mime_type?: string
  uploaded_by?: string
  uploaded_at?: string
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
    throw new Error(payload?.message || "You do not have permission to complete this material action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the material request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<MaterialFilterValues>) {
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

function buildMaterialPayload(values: MaterialFormValues) {
  return {
    name: values.name.trim(),
    code: optionalString(values.code),
    description: optionalString(values.description),
    unitId: values.unitId || null,
    materialGroupId: values.materialGroupId || null,
    imageId: values.imageId || null,
    isActive: values.isActive,
  }
}

export async function fetchMaterials({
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
  filters: Partial<MaterialFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<MaterialRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/material")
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

  const payload = await readJsonResponse<PaginatedResponse<MaterialRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The material list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchMaterial({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<MaterialRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/material/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<MaterialRecord>(response)

  if (!payload.data) {
    throw new Error("The material record was returned without data.")
  }

  return payload.data
}

export async function createMaterial({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: MaterialFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/material"), {
    method: "POST",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildMaterialPayload(payload)),
  })

  const payloadData = await readJsonResponse<MaterialRecord>(response)

  if (!payloadData.data) {
    throw new Error("The material was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateMaterial({
  apiUrl,
  accessToken,
  id,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: MaterialFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/material/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildMaterialPayload(payload)),
  })

  const payloadData = await readJsonResponse<MaterialRecord>(response)

  if (!payloadData.data) {
    throw new Error("The material was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

export async function uploadMaterialImageFile({
  apiUrl,
  accessToken,
  organizationId,
  file,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  file: File
}): Promise<BackendFileRecord> {
  const formData = new FormData()
  formData.append("file", file)

  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/files/upload"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    body: formData,
  })

  let payload: { success?: boolean; message?: string; data?: BackendFileRecord } | null = null

  try {
    payload = (await response.json()) as { success?: boolean; message?: string; data?: BackendFileRecord }
  } catch {
    payload = null
  }

  if (response.status === 401) {
    throw new Error("Your session expired. Please sign in again.")
  }

  if (response.status === 403) {
    throw new Error(payload?.message || "You do not have permission to upload images.")
  }

  if (response.status === 413) {
    throw new Error(MATERIAL_IMAGE_TOO_LARGE_MESSAGE)
  }

  if (
    payload?.message?.toLowerCase().includes("file too large") ||
    payload?.message?.toLowerCase().includes("payload too large") ||
    payload?.message?.includes("LIMIT_FILE_SIZE")
  ) {
    throw new Error(MATERIAL_IMAGE_TOO_LARGE_MESSAGE)
  }

  if (!response.ok || !payload?.success || !payload.data) {
    throw new Error(payload?.message || "Unable to save the uploaded image right now.")
  }

  return payload.data
}

export async function downloadMaterialUploadTemplate({
  apiUrl,
  accessToken,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
}) {
  const response = await fetch(
    buildApiUrl(apiUrl, "/api/v1/material/template/upload"),
    {
      method: "GET",
      headers: buildRequestHeaders({ accessToken, organizationId }),
      cache: "no-store",
    }
  )

  // The API generates the .xlsx per request; a JSON answer is a failure, with its message.
  if (!response.ok || response.headers.get("Content-Type")?.includes("json")) {
    await readJsonResponse(response)
    throw new Error("The material template was returned without a file.")
  }

  return response.blob()
}

type MaterialUploadArgs = {
  apiUrl: string
  accessToken: string
  file: File
  organizationId?: string
}

function isUploadReport(data: unknown): data is MaterialUploadReport {
  return typeof data === "object" && data !== null && "missing" in data && Array.isArray(data.missing) && "errors" in data && Array.isArray(data.errors)
}

/** Step 1 (verify) or step 2 (save): the same file, a different route. */
async function sendMaterialUpload<T>(path: string, { apiUrl, accessToken, file, organizationId }: MaterialUploadArgs) {
  const body = new FormData()
  body.append("file", file)

  const response = await fetch(buildApiUrl(apiUrl, path), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    body,
  })

  if (response.status === 400 || response.status === 403) {
    const failure = (await response.clone().json().catch(() => null)) as ApiResponse | null
    const data = failure?.data

    if (response.status === 400 && isUploadReport(data)) {
      throw new MaterialUploadReportError(failure?.message || "The file has problems.", data)
    }

    // The API's OrganizationAdminFilter says so; any other 403 is an ordinary error.
    if (response.status === 403 && typeof data === "object" && data !== null && "organizationAdminRequired" in data) {
      throw new MaterialUploadForbiddenError(failure?.message || "Only an organization admin can save an uploaded file.")
    }
  }

  const payload = await readJsonResponse<T>(response)

  if (!payload.data) {
    throw new Error("The material upload completed without a summary.")
  }

  return payload.data
}

/** Step 1: checks every row of the file and saves nothing. */
export function verifyMaterialUpload(args: MaterialUploadArgs) {
  return sendMaterialUpload<MaterialUploadVerified>("/api/v1/material/upload/verify", args)
}

/** Step 2 (organization admins only): the API checks the file again, then saves every row or none. */
export function saveMaterialUpload(args: MaterialUploadArgs) {
  return sendMaterialUpload<MaterialUploadSaved>("/api/v1/material/upload", args)
}

export async function softDeleteMaterial({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/material/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreMaterial({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/material/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteMaterial({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/material/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
