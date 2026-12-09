// O2S calls of the Proforma Invoices screen: O2S routes (/api/v1/{organizationId}/merchandising/proforma-invoice/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta }). A PI is organization-wide (not factory-based).

import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { pickerOptions } from "@/features/merchandising/export-lcs/export-lc.api"

import type { ProformaInvoiceFilterValues, ProformaInvoiceRecord, ProformaInvoiceWoLine } from "./proforma-invoice.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadSupplierOptions } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  loadDeliveryTermOptions,
  loadPaymentTermOptions,
  loadPortOfLoadingOptions,
  loadShipModeOptions,
} from "@/features/merchandising/work-orders/work-order.api"

const ROOT = "/merchandising/proforma-invoice"

export function fetchProformaInvoices(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: ProformaInvoiceFilterValues; deletedOnly?: boolean },
) {
  const { onBackToBackLc, ...filters } = params.filters
  return request<Page<ProformaInvoiceRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...filters,
      onBackToBackLc: onBackToBackLc || undefined,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted proforma invoices." : "Unable to load proforma invoices.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchProformaInvoice = (ctx: ApiContext, id: string) =>
  request<ProformaInvoiceRecord>(ctx, at(id), { fallback: "Unable to load the proforma invoice." })

export async function createProformaInvoice(ctx: ApiContext, body: unknown) {
  const created = await request<ProformaInvoiceRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the proforma invoice." })
  if (!created?.id) throw new Error("The proforma invoice was saved, but the API did not return it.")
  return created
}

export const updateProformaInvoice = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the proforma invoice." })

export const deleteProformaInvoice = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the proforma invoice." })

export const restoreProformaInvoice = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the proforma invoice." })

export const permanentlyDeleteProformaInvoice = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the proforma invoice permanently." })

/** The Add work order lines picker: the supplier's issued / acknowledged work orders. */
export const loadPiWorkOrderOptions = (ctx: ApiContext, p: LoadParams, supplierId: string) =>
  pickerOptions(ctx, `${ROOT}/work-order-options`, { supplierId, woNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The work order's lines with what other live PIs take (`proformaInvoiceId` = the one being edited, left out). */
export const fetchPiWorkOrderLines = (ctx: ApiContext, workOrderId: string, proformaInvoiceId?: string | null) =>
  request<ProformaInvoiceWoLine[]>(ctx, `${ROOT}/work-order-lines`, {
    query: { workOrderId, proformaInvoiceId: proformaInvoiceId ?? undefined },
    fallback: "Unable to load the work order's lines.",
  })
