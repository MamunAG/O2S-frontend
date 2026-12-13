// O2S calls of the Price Quotations screen: O2S routes (/api/v1/{organizationId}/merchandising/price-quotation/...) through
// GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). Organization-wide (not factory-based).

import { request, type ApiContext, type LoadParams, type Page, type Query } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type {
  CostingOption,
  PriceQuotationFilterValues,
  PriceQuotationRecord,
  QuotationCounterBody,
  QuotationDecisionBody,
  QuotationOfferBody,
} from "./price-quotation.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadBuyerOptions, loadStyleOptions } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadCurrencyCodeOptions } from "@/features/merchandising/payments/payment.api"
export { loadDeliveryTermOptions, loadPaymentTermOptions } from "@/features/merchandising/work-orders/work-order.api"

const ROOT = "/merchandising/price-quotation"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchPriceQuotations(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: PriceQuotationFilterValues; deletedOnly?: boolean },
) {
  return request<Page<PriceQuotationRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      isExpired: params.filters.isExpired ? true : undefined,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted price quotations." : "Unable to load price quotations.",
  })
}

export const fetchPriceQuotation = (ctx: ApiContext, id: string) =>
  request<PriceQuotationRecord>(ctx, at(id), { fallback: "Unable to load the price quotation." })

export async function createPriceQuotation(ctx: ApiContext, body: unknown) {
  const created = await request<PriceQuotationRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the price quotation." })
  if (!created?.id) throw new Error("The price quotation was saved, but the API did not return it.")
  return created
}

export const updatePriceQuotation = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the price quotation." })

export const deletePriceQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the price quotation." })

export const restorePriceQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the price quotation." })

export const permanentlyDeletePriceQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the price quotation permanently." })

// ---------- the negotiation; each answers the quotation as it now is ----------

export const sendPriceQuotation = (ctx: ApiContext, id: string, body: QuotationDecisionBody) =>
  request<PriceQuotationRecord>(ctx, at(id, "/send"), { method: "PUT", body, fallback: "Unable to send the quotation." })

export const counterPriceQuotation = (ctx: ApiContext, id: string, body: QuotationCounterBody) =>
  request<PriceQuotationRecord>(ctx, at(id, "/counter"), { method: "PUT", body, fallback: "Unable to record the buyer's counter." })

export const addPriceQuotationRound = (ctx: ApiContext, id: string, body: QuotationOfferBody) =>
  request<PriceQuotationRecord>(ctx, at(id, "/rounds"), { method: "POST", body, fallback: "Unable to make the new offer." })

export const deletePriceQuotationRound = (ctx: ApiContext, id: string, roundId: string) =>
  request<PriceQuotationRecord>(ctx, at(id, `/rounds/${encodeURIComponent(roundId)}`), { method: "DELETE", fallback: "Unable to take the round back." })

export const clearPriceQuotationCounter = (ctx: ApiContext, id: string, roundId: string) =>
  request<PriceQuotationRecord>(ctx, at(id, `/rounds/${encodeURIComponent(roundId)}/counter`), {
    method: "DELETE",
    fallback: "Unable to take the counter back.",
  })

export const acceptPriceQuotation = (ctx: ApiContext, id: string, body: QuotationDecisionBody) =>
  request<PriceQuotationRecord>(ctx, at(id, "/accept"), { method: "PUT", body, fallback: "Unable to accept the quotation." })

export const rejectPriceQuotation = (ctx: ApiContext, id: string, body: QuotationDecisionBody) =>
  request<PriceQuotationRecord>(ctx, at(id, "/reject"), { method: "PUT", body, fallback: "Unable to reject the quotation." })

export const reopenPriceQuotation = (ctx: ApiContext, id: string) =>
  request<PriceQuotationRecord>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the quotation." })

// ---------- pickers ----------

type PickerRow = { id: string; name?: string | null; description?: string | null; costPrice?: number | null }

async function pickerOptions(ctx: ApiContext, path: string, query: Query) {
  const page = await request<Page<PickerRow>>(ctx, `${ROOT}/${path}`, { query })
  return {
    items: (page?.items ?? []).map(
      (row): CostingOption & { description?: string } => ({
        value: String(row.id),
        label: String(row.name ?? ""),
        description: row.description ?? undefined,
        costPrice: row.costPrice ?? null,
      }),
    ),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** The buyer's enquiries that are not lost or cancelled. */
export const loadEnquiryOptions = (ctx: ApiContext, p: LoadParams, buyerId: string) =>
  pickerOptions(ctx, "enquiry-options", { buyerId, enquiryNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The style's GMT costings, each with its FOB per piece (`costPrice`). */
export const loadCostingOptions = (ctx: ApiContext, p: LoadParams, styleId: string) =>
  pickerOptions(ctx, "costing-options", { styleId, costName: p.query, pageNumber: p.page, pageSize: p.limit })

/** A new quotation made from an enquiry (nothing saved): a line per enquiry line, each style's latest costing as cost. */
export const fetchQuotationFromEnquiry = (ctx: ApiContext, enquiryId: string) =>
  request<PriceQuotationRecord>(ctx, `${ROOT}/from-enquiry`, { query: { enquiryId }, fallback: "Unable to make a quotation from the enquiry." })
