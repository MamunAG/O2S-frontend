// O2S calls of the Order Status screen: O2S routes (/api/v1/{organizationId}/merchandising/order-status/...) through
// GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta, metaData }). The export's file passes through by its own rule (rules/merchandising.ts).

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

import type {
  OrderKey,
  OrderProgressDay,
  OrderProgressLine,
  OrderStatusDetail,
  OrderStatusFilterValues,
  OrderStatusRow,
  OrderStatusSummary,
  OrderStatusTask,
} from "./order-status.types"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadBuyerOptions, loadStyleOptions, saveBlob } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/order-status"

// The factory is not a query parameter: it goes as x-factory-id (ctx.factoryId), which the API scopes the screen by.
function filterQuery(filters: OrderStatusFilterValues): Query {
  const query: Query = { ...filters }
  delete query.factoryId
  return query
}

export async function fetchOrderStatusPage(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: OrderStatusFilterValues },
) {
  return request<Page<OrderStatusRow> & { metaData?: OrderStatusSummary }>(ctx, `${ROOT}/paginated-list`, {
    query: { pageNumber: params.page, pageSize: params.limit, ...filterQuery(params.filters) },
    fallback: "Unable to load the order status.",
  })
}

/**
 * The list's filters as an .xlsx (every row, not only the page shown). A JSON answer is the API's refusal ("No
 * orders match…"), thrown with its message.
 */
export async function downloadOrderStatusExport(ctx: ApiContext, filters: OrderStatusFilterValues) {
  const token = window.localStorage.getItem("access_token")
  if (!token) throw new Error("Your session expired. Please sign in again.")
  const organizationId = requireSelectedOrganizationId(ctx.organizationId)
  const url = new URL(`/api/v1/${encodeURIComponent(organizationId)}${ROOT}/export`, ctx.apiUrl)
  Object.entries(filterQuery(filters)).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, String(value))
  })
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  if (ctx.factoryId) headers["x-factory-id"] = ctx.factoryId
  const response = await fetch(url, { headers, cache: "no-store" })
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  const contentType = response.headers.get("Content-Type") ?? ""
  if (!response.ok || contentType.includes("json")) {
    let message = "The order status could not be exported."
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

export const fetchOrderStatusDetail = (ctx: ApiContext, key: OrderKey) =>
  request<OrderStatusDetail>(ctx, `${ROOT}/detail`, { query: key, fallback: "Unable to load the order." })

export const fetchProgressDay = (ctx: ApiContext, key: OrderKey, progressDate: string) =>
  request<OrderProgressDay>(ctx, `${ROOT}/progress/day`, {
    query: { ...key, progressDate },
    fallback: "Unable to load the day's progress.",
  })

type ProgressDayBody = OrderKey & {
  progressDate: string
  lines: Array<Pick<OrderProgressLine, "colorId" | "cutQty" | "sewnQty" | "finishedQty" | "packedQty" | "shippedQty" | "remarks">>
}

export const createProgressDay = (ctx: ApiContext, body: ProgressDayBody) =>
  request<OrderProgressDay>(ctx, `${ROOT}/progress/day`, { method: "POST", body, fallback: "Unable to save the progress." })

export const updateProgressDay = (ctx: ApiContext, body: ProgressDayBody) =>
  request<OrderProgressDay>(ctx, `${ROOT}/progress/day`, { method: "PUT", body, fallback: "Unable to update the progress." })

export const deleteProgressDay = (ctx: ApiContext, key: OrderKey, progressDate: string) =>
  request<unknown>(ctx, `${ROOT}/progress/day`, {
    method: "DELETE",
    query: { ...key, progressDate },
    fallback: "Unable to delete the day's progress.",
  })

/** A TNA task's actual date ("" = not done). */
export const setTnaActualDate = (ctx: ApiContext, tnaDetailId: string, actualDate: string) =>
  request<OrderStatusTask>(ctx, `${ROOT}/tna-actual/${encodeURIComponent(tnaDetailId)}`, {
    method: "PUT",
    body: { actualDate: actualDate || null },
    fallback: "Unable to save the task's actual date.",
  })

/** The jobs of the filtered factory (else the top bar's; and of the buyer, when one is picked), by job number. */
export const loadJobOptions = (ctx: ApiContext, p: LoadParams, buyerId?: string) =>
  selectOptions(ctx, "/merchandising/job", (r) => String(r.jobNo ?? ""), {
    jobNo: p.query,
    buyerId: buyerId || undefined,
    factoryId: ctx.factoryId || readSelectedFactoryId() || undefined,
    pageNumber: p.page,
    pageSize: p.limit,
  })
