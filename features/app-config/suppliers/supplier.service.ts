import {
  SUPPLIER_UPLOAD_MENU_NAME,
  type ApiResponse,
  type SupplierFilterValues,
  type SupplierFormValues,
  type SupplierRecord,
  type SupplierUploadReport,
  type SupplierUploadSaved,
  type SupplierUploadVerified,
  type PaginatedResponse,
} from "./supplier.types"

/** The uploaded file has problems (400): nothing was saved. */
export class SupplierUploadReportError extends Error {
  constructor(
    message: string,
    readonly report: SupplierUploadReport,
  ) {
    super(message)
  }
}

/** The file is valid, but the user has no Create on the upload menu (403 on save). */
export class SupplierUploadForbiddenError extends Error {}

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
    throw new Error(payload?.message || "You do not have permission to complete this supplier action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the supplier request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<SupplierFilterValues>) {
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

function buildSupplierPayload(values: SupplierFormValues) {
  return {
    name: values.name.trim(),
    code: optionalString(values.code),
    contact: optionalString(values.contact),
    email: optionalString(values.email),
    address: optionalString(values.address),
    remarks: optionalString(values.remarks),
    isActive: values.isActive,
  }
}

export async function fetchSuppliers({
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
  filters: Partial<SupplierFilterValues>
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<SupplierRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/supplier")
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

  const payload = await readJsonResponse<PaginatedResponse<SupplierRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The supplier list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchSupplier({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<SupplierRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/supplier/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<SupplierRecord>(response)

  if (!payload.data) {
    throw new Error("The supplier record was returned without data.")
  }

  return payload.data
}

export async function createSupplier({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: SupplierFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/supplier"), {
    method: "POST",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildSupplierPayload(payload)),
  })

  const payloadData = await readJsonResponse<SupplierRecord>(response)

  if (!payloadData.data) {
    throw new Error("The supplier was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function downloadSupplierUploadTemplate({
  apiUrl,
  accessToken,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
}) {
  const response = await fetch(
    buildApiUrl(apiUrl, "/api/v1/supplier/template/upload"),
    {
      method: "GET",
      headers: buildRequestHeaders({ accessToken, organizationId }),
      cache: "no-store",
    }
  )

  // The API generates the .xlsx per request; a JSON answer is a failure, with its message.
  if (!response.ok || response.headers.get("Content-Type")?.includes("json")) {
    await readJsonResponse(response)
    throw new Error("The supplier template was returned without a file.")
  }

  return response.blob()
}

type SupplierUploadArgs = {
  apiUrl: string
  accessToken: string
  file: File
  organizationId?: string
}

function isUploadReport(data: unknown): data is SupplierUploadReport {
  return typeof data === "object" && data !== null && "rowCount" in data && "errors" in data && Array.isArray(data.errors)
}

/** Step 1 (verify) or step 2 (save): the same file, a different route. */
async function sendSupplierUpload<T>(path: string, { apiUrl, accessToken, file, organizationId }: SupplierUploadArgs) {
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
      throw new SupplierUploadReportError(failure?.message || "The file has problems.", data)
    }

    // The API's permission filter names the menu it refused.
    const menu = typeof data === "object" && data !== null && "menu" in data ? data.menu : undefined
    if (response.status === 403 && menu === SUPPLIER_UPLOAD_MENU_NAME) {
      throw new SupplierUploadForbiddenError("You do not have permission to save a supplier upload.")
    }
  }

  const payload = await readJsonResponse<T>(response)

  if (!payload.data) {
    throw new Error("The supplier upload completed without a summary.")
  }

  return payload.data
}

/** Step 1: checks every row of the file and saves nothing. */
export function verifySupplierUpload(args: SupplierUploadArgs) {
  return sendSupplierUpload<SupplierUploadVerified>("/api/v1/supplier/upload/verify", args)
}

/** Step 2: the API checks the file again, then saves every row or none. */
export function saveSupplierUpload(args: SupplierUploadArgs) {
  return sendSupplierUpload<SupplierUploadSaved>("/api/v1/supplier/upload", args)
}

export async function updateSupplier({
  apiUrl,
  accessToken,
  id,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: SupplierFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/supplier/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildSupplierPayload(payload)),
  })

  const payloadData = await readJsonResponse<SupplierRecord>(response)

  if (!payloadData.data) {
    throw new Error("The supplier was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

export async function softDeleteSupplier({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/supplier/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreSupplier({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/supplier/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteSupplier({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/supplier/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
