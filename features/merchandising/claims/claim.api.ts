// O2S calls of the Claims screen: O2S routes (/api/v1/{organizationId}/merchandising/claim/...) through GMT costing's
// `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page into
// { items, meta }). Organization-wide (not factory-based).

import { request, type ApiContext, type LoadParams, type Page, type Query } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { ClaimDecisionBody, ClaimFilterValues, ClaimLinkOption, ClaimRecord, ClaimRecoveryBody } from "./claim.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { downloadAttachment, loadBuyerOptions, loadSupplierOptions, saveBlob, uploadFile } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadCurrencyCodeOptions } from "@/features/merchandising/payments/payment.api"

const ROOT = "/merchandising/claim"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchClaims(ctx: ApiContext, params: { page: number; limit: number; filters: ClaimFilterValues; deletedOnly?: boolean }) {
  return request<Page<ClaimRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      outstandingOnly: params.filters.outstandingOnly ? true : undefined,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted claims." : "Unable to load claims.",
  })
}

export const fetchClaim = (ctx: ApiContext, id: string) => request<ClaimRecord>(ctx, at(id), { fallback: "Unable to load the claim." })

export async function createClaim(ctx: ApiContext, body: unknown) {
  const created = await request<ClaimRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the claim." })
  if (!created?.id) throw new Error("The claim was saved, but the API did not return it.")
  return created
}

export const updateClaim = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the claim." })

export const deleteClaim = (ctx: ApiContext, id: string) => request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the claim." })

export const restoreClaim = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the claim." })

export const permanentlyDeleteClaim = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the claim permanently." })

/** The status steps; each answers the claim as it now is. */
export const agreeClaim = (ctx: ApiContext, id: string, body: ClaimDecisionBody) =>
  request<ClaimRecord>(ctx, at(id, "/agree"), { method: "PUT", body, fallback: "Unable to agree the claim." })

export const rejectClaim = (ctx: ApiContext, id: string, body: ClaimDecisionBody) =>
  request<ClaimRecord>(ctx, at(id, "/reject"), { method: "PUT", body, fallback: "Unable to reject the claim." })

export const setClaimFactoryShare = (ctx: ApiContext, id: string, body: ClaimDecisionBody) =>
  request<ClaimRecord>(ctx, at(id, "/factory-share"), { method: "PUT", body, fallback: "Unable to change the factory's share." })

export const reopenClaim = (ctx: ApiContext, id: string) =>
  request<ClaimRecord>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the claim." })

/** The recoveries from the factory; each answers the claim as it now is. */
export const addClaimRecovery = (ctx: ApiContext, id: string, body: ClaimRecoveryBody) =>
  request<ClaimRecord>(ctx, at(id, "/recoveries"), { method: "POST", body, fallback: "Unable to save the recovery." })

export const updateClaimRecovery = (ctx: ApiContext, id: string, recoveryId: string, body: ClaimRecoveryBody) =>
  request<ClaimRecord>(ctx, at(id, `/recoveries/${encodeURIComponent(recoveryId)}`), { method: "PUT", body, fallback: "Unable to update the recovery." })

export const deleteClaimRecovery = (ctx: ApiContext, id: string, recoveryId: string) =>
  request<ClaimRecord>(ctx, at(id, `/recoveries/${encodeURIComponent(recoveryId)}`), { method: "DELETE", fallback: "Unable to take the recovery back." })

async function linkOptions(ctx: ApiContext, path: string, query: Query) {
  const page = await request<Page<ClaimLinkOption>>(ctx, `${ROOT}/${path}`, { query })
  return {
    items: (page?.items ?? []).map((row) => ({
      value: String(row.id),
      label: String(row.name ?? ""),
      description: row.description ?? undefined,
      shipmentId: row.shipmentId ?? undefined,
      shipmentNo: row.shipmentNo ?? undefined,
    })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** The buyer's commercial invoices in the currency, newest first (each names its shipment). */
export const loadInvoiceOptions = (ctx: ApiContext, p: LoadParams, buyerId: string, currencyId: string) =>
  linkOptions(ctx, "invoice-options", { buyerId, currencyId, invoiceNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The buyer's shipments that are not cancelled. */
export const loadShipmentOptions = (ctx: ApiContext, p: LoadParams, buyerId: string) =>
  linkOptions(ctx, "shipment-options", { buyerId, shipmentNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The buyer's quality inspections. */
export const loadInspectionOptions = (ctx: ApiContext, p: LoadParams, buyerId: string) =>
  linkOptions(ctx, "inspection-options", { buyerId, inspectionNo: p.query, pageNumber: p.page, pageSize: p.limit })
