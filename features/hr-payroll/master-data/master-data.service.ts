import { requireSelectedOrganizationId } from "@/lib/organization-selection"

import type { MasterDataConfig, MasterDataFormValues, MasterDataRecord, PaginatedMasterData } from "./master-data.types"

type ApiResponse<T> = { success: boolean; message: string; data?: T }

function headers(token: string, organizationId: string) {
  const selectedOrganizationId = requireSelectedOrganizationId(organizationId)
  return { Authorization: `Bearer ${token}`, Accept: "application/json", "x-organization-id": selectedOrganizationId }
}

async function read<T>(response: Response, config: MasterDataConfig) {
  let payload: ApiResponse<T> | null = null
  try { payload = (await response.json()) as ApiResponse<T> } catch { payload = null }
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  if (response.status === 403) throw new Error(payload?.message || `You do not have permission to manage ${config.singular} records.`)
  if (!response.ok || !payload?.success) throw new Error(payload?.message || `Unable to complete the ${config.singular} request.`)
  return payload.data as T
}

function url(apiUrl: string, config: MasterDataConfig, suffix = "") {
  return new URL(`/api/v1/hr/master-data/${config.apiPath}${suffix}`, apiUrl)
}

export async function listMasterData(args: { apiUrl: string; token: string; organizationId: string; config: MasterDataConfig; page: number; limit: number; search: string; isActive: string; deletedOnly?: boolean }) {
  const endpoint = url(args.apiUrl, args.config)
  endpoint.searchParams.set("page", String(args.page)); endpoint.searchParams.set("limit", String(args.limit))
  if (args.search.trim()) endpoint.searchParams.set("search", args.search.trim())
  if (args.isActive) endpoint.searchParams.set("isActive", args.isActive)
  if (args.deletedOnly) endpoint.searchParams.set("deletedOnly", "true")
  return read<PaginatedMasterData>(await fetch(endpoint, { headers: headers(args.token, args.organizationId), cache: "no-store" }), args.config)
}

type SaveArgs = { apiUrl: string; token: string; organizationId: string; config: MasterDataConfig }

export async function createMasterData({ apiUrl, token, organizationId, config, values }: SaveArgs & { values: MasterDataFormValues }) {
  return read<MasterDataRecord>(await fetch(url(apiUrl, config), {
    method: "POST",
    headers: { ...headers(token, organizationId), "Content-Type": "application/json" },
    body: JSON.stringify(values),
  }), config)
}

/** Makes an inactive record active; it keeps its own values. */
export async function activateMasterData({ apiUrl, token, organizationId, config, id }: SaveArgs & { id: string }) {
  await read<unknown>(await fetch(url(apiUrl, config, `/${encodeURIComponent(id)}`), {
    method: "PATCH",
    headers: { ...headers(token, organizationId), "Content-Type": "application/json" },
    body: JSON.stringify({ isActive: true }),
  }), config)
}
