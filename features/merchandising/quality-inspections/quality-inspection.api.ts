// O2S calls of the Quality Inspections screen: O2S routes (/api/v1/{organizationId}/merchandising/quality-inspection/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message,
// data } (a page into { items, meta }). A factory-based screen: the adapter sends the top bar's factory with every call.

import {
  request,
  type ApiContext,
  type LoadParams,
  type Page,
  type Query,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { downloadPaperFile } from "@/features/merchandising/shipments/shipment-papers.api"

import type { OrderQuantity, QualityInspectionFilterValues, QualityInspectionRecord } from "./quality-inspection.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { downloadAttachment, loadBuyerOptions, loadStyleOptions, saveBlob, uploadFile } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { fileSafe } from "@/features/merchandising/shipments/shipment-papers.api"

const ROOT = "/merchandising/quality-inspection"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchQualityInspections(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: QualityInspectionFilterValues; deletedOnly?: boolean },
) {
  return request<Page<QualityInspectionRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted quality inspections." : "Unable to load quality inspections.",
  })
}

export const fetchQualityInspection = (ctx: ApiContext, id: string) =>
  request<QualityInspectionRecord>(ctx, at(id), { fallback: "Unable to load the quality inspection." })

export async function createQualityInspection(ctx: ApiContext, body: unknown) {
  const created = await request<QualityInspectionRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the quality inspection." })
  if (!created?.id) throw new Error("The quality inspection was saved, but the API did not return it.")
  return created
}

export const updateQualityInspection = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the quality inspection." })

/** Completes a draft; `result` left out = what the counts give (FAIL may be given for a lot the counts pass). */
export const completeQualityInspection = (ctx: ApiContext, id: string, result: string | null) =>
  request<unknown>(ctx, at(id, "/complete"), { method: "PUT", body: { result }, fallback: "Unable to complete the inspection." })

export const reopenQualityInspection = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the inspection." })

export const deleteQualityInspection = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the quality inspection." })

export const restoreQualityInspection = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the quality inspection." })

export const permanentlyDeleteQualityInspection = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the quality inspection permanently." })

/** The inspection report as a PDF (stamped DRAFT / PASSED / FAILED). */
export const downloadQualityInspectionPdf = (ctx: ApiContext, id: string) =>
  downloadPaperFile(ctx, ROOT, id, "pdf", "The inspection report could not be made.")

type PickerOption = { id: string; name: string; description?: string | null }

async function pagedOptions(ctx: ApiContext, path: string, query: Query, withDescription = false) {
  const page = await request<Page<PickerOption>>(ctx, `${ROOT}/${path}`, { query })
  return {
    items: (page?.items ?? []).map((row) => ({
      value: String(row.id),
      label: withDescription && row.description?.trim() ? `${row.name} - ${row.description.trim()}` : String(row.name ?? ""),
    })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** The selected factory's jobs of the buyer with a line of the style. */
export const loadJobOptions = (ctx: ApiContext, p: LoadParams, buyerId: string, styleId: string) =>
  pagedOptions(ctx, "job-options", { buyerId, styleId, jobNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The POs of the job's lines of the style. */
export const loadJobPoOptions = (ctx: ApiContext, p: LoadParams, jobId: string, styleId: string) =>
  pagedOptions(ctx, "job-po-options", { jobId, styleId, poNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The buyer's shipments from the job's factory carrying the job + style (+ PO), not cancelled ("SHP-12 - Ex-factory ..."). */
export const loadShipmentOptions = (ctx: ApiContext, p: LoadParams, query: { buyerId: string; jobId: string; styleId: string; poId: string }) =>
  pagedOptions(
    ctx,
    "shipment-options",
    { ...query, poId: query.poId || undefined, shipmentNo: p.query, pageNumber: p.page, pageSize: p.limit },
    true,
  )

/** The GMT colours of the job's lines of the style (and PO): a short list, searched here. */
export async function loadColorOptions(ctx: ApiContext, p: LoadParams, query: { jobId: string; styleId: string; poId: string }) {
  const rows = await request<PickerOption[]>(ctx, `${ROOT}/color-options`, {
    query: { ...query, poId: query.poId || undefined },
    fallback: "Unable to load the job's colours.",
  })
  const term = p.query.trim().toLowerCase()
  const items = (rows ?? [])
    .filter((row) => !term || String(row.name ?? "").toLowerCase().includes(term))
    .map((row) => ({ value: String(row.id), label: String(row.name ?? "") }))
  return { items, hasNextPage: false }
}

/** Defect names: the usual garment defects first, then the organization's own (at most 50). */
export const fetchDefectOptions = (ctx: ApiContext, search: string) =>
  request<string[]>(ctx, `${ROOT}/defect-options`, { query: { search: search || undefined }, fallback: "Unable to load the defect names." })

export const fetchOrderQuantity = (
  ctx: ApiContext,
  query: { jobId: string; styleId: string; poId?: string; colorId?: string; shipmentId?: string },
) =>
  request<OrderQuantity>(ctx, `${ROOT}/order-quantity`, {
    query: {
      jobId: query.jobId,
      styleId: query.styleId,
      poId: query.poId || undefined,
      colorId: query.colorId || undefined,
      shipmentId: query.shipmentId || undefined,
    },
    fallback: "Unable to load the order quantity.",
  })
