// O2S calls of the Approvals screen: O2S routes (/api/v1/{organizationId}/merchandising/approval/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message,
// data } (a page into { items, meta }). Every round / status route answers the approval as it now is.

import {
  request,
  type ApiContext,
  type LoadParams,
  type Page,
  type Query,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { ApprovalFilterValues, ApprovalRecord } from "./approval.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  downloadAttachment,
  loadBuyerOptions,
  loadColorOptions,
  loadMaterialOptions,
  loadStyleOptions,
  loadSupplierOptions,
  saveBlob,
  uploadFile,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/approval"

export function fetchApprovals(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: ApprovalFilterValues; deletedOnly?: boolean },
) {
  return request<Page<ApprovalRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted approvals." : "Unable to load approvals.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchApproval = (ctx: ApiContext, id: string) =>
  request<ApprovalRecord>(ctx, at(id), { fallback: "Unable to load the approval." })

export async function createApproval(ctx: ApiContext, body: unknown) {
  const created = await request<ApprovalRecord>(ctx, `${ROOT}/`, {
    method: "POST",
    body,
    fallback: "Unable to save the approval.",
  })
  if (!created?.id) throw new Error("The approval was saved, but the API did not return it.")
  return created
}

export const updateApproval = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the approval." })

export const cancelApproval = (ctx: ApiContext, id: string, reason: string) =>
  request<ApprovalRecord>(ctx, at(id, "/cancel"), {
    method: "PUT",
    body: { reason },
    fallback: "Unable to cancel the approval.",
  })

export const reopenApproval = (ctx: ApiContext, id: string) =>
  request<ApprovalRecord>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the approval." })

export const deleteApproval = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the approval." })

export const restoreApproval = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the approval." })

export const permanentlyDeleteApproval = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), {
    method: "DELETE",
    fallback: "Unable to delete the approval permanently.",
  })

type DispatchBody = {
  dispatchDate: string
  optionsSent: string | null
  courierName: string | null
  awbNo: string | null
  dispatchRemarks: string | null
}

type FeedbackBody = {
  feedbackStatus: string
  feedbackDate: string | null
  approvedOption: string | null
  commentedByName: string | null
  buyerComments: string | null
  fileAttachmentId: string | null
}

/** Sends to the buyer: a new round. */
export const addApprovalSubmission = (ctx: ApiContext, id: string, body: DispatchBody) =>
  request<ApprovalRecord>(ctx, at(id, "/submissions"), { method: "POST", body, fallback: "Unable to record the dispatch." })

/** Corrects a round's dispatch. */
export const updateApprovalSubmission = (ctx: ApiContext, id: string, submissionId: string, body: DispatchBody) =>
  request<ApprovalRecord>(ctx, at(id, `/submissions/${encodeURIComponent(submissionId)}`), {
    method: "PUT",
    body,
    fallback: "Unable to update the dispatch.",
  })

/** The buyer's decision on the latest round. */
export const saveApprovalFeedback = (ctx: ApiContext, id: string, submissionId: string, body: FeedbackBody) =>
  request<ApprovalRecord>(ctx, at(id, `/submissions/${encodeURIComponent(submissionId)}/feedback`), {
    method: "PUT",
    body,
    fallback: "Unable to record the buyer's feedback.",
  })

/** Takes back the latest round while the buyer has not answered it. */
export const deleteApprovalSubmission = (ctx: ApiContext, id: string, submissionId: string) =>
  request<ApprovalRecord>(ctx, at(id, `/submissions/${encodeURIComponent(submissionId)}`), {
    method: "DELETE",
    fallback: "Unable to take back the round.",
  })

type HeaderOption = { id: string; name: string; description?: string | null }

async function headerOptions(ctx: ApiContext, path: string, query: Query) {
  const page = await request<Page<HeaderOption>>(ctx, `${ROOT}/${path}`, { query })
  return {
    items: (page?.items ?? []).map((row) => ({ value: String(row.id), label: String(row.name ?? "") })),
    hasNextPage: Boolean(page?.meta ? page.meta.page < page.meta.totalPages : false),
  }
}

/** The header's Job picker: the buyer's jobs with a line of the style. */
export const loadJobOptions = (ctx: ApiContext, p: LoadParams, buyerId: string, styleId: string) =>
  headerOptions(ctx, "job-options", { buyerId, styleId, jobNo: p.query, pageNumber: p.page, pageSize: p.limit })

/** The header's PO picker: the POs of the job's lines of the style. */
export const loadJobPoOptions = (ctx: ApiContext, p: LoadParams, jobId: string, styleId: string) =>
  headerOptions(ctx, "job-po-options", { jobId, styleId, poNo: p.query, pageNumber: p.page, pageSize: p.limit })
