// O2S calls of the Back to Back LCs screen: O2S routes (/api/v1/{organizationId}/merchandising/back-to-back-lc/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta }). A back-to-back L/C is organization-wide (not factory-based).

import { pickerOptions, type LcStep } from "@/features/merchandising/export-lcs/export-lc.api"
import type { ExportLcRecord } from "@/features/merchandising/export-lcs/export-lc.types"
import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { BackToBackLcFilterValues, BackToBackLcPiOption, BackToBackLcRecord } from "./back-to-back-lc.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  downloadAttachment,
  loadBuyerOptions,
  loadSupplierOptions,
  saveBlob,
  uploadFile,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/back-to-back-lc"

export function fetchBackToBackLcs(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: BackToBackLcFilterValues; deletedOnly?: boolean },
) {
  return request<Page<BackToBackLcRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted back to back L/Cs." : "Unable to load back to back L/Cs.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchBackToBackLc = (ctx: ApiContext, id: string) =>
  request<BackToBackLcRecord>(ctx, at(id), { fallback: "Unable to load the back to back L/C." })

export async function createBackToBackLc(ctx: ApiContext, body: unknown) {
  const created = await request<BackToBackLcRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the back to back L/C." })
  if (!created?.id) throw new Error("The back to back L/C was saved, but the API did not return it.")
  return created
}

export const updateBackToBackLc = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the back to back L/C." })

/** Corrects a history row (its reason, and an amendment's date and bank notice); answers the L/C as it now is. */
export const updateBackToBackLcAmendment = (ctx: ApiContext, id: string, amendmentId: string, body: unknown) =>
  request<BackToBackLcRecord>(ctx, at(id, `/amendments/${encodeURIComponent(amendmentId)}`), {
    method: "PUT",
    body,
    fallback: "Unable to save the amendment.",
  })

/** Open / close / cancel (reason) / reopen; answers the L/C as it now is. */
export const changeBackToBackLcStatus = (ctx: ApiContext, id: string, step: LcStep, body: { reason?: string; date?: string } = {}) =>
  request<BackToBackLcRecord>(ctx, at(id, `/${step}`), {
    method: "PUT",
    body: { reason: body.reason || null, date: body.date || null },
    fallback: "Unable to change the back to back L/C's status.",
  })

export const deleteBackToBackLc = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the back to back L/C." })

export const restoreBackToBackLc = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the back to back L/C." })

export const permanentlyDeleteBackToBackLc = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the back to back L/C permanently." })

/** The export L/Cs a back-to-back L/C can be opened against (draft or open), by L/C or ELC no. */
export const loadBtbExportLcOptions = (ctx: ApiContext, p: LoadParams) =>
  pickerOptions(ctx, `${ROOT}/export-lc-options`, { lcNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The supplier's PIs in the export L/C's currency on no other live back-to-back L/C (`backToBackLcId` = this one). */
export const fetchBtbPiOptions = (ctx: ApiContext, supplierId: string, exportLcId: string, backToBackLcId?: string | null) =>
  request<BackToBackLcPiOption[]>(ctx, `${ROOT}/pi-options`, {
    query: { supplierId, exportLcId, backToBackLcId: backToBackLcId ?? undefined },
    fallback: "Unable to load the supplier's proforma invoices.",
  })

/**
 * A new L/C's limit figures: the export L/C as the Export LC screen reads it. Needs Read on "Export LC"; the caller treats
 * a refusal as "not known" (the API checks the limit on save all the same).
 */
export const fetchBtbExportLc = (ctx: ApiContext, exportLcId: string) =>
  request<ExportLcRecord>(ctx, `/merchandising/export-lc/${encodeURIComponent(exportLcId)}`, { fallback: "Unable to load the export L/C." })
