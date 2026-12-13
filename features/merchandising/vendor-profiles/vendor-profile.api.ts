// O2S calls of the Vendor Profiles screen: O2S routes (/api/v1/{organizationId}/merchandising/vendor-profile/...) through
// GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). Organization-wide (not factory-based).

import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { pickerOptions } from "@/features/merchandising/export-lcs/export-lc.api"

import type { VendorProfileFilterValues, VendorProfileRecord } from "./vendor-profile.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { downloadAttachment, loadBuyerOptions, saveBlob, uploadFile } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/vendor-profile"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchVendorProfiles(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: VendorProfileFilterValues; deletedOnly?: boolean },
) {
  return request<Page<VendorProfileRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted vendor profiles." : "Unable to load vendor profiles.",
  })
}

export const fetchVendorProfile = (ctx: ApiContext, id: string) =>
  request<VendorProfileRecord>(ctx, at(id), { fallback: "Unable to load the vendor profile." })

export async function createVendorProfile(ctx: ApiContext, body: unknown) {
  const created = await request<VendorProfileRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the vendor profile." })
  if (!created?.id) throw new Error("The vendor profile was saved, but the API did not return it.")
  return created
}

export const updateVendorProfile = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the vendor profile." })

export const deleteVendorProfile = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the vendor profile." })

export const restoreVendorProfile = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the vendor profile." })

export const permanentlyDeleteVendorProfile = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the vendor profile permanently." })

/** A new profile's supplier: the organization's active suppliers that have no profile yet ("name - code"). */
export const loadVendorSupplierOptions = (ctx: ApiContext, p: LoadParams) =>
  pickerOptions(ctx, `${ROOT}/supplier-options`, { name: p.query, pageNumber: p.page, pageSize: p.limit })

/** The certificate names offered while typing: the common ones first, then the organization's own. */
export const fetchCertificateOptions = (ctx: ApiContext, search = "") =>
  request<string[]>(ctx, `${ROOT}/certificate-options`, { query: { search: search || undefined }, fallback: "Unable to load the certificate names." })
