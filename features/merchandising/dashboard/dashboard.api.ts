// O2S calls of the Merchandising Dashboard and its reports: O2S routes (/api/v1/{organizationId}/merchandising/dashboard/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta, metaData } plus its other fields, e.g. the TNA delay's tasks). The reports' .xlsx files pass
// through by their own rule (lib/o2s/rules/merchandising.ts). Organization-wide; the factory is a filter, not x-factory-id.

import { request, type ApiContext, type Page, type Query } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { requireSelectedOrganizationId } from "@/lib/organization-selection"

import type {
  DashboardFilterValues,
  DashboardSummary,
  FactoryCapacity,
  OrderBookRow,
  OrderBookTotal,
  SampleStatus,
  ShipmentPendingRow,
  ShipmentPendingSummary,
  DashboardTnaCounts,
  DashboardTnaTask,
  TnaDelayRow,
  TnaDelayTask,
} from "./dashboard.types"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadBuyerOptions, loadSupplierOptions, saveBlob } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadFactoryOptions } from "@/features/merchandising/gmt-budget/gmt-budget.api"
export { loadSeasonOptions } from "@/features/merchandising/buyer-enquiries/buyer-enquiry.api"
export { loadMerchandiserTeamOptions } from "@/features/merchandising/merchandiser-teams/merchandiser-team.api"

const ROOT = "/merchandising/dashboard"

export type DashboardReport = "summary" | "order-book" | "shipment-pending" | "tna-delay" | "tna-tasks" | "sample-status" | "factory-capacity"

const FLAGS = ["openOnly", "unplannedOnly", "delayedOnly", "includeShipped", "placedOnly"] as const

/** The filters as MerchandisingDashboardParams: flags "true" -> true, anything empty left out. */
export function dashboardQuery(filters: Partial<DashboardFilterValues>): Query {
  const query: Query = {}
  Object.entries(filters).forEach(([key, value]) => {
    if (!value) return
    query[key] = (FLAGS as readonly string[]).includes(key) ? (value === "true" ? true : undefined) : value
  })
  return query
}

/** The overview's cards, each loaded on its own (GET /summary/{section}: only that card's fields are filled). */
export const SUMMARY_SECTIONS = ["orders", "months", "buyers", "due", "shipments", "tna", "samples", "commission", "profit", "latest"] as const
export type SummarySection = (typeof SUMMARY_SECTIONS)[number]

export const fetchDashboardSection = (ctx: ApiContext, section: SummarySection, filters: Partial<DashboardFilterValues>) =>
  request<DashboardSummary>(ctx, `${ROOT}/summary/${section}`, { query: dashboardQuery(filters), fallback: "Unable to load this part of the dashboard." })

type Paged = { page: number; limit: number; filters: Partial<DashboardFilterValues> }

export const fetchOrderBook = (ctx: ApiContext, p: Paged) =>
  request<Page<OrderBookRow> & { metaData?: OrderBookTotal[] }>(ctx, `${ROOT}/order-book`, {
    query: { pageNumber: p.page, pageSize: p.limit, ...dashboardQuery(p.filters) },
    fallback: "Unable to load the order book.",
  })

export const fetchShipmentPending = (ctx: ApiContext, p: Paged) =>
  request<Page<ShipmentPendingRow> & { metaData?: ShipmentPendingSummary }>(ctx, `${ROOT}/shipment-pending`, {
    query: { pageNumber: p.page, pageSize: p.limit, ...dashboardQuery(p.filters) },
    fallback: "Unable to load the pending shipments.",
  })

export const fetchTnaDelay = (ctx: ApiContext, p: Paged) =>
  request<Page<TnaDelayRow> & { tasks?: TnaDelayTask[]; overdueTaskCount?: number; jobsWithOverdueTasks?: number }>(
    ctx,
    `${ROOT}/tna-delay`,
    { query: { pageNumber: p.page, pageSize: p.limit, ...dashboardQuery(p.filters) }, fallback: "Unable to load the TNA delays." },
  )

/** TNA tasks not done of the open jobs; `metaData` = the counts per state before the state filter. */
export const fetchTnaTasks = (ctx: ApiContext, p: Paged) =>
  request<Page<DashboardTnaTask> & { metaData?: DashboardTnaCounts }>(ctx, `${ROOT}/tna-tasks`, {
    query: { pageNumber: p.page, pageSize: p.limit, ...dashboardQuery(p.filters) },
    fallback: "Unable to load the TNA tasks.",
  })

export const fetchSampleStatus = (ctx: ApiContext, filters: Partial<DashboardFilterValues>) =>
  request<SampleStatus>(ctx, `${ROOT}/sample-status`, { query: dashboardQuery(filters), fallback: "Unable to load the sample status." })

export const fetchFactoryCapacity = (ctx: ApiContext, filters: Partial<DashboardFilterValues>) =>
  request<FactoryCapacity>(ctx, `${ROOT}/factory-capacity`, {
    query: dashboardQuery(filters),
    fallback: "Unable to load the factory capacity.",
  })

/** A report's filters as an .xlsx (every row, not only the page shown). A JSON answer is the API's refusal. */
export async function downloadDashboardReport(ctx: ApiContext, report: DashboardReport, filters: Partial<DashboardFilterValues>) {
  const token = window.localStorage.getItem("access_token")
  if (!token) throw new Error("Your session expired. Please sign in again.")
  const organizationId = requireSelectedOrganizationId(ctx.organizationId)
  const url = new URL(`/api/v1/${encodeURIComponent(organizationId)}${ROOT}/${report}/export`, ctx.apiUrl)
  Object.entries(dashboardQuery(filters)).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value))
  })
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  const contentType = response.headers.get("Content-Type") ?? ""
  if (!response.ok || contentType.includes("json")) {
    let message = "The report could not be exported."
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
