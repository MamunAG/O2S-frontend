// O2S calls of the Factory Quotations screen: O2S routes (/api/v1/{organizationId}/merchandising/factory-quotation/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta }). Organization-wide (not factory-based).

import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { pickerOptions } from "@/features/merchandising/export-lcs/export-lc.api"

import type {
  FactoryQuotationCancelBody,
  FactoryQuotationFilterValues,
  FactoryQuotationRecord,
  FactoryQuotationSelectBody,
  VendorSummary,
} from "./factory-quotation.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  downloadAttachment,
  loadBuyerOptions,
  loadStyleOptions,
  loadSupplierOptions,
  saveBlob,
  uploadFile,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadCurrencyCodeOptions } from "@/features/merchandising/payments/payment.api"

const ROOT = "/merchandising/factory-quotation"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchFactoryQuotations(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: FactoryQuotationFilterValues; deletedOnly?: boolean },
) {
  return request<Page<FactoryQuotationRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      isOverdue: params.filters.isOverdue ? true : undefined,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted factory quotations." : "Unable to load factory quotations.",
  })
}

export const fetchFactoryQuotation = (ctx: ApiContext, id: string) =>
  request<FactoryQuotationRecord>(ctx, at(id), { fallback: "Unable to load the factory quotation." })

export async function createFactoryQuotation(ctx: ApiContext, body: unknown) {
  const created = await request<FactoryQuotationRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the factory quotation." })
  if (!created?.id) throw new Error("The factory quotation was saved, but the API did not return it.")
  return created
}

export const updateFactoryQuotation = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the factory quotation." })

export const deleteFactoryQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the factory quotation." })

export const restoreFactoryQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the factory quotation." })

export const permanentlyDeleteFactoryQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the factory quotation permanently." })

/** The status steps; each answers the quotation as it now is. */
export const selectFactoryOffer = (ctx: ApiContext, id: string, body: FactoryQuotationSelectBody) =>
  request<FactoryQuotationRecord>(ctx, at(id, "/select"), { method: "PUT", body, fallback: "Unable to select the offer." })

export const cancelFactoryQuotation = (ctx: ApiContext, id: string, body: FactoryQuotationCancelBody) =>
  request<FactoryQuotationRecord>(ctx, at(id, "/cancel"), { method: "PUT", body, fallback: "Unable to cancel the quotation." })

export const reopenFactoryQuotation = (ctx: ApiContext, id: string) =>
  request<FactoryQuotationRecord>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the quotation." })

/** The buyer's jobs with a line of the style. */
export const loadQuotationJobOptions = (ctx: ApiContext, p: LoadParams, buyerId: string, styleId: string) =>
  pickerOptions(ctx, `${ROOT}/job-options`, { buyerId, styleId, jobNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The job's pieces of the style and their earliest delivery. */
export const fetchQuotationOrderQuantity = (ctx: ApiContext, jobId: string, styleId: string) =>
  request<{ quantity: number; deliveryDate?: string | null }>(ctx, `${ROOT}/order-quantity`, {
    query: { jobId, styleId },
    fallback: "Unable to read the job's quantity.",
  })

/** The factory's vendor profile (null when it has none). */
export const fetchVendorSummary = (ctx: ApiContext, supplierId: string) =>
  request<VendorSummary | null>(ctx, `${ROOT}/vendor-summary`, { query: { supplierId }, fallback: "Unable to read the vendor profile." })
