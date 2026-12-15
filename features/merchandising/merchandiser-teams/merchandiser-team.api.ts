// O2S calls of the Merchandiser Teams screen: O2S routes (/api/v1/{organizationId}/merchandising/merchandiser-team/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message, data }
// (a page into { items, meta }). Organization-wide (not factory-based).

import { request, selectOptions, type ApiContext, type LoadParams, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import { pickerOptions } from "@/features/merchandising/export-lcs/export-lc.api"

import type { EmployeeOption, MerchandiserTeamFilterValues, MerchandiserTeamRecord } from "./merchandiser-team.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/merchandiser-team"
const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export function fetchMerchandiserTeams(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: MerchandiserTeamFilterValues; deletedOnly?: boolean },
) {
  return request<Page<MerchandiserTeamRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted merchandiser teams." : "Unable to load merchandiser teams.",
  })
}

export const fetchMerchandiserTeam = (ctx: ApiContext, id: string) =>
  request<MerchandiserTeamRecord>(ctx, at(id), { fallback: "Unable to load the merchandiser team." })

export async function createMerchandiserTeam(ctx: ApiContext, body: unknown) {
  const created = await request<MerchandiserTeamRecord>(ctx, `${ROOT}/`, { method: "POST", body, fallback: "Unable to save the merchandiser team." })
  if (!created?.id) throw new Error("The merchandiser team was saved, but the API did not return it.")
  return created
}

export const updateMerchandiserTeam = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the merchandiser team." })

export const deleteMerchandiserTeam = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the merchandiser team." })

export const restoreMerchandiserTeam = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the merchandiser team." })

export const permanentlyDeleteMerchandiserTeam = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), { method: "DELETE", fallback: "Unable to delete the merchandiser team permanently." })

type PickerRow = { id: string; name: string; description?: string | null }

/**
 * A member: the organization's active employees in the caller's factories that are on no other live team ("code - name",
 * designation · factory as the description). `merchandiserTeamId` = the team being edited (its own members are offered).
 */
export async function loadTeamEmployeeOptions(ctx: ApiContext, p: LoadParams, merchandiserTeamId?: string) {
  const page = await request<Page<PickerRow>>(ctx, `${ROOT}/employee-options`, {
    query: { name: p.query, merchandiserTeamId, pageNumber: p.page, pageSize: p.limit },
  })
  return {
    items: (page?.items ?? []).map<EmployeeOption>((row) => ({
      value: String(row.id),
      label: String(row.name ?? ""),
      description: row.description?.trim() || undefined,
    })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** A team's buyer: the organization's active buyers on no other live team. */
export const loadTeamBuyerOptions = (ctx: ApiContext, p: LoadParams, merchandiserTeamId?: string) =>
  pickerOptions(ctx, `${ROOT}/buyer-options`, { name: p.query, merchandiserTeamId, pageNumber: p.page, pageSize: p.limit }, false)

/** The team filters of other screens (Job Entry, the Merchandising Dashboard): the organization's teams by name. */
export const loadMerchandiserTeamOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, ROOT, (row) => String(row.name ?? ""), { name: p.query, pageNumber: p.page, pageSize: p.limit })

/** The filter row's pickers: the employees / buyers on a live team (the list filters by a member or a buyer). */
export const loadAssignedEmployeeOptions = (ctx: ApiContext, p: LoadParams) =>
  pickerOptions(ctx, `${ROOT}/employee-options`, { name: p.query, assignedOnly: true, pageNumber: p.page, pageSize: p.limit }, false)

export const loadAssignedBuyerOptions = (ctx: ApiContext, p: LoadParams) =>
  pickerOptions(ctx, `${ROOT}/buyer-options`, { name: p.query, assignedOnly: true, pageNumber: p.page, pageSize: p.limit }, false)
