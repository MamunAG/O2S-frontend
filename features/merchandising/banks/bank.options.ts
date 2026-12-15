// The bank pickers of the L/C, PI, receipt and payment screens: the organization's active banks ("bank, branch"), page by
// page, through Bank's select-options (no menu needed).

import { selectOptions, type ApiContext, type LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export const BANK_LIST_PAGE = { href: "/commercial/masters/banks", label: "bank" }

export const loadBankOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/merchandising/bank", (r) => String(r.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })
