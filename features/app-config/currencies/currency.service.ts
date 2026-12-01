import type {
  ApiResponse,
  CurrencyExchangeRateRecord,
  CurrencyFilterValues,
  CurrencyFormValues,
  CurrencyRecord,
  PaginatedResponse,
} from "./currency.types"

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
    throw new Error(payload?.message || "You do not have permission to complete this currency action.")
  }

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || "Unable to complete the currency request right now.")
  }

  return payload
}

function appendFilterParams(url: URL, filters: Partial<CurrencyFilterValues>) {
  for (const [key, value] of Object.entries(filters)) {
    const trimmedValue = value?.trim()
    if (trimmedValue) url.searchParams.set(key, trimmedValue)
  }
}

function buildCurrencyPayload(values: CurrencyFormValues) {
  return {
    currencyName: values.currencyName.trim(),
    currencyCode: values.currencyCode.trim().toUpperCase(),
    rate: Number(values.rate),
    symbol: values.symbol.trim(),
    isDefault: values.isDefault,
    isActive: values.isActive,
  }
}

export async function fetchCurrencies({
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
  /** The API has no symbol filter; Order Placement still passes one, and it is ignored. */
  filters: Partial<CurrencyFilterValues> & { symbol?: string }
  deletedOnly?: boolean
  organizationId?: string
}): Promise<PaginatedResponse<CurrencyRecord>> {
  const url = buildApiUrl(apiUrl, "/api/v1/currency")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", String(limit))
  if (deletedOnly) {
    url.searchParams.set("deletedOnly", "true")
  }
  appendFilterParams(url, { currencyName: filters.currencyName, currencyCode: filters.currencyCode })

  const response = await fetch(url, {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<PaginatedResponse<CurrencyRecord>>(response)

  if (!payload.data?.items || !payload.data?.meta) {
    throw new Error("The currency list was returned without pagination data.")
  }

  return payload.data
}

export async function fetchCurrency({
  apiUrl,
  accessToken,
  id,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  organizationId?: string
}): Promise<CurrencyRecord> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/currency/${id}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  const payload = await readJsonResponse<CurrencyRecord>(response)

  if (!payload.data) {
    throw new Error("The currency record was returned without data.")
  }

  return payload.data
}

export async function fetchCurrencyExchangeRateByDate({
  apiUrl,
  accessToken,
  currencyCode,
  currencyDate,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  currencyCode: string
  currencyDate: string
  organizationId?: string
}): Promise<CurrencyExchangeRateRecord | null> {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/currency/exchange-rates/${encodeURIComponent(currencyCode)}/${encodeURIComponent(currencyDate)}`), {
    method: "GET",
    headers: buildRequestHeaders({ accessToken, organizationId }),
    cache: "no-store",
  })

  if (response.status === 404) return null

  const payload = await readJsonResponse<CurrencyExchangeRateRecord>(response)
  return payload.data ?? null
}

export async function createCurrency({
  apiUrl,
  accessToken,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  payload: CurrencyFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, "/api/v1/currency"), {
    method: "POST",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildCurrencyPayload(payload)),
  })

  const payloadData = await readJsonResponse<CurrencyRecord>(response)

  if (!payloadData.data) {
    throw new Error("The currency was saved, but the created record was not returned.")
  }

  return payloadData.data
}

export async function updateCurrency({
  apiUrl,
  accessToken,
  id,
  payload,
  organizationId,
}: {
  apiUrl: string
  accessToken: string
  id: string
  payload: CurrencyFormValues
  organizationId?: string
}) {
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/currency/${id}`), {
    method: "PATCH",
    headers: buildRequestHeaders({
      accessToken,
      organizationId,
      contentType: "application/json",
    }),
    body: JSON.stringify(buildCurrencyPayload(payload)),
  })

  const payloadData = await readJsonResponse<CurrencyRecord>(response)

  if (!payloadData.data) {
    throw new Error("The currency was updated, but the updated record was not returned.")
  }

  return payloadData.data
}

export async function softDeleteCurrency({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/currency/${id}`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function restoreCurrency({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/currency/${id}/restore`), {
    method: "POST",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}

export async function permanentlyDeleteCurrency({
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
  const response = await fetch(buildApiUrl(apiUrl, `/api/v1/currency/${id}/permanent`), {
    method: "DELETE",
    headers: buildRequestHeaders({ accessToken, organizationId }),
  })

  await readJsonResponse(response)
}
