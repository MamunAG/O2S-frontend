import type {
    ApiResponse,
    CompanyFilterValues,
    CompanyFormValues,
    CompanyRecord,
    PaginatedResponse,
} from "./company.types"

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
        throw new Error(payload?.message || "You do not have permission to complete this company action.")
    }

    if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || "Unable to complete the company request right now.")
    }

    return payload
}

function appendFilterParams(url: URL, filters: Partial<CompanyFilterValues>) {
    if (filters.name?.trim()) url.searchParams.set("name", filters.name.trim())
    if (filters.displayName?.trim()) url.searchParams.set("displayName", filters.displayName.trim())
    if (filters.isActive?.trim()) url.searchParams.set("isActive", filters.isActive.trim())
}

// null, not undefined: PATCH merges into the stored record and JSON.stringify drops undefined,
// so an emptied field would otherwise keep its old value.
function optionalString(value: string) {
    const trimmedValue = value.trim()
    return trimmedValue || null
}

function buildCompanyPayload(payload: CompanyFormValues) {
    return {
        name: payload.name.trim(),
        displayName: payload.displayName.trim(),
        code: optionalString(payload.code),
        contact: optionalString(payload.contact),
        email: optionalString(payload.email),
        imageId: payload.imageId || null,
        address: optionalString(payload.address),
        remarks: optionalString(payload.remarks),
        isActive: payload.isActive,
    }
}

export async function fetchCompanies({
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
    filters: Partial<CompanyFilterValues>
    deletedOnly?: boolean
    organizationId?: string
}): Promise<PaginatedResponse<CompanyRecord>> {
    const url = buildApiUrl(apiUrl, "/api/v1/company")
    url.searchParams.set("page", String(page))
    url.searchParams.set("limit", String(limit))

    if (deletedOnly) url.searchParams.set("deletedOnly", "true")
    appendFilterParams(url, filters)

    const response = await fetch(url, {
        method: "GET",
        headers: buildRequestHeaders({ accessToken, organizationId }),
        cache: "no-store",
    })

    const payload = await readJsonResponse<PaginatedResponse<CompanyRecord>>(response)

    if (!payload.data?.items || !payload.data?.meta) {
        throw new Error("The company list was returned without pagination data.")
    }

    return payload.data
}

export async function fetchCompany({
    apiUrl,
    accessToken,
    id,
    organizationId,
}: {
    apiUrl: string
    accessToken: string
    id: string
    organizationId?: string
}): Promise<CompanyRecord> {
    const response = await fetch(buildApiUrl(apiUrl, `/api/v1/company/${id}`), {
        method: "GET",
        headers: buildRequestHeaders({ accessToken, organizationId }),
        cache: "no-store",
    })

    const payload = await readJsonResponse<CompanyRecord>(response)

    if (!payload.data) throw new Error("The company record was returned without data.")

    return payload.data
}

export async function createCompany({
    apiUrl,
    accessToken,
    payload,
    organizationId,
}: {
    apiUrl: string
    accessToken: string
    payload: CompanyFormValues
    organizationId?: string
}) {
    const response = await fetch(buildApiUrl(apiUrl, "/api/v1/company"), {
        method: "POST",
        headers: buildRequestHeaders({
            accessToken,
            organizationId,
            contentType: "application/json",
        }),
        body: JSON.stringify(buildCompanyPayload(payload)),
    })

    const payloadData = await readJsonResponse<CompanyRecord>(response)

    if (!payloadData.data) {
        throw new Error("The company was saved, but the created record was not returned.")
    }

    return payloadData.data
}

export async function uploadCompanyImageFile({
    apiUrl,
    accessToken,
    file,
}: {
    apiUrl: string
    accessToken: string
    file: File
}): Promise<BackendFileRecord> {
    const formData = new FormData()
    formData.append("file", file)

    const response = await fetch(buildApiUrl(apiUrl, "/api/v1/files/upload"), {
        method: "POST",
        headers: buildRequestHeaders({ accessToken }),
        body: formData,
    })

    const payload = await readJsonResponse<BackendFileRecord>(response)

    if (!payload.data) {
        throw new Error("The uploaded image was saved, but no file record was returned.")
    }

    return payload.data
}

export async function updateCompany({
    apiUrl,
    accessToken,
    id,
    payload,
    organizationId,
}: {
    apiUrl: string
    accessToken: string
    id: string
    payload: CompanyFormValues
    organizationId?: string
}) {
    const response = await fetch(buildApiUrl(apiUrl, `/api/v1/company/${id}`), {
        method: "PATCH",
        headers: buildRequestHeaders({
            accessToken,
            organizationId,
            contentType: "application/json",
        }),
        body: JSON.stringify(buildCompanyPayload(payload)),
    })

    const payloadData = await readJsonResponse<CompanyRecord>(response)

    if (!payloadData.data) {
        throw new Error("The company was updated, but the updated record was not returned.")
    }

    return payloadData.data
}

export async function softDeleteCompany({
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
    const response = await fetch(buildApiUrl(apiUrl, `/api/v1/company/${id}`), {
        method: "DELETE",
        headers: buildRequestHeaders({ accessToken, organizationId }),
    })

    await readJsonResponse(response)
}

export async function restoreCompany({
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
    const response = await fetch(buildApiUrl(apiUrl, `/api/v1/company/${id}/restore`), {
        method: "POST",
        headers: buildRequestHeaders({ accessToken, organizationId }),
    })

    await readJsonResponse(response)
}

export async function permanentlyDeleteCompany({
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
    const response = await fetch(buildApiUrl(apiUrl, `/api/v1/company/${id}/permanent`), {
        method: "DELETE",
        headers: buildRequestHeaders({ accessToken, organizationId }),
    })

    await readJsonResponse(response)
}
