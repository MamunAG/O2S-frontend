// O2S calls of the Shipments screen: O2S routes (/api/v1/{organizationId}/merchandising/shipment/...) through GMT
// costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). The adapter adds the top bar's factory (x-factory-id): the list shows that factory's shipments.
// Every status route answers the shipment as it now is.

import {
  request,
  selectOptions,
  type ApiContext,
  type LoadParams,
  type Page,
  type Query,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { ShipmentFilterValues, ShipmentPoLine, ShipmentRecord } from "./shipment.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadBuyerOptions, loadStyleOptions } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  loadDeliveryTermOptions,
  loadPortOfLoadingOptions,
  loadShipModeOptions,
} from "@/features/merchandising/work-orders/work-order.api"

const ROOT = "/merchandising/shipment"

export function fetchShipments(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: ShipmentFilterValues; deletedOnly?: boolean },
) {
  return request<Page<ShipmentRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted shipments." : "Unable to load shipments.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchShipment = (ctx: ApiContext, id: string) =>
  request<ShipmentRecord>(ctx, at(id), { fallback: "Unable to load the shipment." })

export async function createShipment(ctx: ApiContext, body: unknown) {
  const created = await request<ShipmentRecord>(ctx, `${ROOT}/`, {
    method: "POST",
    body,
    fallback: "Unable to save the shipment.",
  })
  if (!created?.id) throw new Error("The shipment was saved, but the API did not return it.")
  return created
}

export const updateShipment = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the shipment." })

/** A status step: book, ship (date), arrive (date), cancel (reason), reopen, revert. */
export type ShipmentStep = "book" | "ship" | "arrive" | "cancel" | "reopen" | "revert"

const STEP_FAILED: Record<ShipmentStep, string> = {
  book: "Unable to book the shipment.",
  ship: "Unable to mark the shipment shipped.",
  arrive: "Unable to mark the shipment arrived.",
  cancel: "Unable to cancel the shipment.",
  reopen: "Unable to reopen the shipment.",
  revert: "Unable to take the shipment one step back.",
}

export const changeShipmentStatus = (
  ctx: ApiContext,
  id: string,
  step: ShipmentStep,
  body: { date?: string | null; reason?: string | null } = {},
) => request<ShipmentRecord>(ctx, at(id, `/${step}`), { method: "PUT", body, fallback: STEP_FAILED[step] })

export const deleteShipment = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the shipment." })

export const restoreShipment = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the shipment." })

export const permanentlyDeleteShipment = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), {
    method: "DELETE",
    fallback: "Unable to delete the shipment permanently.",
  })

/**
 * The job's lines with their order, the other live shipments' quantity and the balance; `shipmentId` (the shipment
 * being edited) is left out of the other shipments.
 */
export const fetchPoLines = (
  ctx: ApiContext,
  params: { jobId: string; poId?: string; styleId?: string; shipmentId?: string | null },
) =>
  request<ShipmentPoLine[]>(ctx, `${ROOT}/po-lines`, {
    query: { jobId: params.jobId, poId: params.poId, styleId: params.styleId, shipmentId: params.shipmentId ?? undefined },
    fallback: "Unable to load the job's lines.",
  })

type HeaderOption = { id: string; name: string; description?: string | null }

async function headerOptions(ctx: ApiContext, path: string, query: Query, withDescription: boolean) {
  const page = await request<Page<HeaderOption>>(ctx, `${ROOT}/${path}`, { query })
  return {
    items: (page?.items ?? []).map((row) => ({
      value: String(row.id),
      label: withDescription && row.description?.trim() ? `${row.name} - ${row.description.trim()}` : String(row.name ?? ""),
    })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** The lines picker's Job: the buyer's jobs in the selected factory (with the factory's name). */
export const loadJobOptions = (ctx: ApiContext, p: LoadParams, buyerId: string) =>
  headerOptions(ctx, "job-options", { buyerId, jobNo: p.query, pageNumber: p.page, pageSize: p.limit }, true)

/** The lines picker's PO: the POs of the job's lines. */
export const loadJobPoOptions = (ctx: ApiContext, p: LoadParams, jobId: string) =>
  headerOptions(ctx, "job-po-options", { jobId, poNo: p.query, pageNumber: p.page, pageSize: p.limit }, false)

const nameOptions = (path: string) => (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, `/merchandising/${path}`, (r) => String(r.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadPortOfDischargeOptions = nameOptions("port-of-discharge")
export const loadForwarderOptions = nameOptions("forwarder")
