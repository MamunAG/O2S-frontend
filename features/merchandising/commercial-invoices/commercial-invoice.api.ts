// O2S calls of the Commercial Invoices screen: O2S routes (/api/v1/{organizationId}/merchandising/commercial-invoice/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta }). The adapter adds the top bar's factory (x-factory-id): the list shows that factory's invoices.

import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { downloadPaperFile, loadShipmentPaperOptions } from "@/features/merchandising/shipments/shipment-papers.api"

import type { CommercialInvoiceFilterValues, CommercialInvoiceRecord } from "./commercial-invoice.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadBuyerOptions, loadStyleOptions, saveBlob } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { fileSafe } from "@/features/merchandising/shipments/shipment-papers.api"
export { loadCurrencyOptions, loadPaymentTermOptions } from "@/features/merchandising/work-orders/work-order.api"
export { loadInvoiceExportLcOptions } from "@/features/merchandising/export-lcs/export-lc.api"

const ROOT = "/merchandising/commercial-invoice"

export function fetchCommercialInvoices(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: CommercialInvoiceFilterValues; deletedOnly?: boolean },
) {
  return request<Page<CommercialInvoiceRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted commercial invoices." : "Unable to load commercial invoices.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchCommercialInvoice = (ctx: ApiContext, id: string) =>
  request<CommercialInvoiceRecord>(ctx, at(id), { fallback: "Unable to load the commercial invoice." })

/** A new invoice of the shipment (nothing saved): its lines at the default prices, currency and consignee. */
export const fetchCommercialInvoiceFromShipment = (ctx: ApiContext, shipmentId: string) =>
  request<CommercialInvoiceRecord>(ctx, `${ROOT}/from-shipment`, {
    query: { shipmentId },
    fallback: "Unable to load the shipment.",
  })

export async function createCommercialInvoice(ctx: ApiContext, body: unknown) {
  const created = await request<CommercialInvoiceRecord>(ctx, `${ROOT}/`, {
    method: "POST",
    body,
    fallback: "Unable to save the commercial invoice.",
  })
  if (!created?.id) throw new Error("The commercial invoice was saved, but the API did not return it.")
  return created
}

export const updateCommercialInvoice = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the commercial invoice." })

/** Issue (every line priced) or reopen (back to a draft); answers the invoice as it now is. */
export const changeCommercialInvoiceStatus = (ctx: ApiContext, id: string, action: "issue" | "reopen") =>
  request<CommercialInvoiceRecord>(ctx, at(id, `/${action}`), {
    method: "PUT",
    body: {},
    fallback: action === "issue" ? "Unable to issue the commercial invoice." : "Unable to reopen the commercial invoice.",
  })

export const deleteCommercialInvoice = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the commercial invoice." })

export const restoreCommercialInvoice = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the commercial invoice." })

export const permanentlyDeleteCommercialInvoice = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the commercial invoice permanently." })

export const downloadCommercialInvoice = (ctx: ApiContext, id: string, kind: "pdf" | "excel") =>
  downloadPaperFile(ctx, ROOT, id, kind, kind === "pdf" ? "The commercial invoice PDF could not be made." : "The commercial invoice could not be exported.")

/** The new invoice's Shipment: the selected factory's shipments without one. */
export const loadInvoiceShipmentOptions = (ctx: ApiContext, p: LoadParams) => loadShipmentPaperOptions(ctx, ROOT, p)
