// M-09 call of Order Placement on its O2S route (/api/v1/{organizationId}/merchandising/order-placement/...) through GMT
// costing's `request`, so lib/o2s passes it through (with the top bar's factory: Order Placement is a factory-based screen)
// and only turns the answer into { success, message, data } (a page into { items, meta }).

import type { AppComboboxOption } from "@/components/app-combobox"
import { request, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

type QuotationOptionRow = {
  id: string
  name?: string | null
  description?: string | null
  styleId?: string | null
  styleNo?: string | null
  supplierId?: string | null
  supplierName?: string | null
  fobPrice?: number | null
  cmPerDzn?: number | null
}

/** A selected factory quotation: its style, the chosen factory and its prices, which a pick copies onto the placement. */
export type PlacementQuotationOption = AppComboboxOption & {
  styleId: string
  styleNo: string
  supplierId: string
  supplierName: string
  fobPrice: number | null
  cmPerDzn: number | null
}

/** The SELECTED factory quotations of the job (or of no job, for the job's buyer and styles), by quotation no. */
export async function loadPlacementQuotationOptions(ctx: ApiContext, p: LoadParams, jobId: string) {
  const page = await request<Page<QuotationOptionRow>>(ctx, "/merchandising/order-placement/factory-quotation-options", {
    query: { jobId, quotationNo: p.query, pageNumber: p.page, pageSize: p.limit },
    fallback: "Unable to load the factory quotations.",
  })
  return {
    items: (page?.items ?? []).map(
      (row): PlacementQuotationOption => ({
        value: String(row.id),
        label: [row.name, row.styleNo, row.supplierName].filter(Boolean).join(" · ") || String(row.id),
        styleId: row.styleId ?? "",
        styleNo: row.styleNo ?? "",
        supplierId: row.supplierId ?? "",
        supplierName: row.supplierName ?? "",
        fobPrice: row.fobPrice ?? null,
        cmPerDzn: row.cmPerDzn ?? null,
      }),
    ),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}
