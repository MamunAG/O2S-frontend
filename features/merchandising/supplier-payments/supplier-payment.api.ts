// O2S calls of the Supplier Payments screen: O2S routes (/api/v1/{organizationId}/merchandising/supplier-payment/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta }). A payment is organization-wide (not factory-based).

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { loadSupplierOptions, request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import {
  btbLabel,
  type SupplierPaymentBtbOption,
  type SupplierPaymentFilterValues,
  type SupplierPaymentPiOption,
  type SupplierPaymentRecord,
} from "./supplier-payment.types"

export { loadSupplierOptions }
export { loadCurrencyCodeOptions } from "@/features/merchandising/payments/payment.api"

const ROOT = "/merchandising/supplier-payment"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchSupplierPayments(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: SupplierPaymentFilterValues; deletedOnly?: boolean },
) {
  return request<Page<SupplierPaymentRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted supplier payments." : "Unable to load supplier payments.",
  })
}

export const fetchSupplierPayment = (ctx: ApiContext, id: string) =>
  request<SupplierPaymentRecord>(ctx, at(id), { fallback: "Unable to load the supplier payment." })

export async function createSupplierPayment(ctx: ApiContext, body: unknown) {
  const created = await request<SupplierPaymentRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the supplier payment." })
  if (!created?.id) throw new Error("The supplier payment was saved, but the API did not return it.")
  return created
}

export const updateSupplierPayment = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the supplier payment." })

export const deleteSupplierPayment = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the supplier payment." })

export const restoreSupplierPayment = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the supplier payment." })

export const permanentlyDeleteSupplierPayment = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the supplier payment permanently." })

/**
 * The supplier's opened / closed back-to-back L/Cs for a maturity payment, as combobox options; each option keeps its
 * currency so picking one sets the payment's currency. Not paged by the API: one page.
 */
export async function loadPaymentBtbOptions(ctx: ApiContext, p: AppComboboxLoadParams, supplierId: string) {
  if (!supplierId || p.page > 1) return { items: [], hasNextPage: false }
  const rows = await request<SupplierPaymentBtbOption[]>(ctx, `${ROOT}/btb-options`, {
    query: { supplierId, lcNo: p.query || undefined },
    fallback: "Unable to load the supplier's back-to-back L/Cs.",
  })
  return {
    items: (rows ?? []).map((row) => ({
      value: row.id,
      label: btbLabel(row.btbNo, row.lcNo),
      currencyId: row.currencyId,
      currencyCode: row.currencyCode ?? "",
    })),
    hasNextPage: false,
  }
}

/** The supplier's PIs in the currency with what is payable (`supplierPaymentId` = the one being edited, left out). */
export const fetchPaymentPiOptions = (
  ctx: ApiContext,
  query: { supplierId: string; currencyId: string; backToBackLcId?: string | null; piNo?: string; supplierPaymentId?: string | null },
) =>
  request<SupplierPaymentPiOption[]>(ctx, `${ROOT}/pi-options`, {
    query: {
      supplierId: query.supplierId,
      currencyId: query.currencyId,
      backToBackLcId: query.backToBackLcId || undefined,
      piNo: query.piNo || undefined,
      supplierPaymentId: query.supplierPaymentId || undefined,
    },
    fallback: "Unable to load the supplier's proforma invoices.",
  })
