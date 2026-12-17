// O2S calls of the Company Quotations screen: O2S routes (/api/v1/{organizationId}/merchandising/company-quotation/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta }). Organization-wide (not company-based).

import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { pickerOptions } from "@/features/merchandising/export-lcs/export-lc.api"

import type {
  CompanyQuotationCancelBody,
  CompanyQuotationFilterValues,
  CompanyQuotationRecord,
  CompanyQuotationSelectBody,
  VendorSummary,
} from "./company-quotation.types"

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

const ROOT = "/merchandising/company-quotation"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchCompanyQuotations(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: CompanyQuotationFilterValues; deletedOnly?: boolean },
) {
  return request<Page<CompanyQuotationRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      isOverdue: params.filters.isOverdue ? true : undefined,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted company quotations." : "Unable to load company quotations.",
  })
}

export const fetchCompanyQuotation = (ctx: ApiContext, id: string) =>
  request<CompanyQuotationRecord>(ctx, at(id), { fallback: "Unable to load the company quotation." })

export async function createCompanyQuotation(ctx: ApiContext, body: unknown) {
  const created = await request<CompanyQuotationRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the company quotation." })
  if (!created?.id) throw new Error("The company quotation was saved, but the API did not return it.")
  return created
}

export const updateCompanyQuotation = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the company quotation." })

export const deleteCompanyQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the company quotation." })

export const restoreCompanyQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the company quotation." })

export const permanentlyDeleteCompanyQuotation = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the company quotation permanently." })

/** The status steps; each answers the quotation as it now is. */
export const selectCompanyOffer = (ctx: ApiContext, id: string, body: CompanyQuotationSelectBody) =>
  request<CompanyQuotationRecord>(ctx, at(id, "/select"), { method: "PUT", body, fallback: "Unable to select the offer." })

export const cancelCompanyQuotation = (ctx: ApiContext, id: string, body: CompanyQuotationCancelBody) =>
  request<CompanyQuotationRecord>(ctx, at(id, "/cancel"), { method: "PUT", body, fallback: "Unable to cancel the quotation." })

export const reopenCompanyQuotation = (ctx: ApiContext, id: string) =>
  request<CompanyQuotationRecord>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the quotation." })

/** The buyer's jobs with a line of the style. */
export const loadQuotationJobOptions = (ctx: ApiContext, p: LoadParams, buyerId: string, styleId: string) =>
  pickerOptions(ctx, `${ROOT}/job-options`, { buyerId, styleId, jobNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The job's pieces of the style and their earliest delivery. */
export const fetchQuotationOrderQuantity = (ctx: ApiContext, jobId: string, styleId: string) =>
  request<{ quantity: number; deliveryDate?: string | null }>(ctx, `${ROOT}/order-quantity`, {
    query: { jobId, styleId },
    fallback: "Unable to read the job's quantity.",
  })

/** The company's vendor profile (null when it has none). */
export const fetchVendorSummary = (ctx: ApiContext, supplierId: string) =>
  request<VendorSummary | null>(ctx, `${ROOT}/vendor-summary`, { query: { supplierId }, fallback: "Unable to read the vendor profile." })
