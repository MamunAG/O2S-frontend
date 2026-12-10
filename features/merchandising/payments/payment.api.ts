// Lookups the payment screens share (backlog M-17).

import { selectOptions, type ApiContext, type LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"

/** The organization's active currencies labelled by code ("USD"), so amounts read "USD 1,250.00"; typing searches the code. */
export const loadCurrencyCodeOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/configuration/currency", (r) => String(r.currencyCode || r.currencyName || ""), {
    currencyCode: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })
