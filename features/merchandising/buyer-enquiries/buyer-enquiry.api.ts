// O2S calls of the Buyer Enquiries screen: O2S routes (/api/v1/{organizationId}/merchandising/buyer-enquiry/...) through
// GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). Organization-wide (not factory-based).

import { request, selectOptions, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { BuyerEnquiryCloseBody, BuyerEnquiryFilterValues, BuyerEnquiryRecord } from "./buyer-enquiry.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { downloadAttachment, loadBuyerOptions, loadStyleOptions, saveBlob, uploadFile } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadCurrencyCodeOptions } from "@/features/merchandising/payments/payment.api"

const ROOT = "/merchandising/buyer-enquiry"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchBuyerEnquiries(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: BuyerEnquiryFilterValues; deletedOnly?: boolean },
) {
  return request<Page<BuyerEnquiryRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      isOverdue: params.filters.isOverdue ? true : undefined,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted buyer enquiries." : "Unable to load buyer enquiries.",
  })
}

export const fetchBuyerEnquiry = (ctx: ApiContext, id: string) =>
  request<BuyerEnquiryRecord>(ctx, at(id), { fallback: "Unable to load the buyer enquiry." })

export async function createBuyerEnquiry(ctx: ApiContext, body: unknown) {
  const created = await request<BuyerEnquiryRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the buyer enquiry." })
  if (!created?.id) throw new Error("The buyer enquiry was saved, but the API did not return it.")
  return created
}

export const updateBuyerEnquiry = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the buyer enquiry." })

export const deleteBuyerEnquiry = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the buyer enquiry." })

export const restoreBuyerEnquiry = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the buyer enquiry." })

export const permanentlyDeleteBuyerEnquiry = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the buyer enquiry permanently." })

/** The status steps; each answers the enquiry as it now is. */
export const loseBuyerEnquiry = (ctx: ApiContext, id: string, body: BuyerEnquiryCloseBody) =>
  request<BuyerEnquiryRecord>(ctx, at(id, "/lost"), { method: "PUT", body, fallback: "Unable to mark the enquiry lost." })

export const cancelBuyerEnquiry = (ctx: ApiContext, id: string, body: BuyerEnquiryCloseBody) =>
  request<BuyerEnquiryRecord>(ctx, at(id, "/cancel"), { method: "PUT", body, fallback: "Unable to cancel the enquiry." })

export const reopenBuyerEnquiry = (ctx: ApiContext, id: string) =>
  request<BuyerEnquiryRecord>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the enquiry." })

/** The organization's active seasons (SS26, AW26 ...). */
export const loadSeasonOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/merchandising/season", (r) => String(r.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })
