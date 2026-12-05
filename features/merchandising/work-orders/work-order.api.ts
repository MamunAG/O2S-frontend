// O2S calls of the Work Order screen: O2S routes (/api/v1/{organizationId}/merchandising/work-order/...) through GMT
// costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). The files (list export, one work order's PDF / Excel) pass through by their own rules
// (rules/merchandising.ts).

import {
  request,
  selectOptions,
  type ApiContext,
  type LoadParams,
  type Page,
  type Query,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { readSelectedFactoryId } from "@/lib/factory-selection"
import { requireSelectedOrganizationId } from "@/lib/organization-selection"

import type { WorkOrderFilterValues, WorkOrderPlacementOption, WorkOrderRecord } from "./work-order.types"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadBuyerOptions, loadSupplierOptions, saveBlob } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/work-order"

function filterQuery(filters: WorkOrderFilterValues): Query {
  return { ...filters }
}

export function fetchWorkOrders(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: WorkOrderFilterValues; deletedOnly?: boolean },
) {
  return request<Page<WorkOrderRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...filterQuery(params.filters),
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted work orders." : "Unable to load work orders.",
  })
}

export const fetchWorkOrder = (ctx: ApiContext, id: string) =>
  request<WorkOrderRecord>(ctx, `${ROOT}/${encodeURIComponent(id)}`, { fallback: "Unable to load the work order." })

/** The selected factory's order placements a work order can be made from. */
export const fetchWorkOrderPlacements = (ctx: ApiContext, search: string) =>
  request<WorkOrderPlacementOption[]>(ctx, `${ROOT}/placements`, {
    query: { search },
    fallback: "Unable to load the order placements.",
  })

/** A new work order's form for a placement: every line with quantity left, at the factory's price. Nothing is saved. */
export const fetchWorkOrderDraft = (ctx: ApiContext, orderPlacementId: string) =>
  request<WorkOrderRecord>(ctx, `${ROOT}/draft`, {
    query: { orderPlacementId },
    fallback: "Unable to load the placement's lines.",
  })

export async function createWorkOrder(ctx: ApiContext, body: unknown) {
  const created = await request<WorkOrderRecord>(ctx, `${ROOT}/`, {
    method: "POST",
    body,
    fallback: "Unable to save the work order.",
  })
  if (!created?.id) throw new Error("The work order was saved, but the API did not return it.")
  return created
}

export const updateWorkOrder = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, `${ROOT}/${encodeURIComponent(id)}`, { method: "PUT", body, fallback: "Unable to update the work order." })

export const issueWorkOrder = (ctx: ApiContext, id: string) =>
  request<WorkOrderRecord>(ctx, `${ROOT}/${encodeURIComponent(id)}/issue`, {
    method: "PUT",
    fallback: "Unable to issue the work order.",
  })

export const acknowledgeWorkOrder = (
  ctx: ApiContext,
  id: string,
  body: { acknowledgedByName: string; acknowledgedDate: string | null; remarks: string | null },
) =>
  request<WorkOrderRecord>(ctx, `${ROOT}/${encodeURIComponent(id)}/acknowledge`, {
    method: "PUT",
    body,
    fallback: "Unable to record the acknowledgement.",
  })

export const cancelWorkOrder = (ctx: ApiContext, id: string, reason: string) =>
  request<WorkOrderRecord>(ctx, `${ROOT}/${encodeURIComponent(id)}/cancel`, {
    method: "PUT",
    body: { reason },
    fallback: "Unable to cancel the work order.",
  })

export const deleteWorkOrder = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, `${ROOT}/${encodeURIComponent(id)}`, { method: "DELETE", fallback: "Unable to delete the work order." })

export const restoreWorkOrder = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, `${ROOT}/${encodeURIComponent(id)}/restore`, {
    method: "POST",
    fallback: "Unable to restore the work order.",
  })

export const permanentlyDeleteWorkOrder = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, `${ROOT}/${encodeURIComponent(id)}/permanent`, {
    method: "DELETE",
    fallback: "Unable to delete the work order permanently.",
  })

/**
 * A file of the screen (the list's .xlsx, one work order's PDF / .xlsx) as a Blob. A JSON answer is the API's refusal
 * ("No work orders match…"), thrown with its message.
 */
async function downloadWorkOrderFile(ctx: ApiContext, path: string, query: Query, fallback: string) {
  const token = window.localStorage.getItem("access_token")
  if (!token) throw new Error("Your session expired. Please sign in again.")
  const organizationId = requireSelectedOrganizationId(ctx.organizationId)
  const url = new URL(`/api/v1/${encodeURIComponent(organizationId)}${ROOT}${path}`, ctx.apiUrl)
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value))
  })
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  const contentType = response.headers.get("Content-Type") ?? ""
  if (!response.ok || contentType.includes("json")) {
    let message = fallback
    try {
      const payload = (await response.json()) as { message?: string | string[] }
      const text = Array.isArray(payload.message) ? payload.message.join(" ") : payload.message
      if (text?.trim()) message = text
    } catch {
      // not JSON: keep the sentence above
    }
    throw new Error(message)
  }
  return response.blob()
}

export const downloadWorkOrderExport = (ctx: ApiContext, filters: WorkOrderFilterValues) =>
  downloadWorkOrderFile(ctx, "/export", filterQuery(filters), "The work orders could not be exported.")

export const downloadWorkOrderPdf = (ctx: ApiContext, id: string) =>
  downloadWorkOrderFile(ctx, `/${encodeURIComponent(id)}/pdf`, {}, "The work order PDF could not be made.")

export const downloadWorkOrderExcel = (ctx: ApiContext, id: string) =>
  downloadWorkOrderFile(ctx, `/${encodeURIComponent(id)}/excel`, {}, "The work order could not be exported.")

/** The jobs of the factory selected in the top bar, by job number (the list's Job filter). */
export const loadJobOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/merchandising/job", (r) => String(r.jobNo ?? ""), {
    jobNo: p.query,
    factoryId: readSelectedFactoryId() || undefined,
    pageNumber: p.page,
    pageSize: p.limit,
  })
