// O2S calls of the Commission screens: O2S routes (/api/v1/{organizationId}/merchandising/commission/...) through GMT
// costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page into
// { items, meta, metaData }). The statement's .xlsx passes through by its own rule (lib/o2s/rules/merchandising.ts).
// Organization-wide (not factory-based).

import { loadBuyerOptions, loadSupplierOptions, request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { requireSelectedOrganizationId } from "@/lib/organization-selection"

import type {
  CommissionReceiptFilterValues,
  CommissionReceiptRecord,
  CommissionStatementFilterValues,
  CommissionStatementRow,
  CommissionStatementTotal,
} from "./commission.types"

export { loadBuyerOptions, loadSupplierOptions }
export { saveBlob } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { loadCurrencyCodeOptions } from "@/features/merchandising/payments/payment.api"

const ROOT = "/merchandising/commission"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

const statementQuery = (filters: CommissionStatementFilterValues) => ({
  ...filters,
  outstandingOnly: filters.outstandingOnly === "true" ? true : undefined,
})

export const fetchCommissionStatement = (ctx: ApiContext, params: { page: number; limit: number; filters: CommissionStatementFilterValues }) =>
  request<Page<CommissionStatementRow> & { metaData?: CommissionStatementTotal[] }>(ctx, `${ROOT}/statement`, {
    query: { pageNumber: params.page, pageSize: params.limit, ...statementQuery(params.filters) },
    fallback: "Unable to load the commission statement.",
  })

/** The statement's filters as an .xlsx (every row, not only the page shown). A JSON answer is the API's refusal. */
export async function downloadCommissionStatement(ctx: ApiContext, filters: CommissionStatementFilterValues) {
  const token = window.localStorage.getItem("access_token")
  if (!token) throw new Error("Your session expired. Please sign in again.")
  const organizationId = requireSelectedOrganizationId(ctx.organizationId)
  const url = new URL(`/api/v1/${encodeURIComponent(organizationId)}${ROOT}/statement/export`, ctx.apiUrl)
  Object.entries(statementQuery(filters)).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, String(value))
  })
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.")
  const contentType = response.headers.get("Content-Type") ?? ""
  if (!response.ok || contentType.includes("json")) {
    let message = "The commission statement could not be exported."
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

export function fetchCommissionReceipts(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: CommissionReceiptFilterValues; deletedOnly?: boolean },
) {
  return request<Page<CommissionReceiptRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted commission receipts." : "Unable to load commission receipts.",
  })
}

export const fetchCommissionReceipt = (ctx: ApiContext, id: string) =>
  request<CommissionReceiptRecord>(ctx, at(id), { fallback: "Unable to load the commission receipt." })

export async function createCommissionReceipt(ctx: ApiContext, body: unknown) {
  const created = await request<CommissionReceiptRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the commission receipt." })
  if (!created?.id) throw new Error("The commission receipt was saved, but the API did not return it.")
  return created
}

export const updateCommissionReceipt = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the commission receipt." })

export const deleteCommissionReceipt = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the commission receipt." })

export const restoreCommissionReceipt = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the commission receipt." })

export const permanentlyDeleteCommissionReceipt = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the commission receipt permanently." })

/** Statement rows the payer still owes in the currency (`commissionReceiptId` = the one being edited, left out). */
export const fetchCommissionOpenLines = (
  ctx: ApiContext,
  query: { payerType: string; buyerId?: string; currencyId: string; jobNo?: string; commissionReceiptId?: string | null },
) =>
  request<CommissionStatementRow[]>(ctx, `${ROOT}/open-lines`, {
    query: {
      payerType: query.payerType,
      buyerId: query.buyerId || undefined,
      currencyId: query.currencyId,
      jobNo: query.jobNo || undefined,
      commissionReceiptId: query.commissionReceiptId || undefined,
    },
    fallback: "Unable to load the open commission lines.",
  })
