// O2S calls of the Buyer Receipts screen: O2S routes (/api/v1/{organizationId}/merchandising/buyer-receipt/...) through
// GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data } (a page
// into { items, meta }). A receipt is organization-wide (not factory-based).

import { loadBuyerOptions, request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { BuyerReceiptClaimOption, BuyerReceiptFilterValues, BuyerReceiptInvoiceOption, BuyerReceiptRecord } from "./buyer-receipt.types"

export { loadBuyerOptions }
export { loadCurrencyCodeOptions } from "@/features/merchandising/payments/payment.api"

const ROOT = "/merchandising/buyer-receipt"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchBuyerReceipts(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: BuyerReceiptFilterValues; deletedOnly?: boolean },
) {
  return request<Page<BuyerReceiptRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted buyer receipts." : "Unable to load buyer receipts.",
  })
}

export const fetchBuyerReceipt = (ctx: ApiContext, id: string) =>
  request<BuyerReceiptRecord>(ctx, at(id), { fallback: "Unable to load the buyer receipt." })

export async function createBuyerReceipt(ctx: ApiContext, body: unknown) {
  const created = await request<BuyerReceiptRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the buyer receipt." })
  if (!created?.id) throw new Error("The buyer receipt was saved, but the API did not return it.")
  return created
}

export const updateBuyerReceipt = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the buyer receipt." })

export const deleteBuyerReceipt = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the buyer receipt." })

export const restoreBuyerReceipt = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the buyer receipt." })

export const permanentlyDeleteBuyerReceipt = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the buyer receipt permanently." })

/** The buyer's issued invoices in the currency with what is outstanding (`buyerReceiptId` = the one being edited, left out). */
export const fetchReceiptInvoiceOptions = (
  ctx: ApiContext,
  query: { buyerId: string; currencyId: string; invoiceNo?: string; buyerReceiptId?: string | null },
) =>
  request<BuyerReceiptInvoiceOption[]>(ctx, `${ROOT}/invoice-options`, {
    query: {
      buyerId: query.buyerId,
      currencyId: query.currencyId,
      invoiceNo: query.invoiceNo || undefined,
      buyerReceiptId: query.buyerReceiptId || undefined,
    },
    fallback: "Unable to load the buyer's invoices.",
  })

/**
 * The buyer's agreed claims in the currency with something left to deduct (`buyerReceiptId` = the one being edited, whose
 * own deductions are left out), as combobox options labelled "CLM-12 · balance 300.00".
 */
export async function loadReceiptClaimOptions(
  ctx: ApiContext,
  query: { buyerId: string; currencyId: string; claimNo?: string; buyerReceiptId?: string | null },
) {
  const rows = await request<BuyerReceiptClaimOption[]>(ctx, `${ROOT}/claim-options`, {
    query: {
      buyerId: query.buyerId,
      currencyId: query.currencyId,
      claimNo: query.claimNo || undefined,
      buyerReceiptId: query.buyerReceiptId || undefined,
    },
    fallback: "Unable to load the buyer's claims.",
  })
  return {
    items: (rows ?? []).map((row) => ({
      value: row.claimId,
      label: `${row.claimNo} · balance ${row.balanceAmount.toFixed(2)}`,
    })),
    hasNextPage: false,
  }
}
