// O2S calls of the Work Order screen: O2S routes (/api/v1/{organizationId}/merchandising/work-order/...) through GMT
// costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). The files (one work order's PDF / Excel) pass through by their own rules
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

import type { WorkOrderFilterValues, WorkOrderRecord } from "./work-order.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  fetchMaterialInfo,
  loadBuyerOptions,
  loadColorOptions,
  loadMaterialOptions,
  loadPartOptions,
  loadSupplierOptions,
  saveBlob,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"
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
 * A file of one work order (its PDF / .xlsx) as a Blob. A JSON answer is the API's refusal
 *, thrown with its message.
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

export const downloadWorkOrderPdf = (ctx: ApiContext, id: string) =>
  downloadWorkOrderFile(ctx, `/${encodeURIComponent(id)}/pdf`, {}, "The work order PDF could not be made.")

export const downloadWorkOrderExcel = (ctx: ApiContext, id: string) =>
  downloadWorkOrderFile(ctx, `/${encodeURIComponent(id)}/excel`, {}, "The work order could not be exported.")

/**
 * The jobs of the factory selected in the top bar, by job number (the list's Job filter and the lines' Job); a line's
 * buyer narrows them to that buyer's.
 */
export const loadJobOptions = (ctx: ApiContext, p: LoadParams, buyerId?: string) =>
  selectOptions(ctx, "/merchandising/job", (r) => String(r.jobNo ?? ""), {
    jobNo: p.query,
    buyerId: buyerId || undefined,
    factoryId: readSelectedFactoryId() || undefined,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadCurrencyOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/configuration/currency", (r) => String(r.currencyName ?? ""), {
    currencyName: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadUnitOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/configuration/unit", (r) => String(r.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadEmbellishmentOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/merchandising/embellishment", (r) => String(r.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

// The Terms section's pickers: the organization's active rows of each list, by name, page by page.
const termOptions = (path: string) => (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, `/merchandising/${path}`, (r) => String(r.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadDeliveryTermOptions = termOptions("delivery-term")
export const loadPaymentTermOptions = termOptions("payment-term")
export const loadShipModeOptions = termOptions("ship-mode")
export const loadPortOfLoadingOptions = termOptions("port-of-loading")

type JobOption = { id: string; name: string; description?: string | null }

async function jobOptions(ctx: ApiContext, path: string, query: Query) {
  const page = await request<Page<JobOption>>(ctx, `${ROOT}/${path}`, { query })
  return {
    items: (page?.items ?? []).map((row) => ({
      value: String(row.id),
      label: row.description?.trim() ? `${row.name} - ${row.description.trim()}` : String(row.name ?? ""),
    })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** A line's PO picker: the POs of the line's job. */
export const loadJobPoOptions = (ctx: ApiContext, p: LoadParams, jobId: string) =>
  jobOptions(ctx, "job-po-options", { jobId, poNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** A line's Style picker: the styles of the line's job (of its PO when one is picked). */
export const loadJobStyleOptions = (ctx: ApiContext, p: LoadParams, jobId: string, poId?: string) =>
  jobOptions(ctx, "job-style-options", { jobId, poId: poId || undefined, styleNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** A job's buyer: a line that picks a job shows it. */
export async function fetchJobBuyer(ctx: ApiContext, jobId: string) {
  const job = await request<{ buyerId?: string | null; buyers?: { displayName?: string | null; name?: string | null } | null; buyer?: string | null }>(
    ctx,
    `/merchandising/job/${encodeURIComponent(jobId)}`,
    { fallback: "Unable to load the job." },
  )
  return {
    buyerId: job?.buyerId ?? "",
    buyerName: job?.buyers?.displayName?.trim() || job?.buyers?.name?.trim() || job?.buyer?.trim() || "",
  }
}
