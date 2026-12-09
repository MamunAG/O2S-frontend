// O2S calls of the Packing Lists screen: O2S routes (/api/v1/{organizationId}/merchandising/packing-list/...) through GMT
// costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). The adapter adds the top bar's factory (x-factory-id): the list shows that factory's lists.

import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { downloadPaperFile, loadShipmentPaperOptions } from "@/features/merchandising/shipments/shipment-papers.api"

import type { PackingListFilterValues, PackingListRecord } from "./packing-list.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadBuyerOptions, loadStyleOptions, saveBlob } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { fileSafe } from "@/features/merchandising/shipments/shipment-papers.api"

const ROOT = "/merchandising/packing-list"

export function fetchPackingLists(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: PackingListFilterValues; deletedOnly?: boolean },
) {
  return request<Page<PackingListRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted packing lists." : "Unable to load packing lists.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchPackingList = (ctx: ApiContext, id: string) =>
  request<PackingListRecord>(ctx, at(id), { fallback: "Unable to load the packing list." })

/** A new packing list of the shipment (nothing saved): the shipment's details and lines. */
export const fetchPackingListFromShipment = (ctx: ApiContext, shipmentId: string) =>
  request<PackingListRecord>(ctx, `${ROOT}/from-shipment`, {
    query: { shipmentId },
    fallback: "Unable to load the shipment.",
  })

export async function createPackingList(ctx: ApiContext, body: unknown) {
  const created = await request<PackingListRecord>(ctx, `${ROOT}/`, {
    method: "POST",
    body,
    fallback: "Unable to save the packing list.",
  })
  if (!created?.id) throw new Error("The packing list was saved, but the API did not return it.")
  return created
}

export const updatePackingList = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the packing list." })

export const deletePackingList = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the packing list." })

export const restorePackingList = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the packing list." })

export const permanentlyDeletePackingList = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the packing list permanently." })

export const downloadPackingList = (ctx: ApiContext, id: string, kind: "pdf" | "excel") =>
  downloadPaperFile(ctx, ROOT, id, kind, kind === "pdf" ? "The packing list PDF could not be made." : "The packing list could not be exported.")

/** The new packing list's Shipment: the selected factory's shipments without one. */
export const loadPackingShipmentOptions = (ctx: ApiContext, p: LoadParams) => loadShipmentPaperOptions(ctx, ROOT, p)
