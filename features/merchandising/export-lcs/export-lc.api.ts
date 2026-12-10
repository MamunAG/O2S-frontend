// O2S calls of the Export LCs screen: O2S routes (/api/v1/{organizationId}/merchandising/export-lc/...) through GMT
// costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). An export L/C is organization-wide (not factory-based).

import { request, type ApiContext, type LoadParams, type Page, type Query } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { ExportLcFilterValues, ExportLcPoLine, ExportLcRecord } from "./export-lc.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  downloadAttachment,
  loadBuyerOptions,
  loadStyleOptions,
  saveBlob,
  uploadFile,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  loadCurrencyOptions,
  loadDeliveryTermOptions,
  loadPaymentTermOptions,
  loadPortOfLoadingOptions,
  loadShipModeOptions,
} from "@/features/merchandising/work-orders/work-order.api"
export { loadPortOfDischargeOptions } from "@/features/merchandising/shipments/shipment.api"

const ROOT = "/merchandising/export-lc"

export type LcStep = "open" | "close" | "cancel" | "reopen"

export function fetchExportLcs(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: ExportLcFilterValues; deletedOnly?: boolean },
) {
  return request<Page<ExportLcRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted export L/Cs." : "Unable to load export L/Cs.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchExportLc = (ctx: ApiContext, id: string) => request<ExportLcRecord>(ctx, at(id), { fallback: "Unable to load the export L/C." })

export async function createExportLc(ctx: ApiContext, body: unknown) {
  const created = await request<ExportLcRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the export L/C." })
  if (!created?.id) throw new Error("The export L/C was saved, but the API did not return it.")
  return created
}

export const updateExportLc = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the export L/C." })

/** Corrects a history row (its reason, and an amendment's date and bank notice); answers the L/C as it now is. */
export const updateExportLcAmendment = (ctx: ApiContext, id: string, amendmentId: string, body: unknown) =>
  request<ExportLcRecord>(ctx, at(id, `/amendments/${encodeURIComponent(amendmentId)}`), {
    method: "PUT",
    body,
    fallback: "Unable to save the amendment.",
  })

/** Open / close / cancel (reason) / reopen; answers the L/C as it now is. */
export const changeExportLcStatus = (ctx: ApiContext, id: string, step: LcStep, body: { reason?: string; date?: string } = {}) =>
  request<ExportLcRecord>(ctx, at(id, `/${step}`), {
    method: "PUT",
    body: { reason: body.reason || null, date: body.date || null },
    fallback: "Unable to change the export L/C's status.",
  })

export const deleteExportLc = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the export L/C." })

export const restoreExportLc = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the export L/C." })

export const permanentlyDeleteExportLc = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the export L/C permanently." })

type PickerOption = { id: string; name: string; description?: string | null }

/** A picker answered by one of a screen's own routes as { id, name, description }. */
export async function pickerOptions(ctx: ApiContext, path: string, query: Query, withDescription = true) {
  const page = await request<Page<PickerOption>>(ctx, path, { query })
  return {
    items: (page?.items ?? []).map((row) => ({
      value: String(row.id),
      label: withDescription && row.description?.trim() ? `${row.name} - ${row.description.trim()}` : String(row.name ?? ""),
    })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** The Add PO lines picker's Job: the buyer's jobs (every factory). */
export const loadLcJobOptions = (ctx: ApiContext, p: LoadParams, buyerId: string) =>
  pickerOptions(ctx, `${ROOT}/job-options`, { buyerId, jobNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The job's PO + style lines with the order and the L/C that holds each (`exportLcId` = the one being edited, left out). */
export const fetchExportLcPoLines = (ctx: ApiContext, jobId: string, exportLcId?: string | null) =>
  request<ExportLcPoLine[]>(ctx, `${ROOT}/po-lines`, {
    query: { jobId, exportLcId: exportLcId ?? undefined },
    fallback: "Unable to load the job's lines.",
  })

/**
 * The export L/Cs a commercial invoice can pick: the buyer's, not cancelled, by L/C no. (select-options: no Export LC
 * permission needed).
 */
export async function loadInvoiceExportLcOptions(ctx: ApiContext, p: LoadParams, buyerId?: string) {
  const page = await request<Page<{ id: string; lcNo?: string | null }>>(ctx, `${ROOT}/select-options`, {
    query: { lcNo: p.query, buyerId: buyerId || undefined, notCancelled: true, pageNumber: p.page, pageSize: p.limit },
  })
  return {
    items: (page?.items ?? []).map((row) => ({ value: String(row.id), label: String(row.lcNo ?? "") })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}
