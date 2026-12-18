// O2S calls of the Approvals page, the document approval panel and Approval Setup:
// /api/v1/{organizationId}/support/document-approval (no menu: every member sees what is theirs) and
// /support/approval-setup (menu "Approval Setup"), through GMT costing's `request` (lib/o2s passes O2S routes through,
// a page becomes { items, meta }).

import { request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type {
  ApprovalBox,
  ApprovalDecision,
  ApprovalDocumentType,
  ApprovalFilters,
  ApprovalSetup,
  ApprovalSetupFilters,
  DocumentApproval,
  DocumentApprovalSummary,
  DocumentApprovalView,
} from "./approvals.types"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const APPROVAL = "/support/document-approval"
const SETUP = "/support/approval-setup"

export const fetchApprovals = (ctx: ApiContext, box: ApprovalBox, filters: ApprovalFilters, page: number, limit: number) =>
  request<Page<DocumentApproval>>(ctx, `${APPROVAL}/paginated-list`, {
    query: {
      box,
      pageNumber: page,
      pageSize: limit,
      documentType: filters.documentType,
      status: filters.status,
      search: filters.search.trim(),
      fromSubmittedDate: filters.fromSubmittedDate,
      toSubmittedDate: filters.toSubmittedDate,
    },
    fallback: "Unable to load the approvals.",
  })

export const fetchApprovalSummary = (ctx: ApiContext) =>
  request<DocumentApprovalSummary>(ctx, `${APPROVAL}/summary`, { fallback: "Unable to load the approvals." })

export const fetchApprovalDocumentTypes = (ctx: ApiContext) =>
  request<ApprovalDocumentType[]>(ctx, `${APPROVAL}/document-types`, { fallback: "Unable to load the document types." })

export const fetchApproval = (ctx: ApiContext, id: string) =>
  request<DocumentApproval>(ctx, `${APPROVAL}/${id}`, { fallback: "Unable to load the approval." })

export const fetchApprovalDocument = (ctx: ApiContext, id: string) =>
  request<DocumentApprovalView>(ctx, `${APPROVAL}/${id}/document`, { fallback: "Unable to load the document." })

/** A document's submissions, newest first (its screen's approval history). */
export const fetchDocumentApprovals = (ctx: ApiContext, documentType: string, documentId: string) =>
  request<DocumentApproval[]>(ctx, `${APPROVAL}/by-document`, {
    query: { documentType, documentId },
    fallback: "Unable to load the approval history.",
  })

export const submitForApproval = (ctx: ApiContext, documentType: string, documentId: string, comment: string) =>
  request<DocumentApproval>(ctx, `${APPROVAL}/submit`, {
    method: "POST",
    body: { documentType, documentId, comment: comment.trim() || null },
    fallback: "Unable to submit the document for approval.",
  })

const DECISION_FALLBACK: Record<ApprovalDecision, string> = {
  approve: "Unable to approve the document.",
  return: "Unable to return the document.",
  reject: "Unable to reject the document.",
  cancel: "Unable to withdraw the submission.",
}

/** `currentLevel` = the level the caller saw: a 409 when another approver moved it on meanwhile. */
export const decideApproval = (ctx: ApiContext, id: string, decision: ApprovalDecision, comment: string, currentLevel: number) =>
  request<DocumentApproval>(ctx, `${APPROVAL}/${id}/${decision}`, {
    method: "PUT",
    body: { comment: comment.trim() || null, currentLevel },
    fallback: DECISION_FALLBACK[decision],
  })

// ---------- Approval Setup ----------

export const fetchSetupDocumentTypes = (ctx: ApiContext) =>
  request<ApprovalDocumentType[]>(ctx, `${SETUP}/document-types`, { fallback: "Unable to load the document types." })

export const fetchApprovalSetups = (ctx: ApiContext, filters: ApprovalSetupFilters, page: number, limit: number) =>
  request<Page<ApprovalSetup>>(ctx, `${SETUP}/paginated-list`, {
    query: {
      pageNumber: page,
      pageSize: limit,
      documentType: filters.documentType,
      userId: filters.userId,
      search: filters.search.trim(),
      isActive: filters.isActive,
    },
    fallback: "Unable to load the approval setups.",
  })

export const fetchApprovalSetup = (ctx: ApiContext, id: string) =>
  request<ApprovalSetup>(ctx, `${SETUP}/${id}`, { fallback: "Unable to load the approval setup." })

/** The master + its levels; levels are replace-all on update (kept rows by id). */
export type ApprovalSetupPayload = {
  documentType: string
  userId: string | null
  isActive: boolean
  remarks: string | null
  levels: { id: string | null; levelNo: number; userId: string; isActive: boolean; remarks: string | null }[]
}

export const saveApprovalSetup = (ctx: ApiContext, id: string | null, body: ApprovalSetupPayload) =>
  request<ApprovalSetup>(ctx, id ? `${SETUP}/${id}` : `${SETUP}/`, {
    method: id ? "PUT" : "POST",
    body,
    fallback: "Unable to save the approval setup.",
  })

export const deleteApprovalSetup = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, `${SETUP}/${id}`, { method: "DELETE", fallback: "Unable to delete the approval setup." })

export async function loadApproverOptions(ctx: ApiContext, p: { query: string; page: number; limit: number }) {
  const page = await request<Page<{ id: string; name: string; description?: string | null }>>(ctx, `${SETUP}/user-options`, {
    query: { name: p.query, pageNumber: p.page, pageSize: p.limit },
    fallback: "Unable to load the users.",
  })
  return {
    items: (page?.items ?? []).map((row) => ({ value: row.id, label: row.name, description: row.description ?? "" })),
    hasNextPage: Boolean(page?.meta?.hasNextPage ?? (page?.meta ? page.meta.page < page.meta.totalPages : false)),
  }
}
