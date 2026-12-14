// O2S calls of the Tech Packs screen: O2S routes (/api/v1/{organizationId}/merchandising/tech-pack/...) through GMT
// costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page into
// { items, meta }). Organization-wide (not factory-based). The PDF / .xlsx come through `downloadPaperFile` (the adapter's
// file rule for tech-pack/{id}/pdf|excel).

import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { pickerOptions } from "@/features/merchandising/export-lcs/export-lc.api"
import { downloadPaperFile } from "@/features/merchandising/shipments/shipment-papers.api"

import type { TechPackFilterValues, TechPackRecord, TechPackSize } from "./tech-pack.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { downloadAttachment, loadBuyerOptions, saveBlob, uploadFile } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/tech-pack"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchTechPacks(ctx: ApiContext, params: { page: number; limit: number; filters: TechPackFilterValues; deletedOnly?: boolean }) {
  return request<Page<TechPackRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted tech packs." : "Unable to load tech packs.",
  })
}

export const fetchTechPack = (ctx: ApiContext, id: string) => request<TechPackRecord>(ctx, at(id), { fallback: "Unable to load the tech pack." })

export async function createTechPack(ctx: ApiContext, body: unknown) {
  const created = await request<TechPackRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the tech pack." })
  if (!created?.id) throw new Error("The tech pack was saved, but the API did not return it.")
  return created
}

export const updateTechPack = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the tech pack." })

export const deleteTechPack = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the tech pack." })

export const restoreTechPack = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the tech pack." })

export const permanentlyDeleteTechPack = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the tech pack permanently." })

/** The buyer's approval of the saved spec (`date` empty = today). Answers the tech pack. */
export const approveTechPack = (ctx: ApiContext, id: string, body: { date: string | null; buyerApprovedByName: string | null; note: string | null }) =>
  request<TechPackRecord>(ctx, at(id, "/approve"), { method: "PUT", body, fallback: "Unable to approve the tech pack." })

/** A new tech pack's style: the organization's styles without one ("style no - buyer · name"). */
export const loadTechPackStyleOptions = (ctx: ApiContext, p: LoadParams) =>
  pickerOptions(ctx, `${ROOT}/style-options`, { styleNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** A style's sizes in the chart's order. */
export const fetchTechPackStyleSizes = (ctx: ApiContext, styleId: string) =>
  request<TechPackSize[]>(ctx, `${ROOT}/style-sizes`, { query: { styleId }, fallback: "Unable to load the style's sizes." })

export type TechPackPomOption = { pomName: string; howToMeasure?: string | null }

/** The points of measure offered while typing: the common ones (with how to measure) first, then the organization's own. */
export const fetchTechPackPomOptions = (ctx: ApiContext, search = "") =>
  request<TechPackPomOption[]>(ctx, `${ROOT}/pom-options`, { query: { search: search || undefined }, fallback: "Unable to load the points of measure." })

export const downloadTechPackFile = (ctx: ApiContext, id: string, kind: "pdf" | "excel") =>
  downloadPaperFile(ctx, ROOT, id, kind, kind === "pdf" ? "The measurement spec PDF could not be made." : "The measurement spec workbook could not be made.")
