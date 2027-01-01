// Page access requests: what members asked for with "Request access" (components/page-permission-guard.tsx). O2S:
// /{organizationId}/configuration/user-menu-permission/request — GET mine (the caller's own), and for the organization's admins
// GET paginated-list, PUT {id}/approve | reject.

import { request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export type PageAccessRequestStatus = "PENDING" | "APPROVED" | "REJECTED"

export type PageAccessRequestRecord = {
  id: string
  userId: string
  userName?: string | null
  fullName?: string | null
  email?: string | null
  menuId: string
  menuName?: string | null
  moduleName?: string | null
  companyName?: string | null
  message?: string | null
  status: PageAccessRequestStatus
  reviewedByName?: string | null
  reviewedDate?: string | null
  reviewNote?: string | null
  rowVersion: number
  createdDate: string
}

export type PageAccessRequestSummary = { pendingCount: number; approvedCount: number; rejectedCount: number }
export type PageAccessRequestPage = Page<PageAccessRequestRecord> & { metaData?: PageAccessRequestSummary | null }
export type PageAccessRequestFilters = { search: string; status: string }

/** Approving always gives View; the flags give more with it. */
export type PageAccessDecision = { note: string | null; isInsert: boolean; isUpdate: boolean; isDelete: boolean; rowVersion: number }

const ROUTE = "/configuration/user-menu-permission/request"

export const fetchPageAccessRequests = (ctx: ApiContext, filters: PageAccessRequestFilters, page: number, pageSize: number) =>
  request<PageAccessRequestPage>(ctx, `${ROUTE}/paginated-list`, {
    query: { pageNumber: page, pageSize, search: filters.search.trim(), status: filters.status },
    fallback: "The requests could not be loaded.",
  })

/** One request, null when it is gone. */
export const fetchPageAccessRequest = async (ctx: ApiContext, id: string) =>
  (await request<PageAccessRequestPage>(ctx, `${ROUTE}/paginated-list`, { query: { requestId: id }, fallback: "The request could not be loaded." })).items[0] ?? null

export const decidePageAccessRequest = (ctx: ApiContext, id: string, approve: boolean, decision: PageAccessDecision) =>
  request<PageAccessRequestRecord>(ctx, `${ROUTE}/${encodeURIComponent(id)}/${approve ? "approve" : "reject"}`, {
    method: "PUT",
    body: decision,
    fallback: "The request could not be answered.",
  })

/** The caller's own requests for a menu (the API's name), newest first. */
export const fetchMyPageAccessRequests = (ctx: ApiContext, menuName: string) =>
  request<PageAccessRequestRecord[]>(ctx, `${ROUTE}/mine`, { query: { menuName }, fallback: "Your requests could not be loaded." })
