import type {
  ApiResponse,
  SpecialTreatmentFilterValues,
  SpecialTreatmentFormValues,
  SpecialTreatmentRecord,
  PaginatedResponse,
} from "./special-treatment.types"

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
    throw new Error(payload?.message || "You do not have permission to complete this special treatment action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the special treatment request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<SpecialTreatmentFilterValues>) {
  const code = filters.code?.trim() ?? ""
  const treatment = filters.treatment?.trim() ?? ""
  const isActive = filters.isActive?.trim() ?? ""

  if (code) url.searchParams.set("code", code)
  if (treatment) url.searchParams.set("treatment", treatment)
  if (isActive) url.searchParams.set("isActive", isActive)
}

function buildSpecialTreatmentPayload({ code, treatment, sortOrder, isActive }: SpecialTreatmentFormValues) {
  return {
    code: code.trim() || null,
    treatment: treatment.trim(),
    sortOrder: Number(sortOrder.trim() || "0"),
    isActive,
  }
}

export async function fetchSpecialTreatments({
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
  filters: Partial<SpecialTreatmentFilterValues>
}): Promise<PaginatedResponse<SpecialTreatmentRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/special-treatment")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<SpecialTreatmentRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The special treatment list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchSpecialTreatment({
  apiUrl,
  accessToken,
  organizationId,
  id,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  id: string
}): Promise<SpecialTreatmentRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/special-treatment/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<SpecialTreatmentRecord>(response)

  if (!payload.data) {
    throw new Error("The special treatment record was returned without data.")
  }

  return payload.data
}

export async function createSpecialTreatment({
  apiUrl,
  accessToken,
  organizationId,
  payload,
}: {
  apiUrl: string
  accessToken: string
  organizationId?: string
  payload: SpecialTreatmentFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/special-treatment"), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildSpecialTreatmentPayload(payload)),
  })

  const payloadData = await readJsonResponse<SpecialTreatmentRecord>(response)

  if (!payloadData.data?.id) {
    throw new Error("The special treatment was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateSpecialTreatment({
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
  payload: SpecialTreatmentFormValues
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/special-treatment/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify(buildSpecialTreatmentPayload(payload)),
  })

  await readJsonResponse<SpecialTreatmentRecord>(response)
}

/** The API has no soft delete for special treatments: this removes the row (refused while a GMT budget uses it). */
export async function deleteSpecialTreatment({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/special-treatment/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
