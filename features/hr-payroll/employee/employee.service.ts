import { requireSelectedOrganizationId } from "@/lib/organization-selection"

import type {
  ApiResponse,
  EmployeeFilterValues,
  EmployeeFormValues,
  EmployeeRecord,
  EmployeeUploadReport,
  EmployeeUploadSaved,
  EmployeeUploadVerified,
  PaginatedResponse,
} from "./employee.types"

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

/** The uploaded file has problems (400): nothing was saved. */
export class EmployeeUploadReportError extends Error {
  constructor(
    message: string,
    readonly report: EmployeeUploadReport,
  ) {
    super(message)
  }
}

/** The file is valid, but only an organization admin can save it (403 on save). */
export class EmployeeUploadForbiddenError extends Error {}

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

function buildHrRequestHeaders({
  accessToken,
  organizationId,
  contentType,
}: {
  accessToken: string
  organizationId: string
  contentType?: string
}) {
  const selectedOrganizationId = requireSelectedOrganizationId(organizationId)

  return buildRequestHeaders({
    accessToken,
    organizationId: selectedOrganizationId,
    contentType,
  })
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
    throw new Error(
      payload?.message || "You do not have permission to complete this employee action.",
    )
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the employee request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<EmployeeFilterValues>) {
  if (filters.employeeCode?.trim()) url.searchParams.set("employeeCode", filters.employeeCode.trim())
  if (filters.employeeName?.trim()) url.searchParams.set("employeeName", filters.employeeName.trim())
  if (filters.designationId?.trim()) url.searchParams.set("designationId", filters.designationId.trim())
  if (filters.departmentId?.trim()) url.searchParams.set("departmentId", filters.departmentId.trim())
  if (filters.gender?.trim()) url.searchParams.set("gender", filters.gender.trim())
  if (filters.isActive?.trim()) url.searchParams.set("isActive", filters.isActive.trim())
  if (filters.hasUser?.trim()) url.searchParams.set("hasUser", filters.hasUser.trim())
}

/** null (not undefined, which the update's merge would drop and keep the old value) so a cleared field is cleared (R7). */
function optionalString(value: string) {
  return value.trim() || null
}

function buildEmployeePayload(payload: EmployeeFormValues) {
  return {
    companyId: payload.companyId.trim(),
    imageId: (payload.imageId ? String(payload.imageId) : null),
    employeeCode: payload.employeeCode.trim(),
    employeeName: payload.employeeName.trim(),
    designationId: optionalString(payload.designationId),
    departmentId: optionalString(payload.departmentId),
    phoneNo: optionalString(payload.phoneNo),
    email: optionalString(payload.email),
    gender: optionalString(payload.gender),
    joiningDate: optionalString(payload.joiningDate),
    nidNo: optionalString(payload.nidNo),
    address: optionalString(payload.address),
    remarks: optionalString(payload.remarks),
    employmentTypeId: optionalString(payload.employmentTypeId),
    gradeId: optionalString(payload.gradeId),
    payGroupId: optionalString(payload.payGroupId),
    workLocationId: optionalString(payload.workLocationId),
    supervisorId: optionalString(payload.supervisorId),
    // null (not undefined) so clearing the picker unlinks the login (R7)
    userId: payload.userId.trim() || null,
    dateOfBirth: optionalString(payload.dateOfBirth),
    maritalStatus: optionalString(payload.maritalStatus),
    taxStatus: optionalString(payload.taxStatus),
    taxIdentifier: optionalString(payload.taxIdentifier),
    bankDetails: optionalString(payload.bankDetails),
    emergencyContact: optionalString(payload.emergencyContact),
    probationEndDate: optionalString(payload.probationEndDate),
    confirmationDate: optionalString(payload.confirmationDate),
    contractEndDate: optionalString(payload.contractEndDate),
    separationDate: optionalString(payload.separationDate),
    profile: payload.profile,
    isActive: payload.isActive,
  }
}

export async function fetchEmployees({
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
  filters: Partial<EmployeeFilterValues>
  deletedOnly?: boolean
  organizationId: string
}): Promise<PaginatedResponse<EmployeeRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/hr/employee")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))

  if (deletedOnly) url.searchParams.set("deletedOnly", "true")
  appendFilterParams(url, filters)

  const response = await fetch(url, {
    method: "GET",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<EmployeeRecord>>(response)
  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The employee list was returned without pagination data.")
  }

  return payload.data
}

type UserPickerPage = {
  items?: { id: string; name: string; description?: string | null }[]
  meta?: { page: number; totalPages: number }
}

/**
 * The form's login user picker: the organization's active users not linked to another employee (`employeeId` = the
 * employee being edited, whose own login is offered again). Label = the full name (else the login), with
 * "login · email" after it.
 */
export async function fetchEmployeeUserOptions({
  apiUrl,
  accessToken,
  organizationId,
  query,
  page,
  limit,
  employeeId,
}: {
  apiUrl: string
  accessToken: string
  organizationId: string
  query: string
  page: number
  limit: number
  employeeId?: string | null
}) {
  const url = buildApiUrl(apiUrl, "/api/v1/hr/employee/user-options")
  if (query.trim()) url.searchParams.set("name", query.trim())
  if (employeeId) url.searchParams.set("employeeId", employeeId)
  url.searchParams.set("pageNumber", String(page))
  url.searchParams.set("pageSize", String(limit))

  const response = await fetch(url, {
    method: "GET",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<UserPickerPage>(response)
  const data = payload.data
  return {
    items: (data?.items ?? []).map((row) => ({
      value: String(row.id),
      label: row.description?.trim() ? `${row.name} - ${row.description.trim()}` : String(row.name ?? ""),
    })),
    hasNextPage: Boolean(data?.meta ? data.meta.page < data.meta.totalPages : false),
  }
}

export async function uploadEmployeeImageFile({
  apiUrl,
  accessToken,
  organizationId,
  file,
}: {
  apiUrl: string
  accessToken: string
  organizationId: string
  file: File
}): Promise<BackendFileRecord> {
  const formData = new FormData()
  formData.append("file", file)

  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/files/upload"), {
    method: "POST",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
    body: formData,
  })

  let payload: ApiResponse<BackendFileRecord> | null = null

  try {
    payload = (await response.json()) as ApiResponse<BackendFileRecord>
  } catch {
    payload = null
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error("Your session expired. Please sign in again.")
  }

  if (response.status === 413) {
    throw new Error("The selected image is too large. Please choose a smaller image.")
  }

  if (
    payload?.message?.toLowerCase().includes("file too large") ||
    payload?.message?.toLowerCase().includes("payload too large") ||
    payload?.message?.includes("LIMIT_FILE_SIZE")
  ) {
    throw new Error("The selected image is too large. Please choose a smaller image.")
  }

  if (!response.ok || !payload?.success || !payload.data) {
    throw new Error(payload?.message || "Unable to save the uploaded image right now.")
  }

  return payload.data
}

export async function fetchEmployee({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId: string
}): Promise<EmployeeRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/hr/employee/${id}`), {
    method: "GET",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<EmployeeRecord>(response)
  if (!payload.data) {
    throw new Error("The employee record was returned without data.")
  }

  return payload.data
}

export async function createEmployee({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: EmployeeFormValues
  organizationId: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/hr/employee"), {
    method: "POST",
    headers: buildHrRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildEmployeePayload(payload)),
  })

  const payloadData = await readJsonResponse<EmployeeRecord>(response)
  if (!payloadData.data) {
    throw new Error("The employee was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function downloadEmployeeUploadTemplate({
  apiUrl,
  accessToken,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  organizationId: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/hr/employee/template/upload"), {
    method: "GET",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  // The API generates the .xlsx per request; a JSON answer is a failure, with its message.
  if (!response.ok || response.headers.get("Content-Type")?.includes("json")) {
    await readJsonResponse(response)
    throw new Error("The employee template was returned without a file.")
  }

  return response.blob()
}

type EmployeeUploadArgs = {
  apiUrl: string
  accessToken: string
  file: File
  organizationId: string
  updateExisting: boolean
}

function isUploadReport(data: unknown): data is EmployeeUploadReport {
  return typeof data === "object" && data !== null && "missing" in data && Array.isArray(data.missing) && "errors" in data && Array.isArray(data.errors)
}

/** Step 1 (verify) or step 2 (save): the same file, a different route. */
async function sendEmployeeUpload<T>(path: string, { apiUrl, accessToken, file, organizationId, updateExisting }: EmployeeUploadArgs) {
  const body = new FormData()
  body.append("file", file)

  const url = buildApiUrl(apiUrl, path)
  if (updateExisting) url.searchParams.set("updateExisting", "true")

  const response = await fetch(url, {
    method: "POST",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
    body,
  })

  if (response.status === 400 || response.status === 403) {
    const failure = (await response.clone().json().catch(() => null)) as ApiResponse | null
    const data = failure?.data

    if (response.status === 400 && isUploadReport(data)) {
      throw new EmployeeUploadReportError(failure?.message || "The file has problems.", data)
    }

    // The API's OrganizationAdminFilter says so; any other 403 is an ordinary error.
    if (response.status === 403 && typeof data === "object" && data !== null && "organizationAdminRequired" in data) {
      throw new EmployeeUploadForbiddenError(failure?.message || "Only an organization admin can save an uploaded file.")
    }
  }

  const payload = await readJsonResponse<T>(response)

  if (!payload.data) {
    throw new Error("The employee upload completed without a summary.")
  }

  return payload.data
}

/** Step 1: checks every row of the file and saves nothing. */
export function verifyEmployeeUpload(args: EmployeeUploadArgs) {
  return sendEmployeeUpload<EmployeeUploadVerified>("/api/v1/hr/employee/upload/verify", args)
}

/** Step 2 (organization admins only): the API checks the file again, then saves every row or none. */
export function saveEmployeeUpload(args: EmployeeUploadArgs) {
  return sendEmployeeUpload<EmployeeUploadSaved>("/api/v1/hr/employee/upload", args)
}

export async function updateEmployee({
  apiUrl,
  accessToken,
  id,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: EmployeeFormValues
  organizationId: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/hr/employee/${id}`), {
    method: "PATCH",
    headers: buildHrRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildEmployeePayload(payload)),
  })

  const payloadData = await readJsonResponse<EmployeeRecord>(response)
  if (!payloadData.data) {
    throw new Error("The employee was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

export async function softDeleteEmployee({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/hr/employee/${id}`), {
    method: "DELETE",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreEmployee({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/hr/employee/${id}/restore`), {
    method: "POST",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteEmployee({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/hr/employee/${id}/permanent`), {
    method: "DELETE",
    headers: buildHrRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
