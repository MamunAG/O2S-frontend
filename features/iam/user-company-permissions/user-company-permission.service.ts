import type {
  ApiResponse,
  MyCompaniesRecord,
  PaginatedResponse,
  UserCompanyAccessRecord,
  UserCompanyFilterValues,
  UserCompanySummaryRecord,
} from "./user-company-permission.types"

type RequestContext = {
  apiUrl: string
  accessToken: string
  organizationId?: string
}

function buildApiUrl(apiUrl: string, path: string) {
  return new URL(path, apiUrl)
}

function buildRequestHeaders({ accessToken, organizationId, contentType }: { accessToken: string; organizationId?: string; contentType?: string }) {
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
    throw new Error(payload?.message || "You do not have permission to manage company access.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the company access request right now.")
  }

  return payload
}

export async function fetchUserCompanySummaries({
  apiUrl,
  accessToken,
  organizationId,
  page,
  limit,
  filters,
}: RequestContext & { page: number; limit: number; filters: UserCompanyFilterValues }): Promise<PaginatedResponse<UserCompanySummaryRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/user-company-permission")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  if (filters.search.trim()) url.searchParams.set("search", filters.search.trim())
  if (filters.isActive.trim()) url.searchParams.set("isActive", filters.isActive.trim())

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })
  const payload = await readJsonResponse<PaginatedResponse<UserCompanySummaryRecord>>(response)

  if (!payload.data || !Array.isArray(payload.data.items)) {
    throw new Error("The user list was returned without data.")
  }

  return payload.data
}

export async function fetchUserCompanyAccess({
  apiUrl,
  accessToken,
  organizationId,
  userId,
}: RequestContext & { userId: string }): Promise<UserCompanyAccessRecord> {
  const url = buildApiUrl(apiUrl, `/api/v1/user-company-permission/${encodeURIComponent(userId)}`)
  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })
  const payload = await readJsonResponse<UserCompanyAccessRecord>(response)

  if (!payload.data || !Array.isArray(payload.data.companies)) {
    throw new Error("The company list was returned without data.")
  }

  return payload.data
}

/** Saves the user's full list of companies (empty = no company). */
export async function saveUserCompanyAccess({
  apiUrl,
  accessToken,
  organizationId,
  userId,
  companyIds,
}: RequestContext & { userId: string; companyIds: string[] }): Promise<UserCompanyAccessRecord> {
  const url = buildApiUrl(apiUrl, `/api/v1/user-company-permission/${encodeURIComponent(userId)}`)
  const response = await fetch(url, {
    method: "PUT",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify({ companyIds }),
  })
  const payload = await readJsonResponse<UserCompanyAccessRecord>(response)

  if (!payload.data) {
    throw new Error("The saved company access was returned without data.")
  }

  return payload.data
}

/** The caller's own companies in the selected organization (no menu permission needed). */
export async function fetchMyCompanies({ apiUrl, accessToken, organizationId }: RequestContext): Promise<MyCompaniesRecord> {
  const url = buildApiUrl(apiUrl, "/api/v1/user-company-permission/mine")
  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })
  const payload = await readJsonResponse<MyCompaniesRecord>(response)

  if (!payload.data || !Array.isArray(payload.data.companies)) {
    throw new Error("Your companies were returned without data.")
  }

  return payload.data
}

/** Saves the caller's default company (selected on their next login). Returns their companies again. */
export async function saveMyDefaultCompany({
  apiUrl,
  accessToken,
  organizationId,
  companyId,
}: RequestContext & { companyId: string }): Promise<MyCompaniesRecord> {
  const url = buildApiUrl(apiUrl, "/api/v1/user-company-permission/mine/default")
  const response = await fetch(url, {
    method: "PUT",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify({ companyId }),
  })
  const payload = await readJsonResponse<MyCompaniesRecord>(response)

  if (!payload.data || !Array.isArray(payload.data.companies)) {
    throw new Error("The default company was saved without data.")
  }

  return payload.data
}

/** Asks the organization's admins for companies: they get a notification and an email. Returns how many were told. */
export async function requestCompanyPermission({
  apiUrl,
  accessToken,
  organizationId,
  message,
}: RequestContext & { message: string }): Promise<number> {
  const url = buildApiUrl(apiUrl, "/api/v1/user-company-permission/request")
  const response = await fetch(url, {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId, contentType: "application/json" }),
    body: JSON.stringify({ message: message.trim() || null }),
  })
  const payload = await readJsonResponse<{ sentTo: number }>(response)
  return payload.data?.sentTo ?? 0
}
