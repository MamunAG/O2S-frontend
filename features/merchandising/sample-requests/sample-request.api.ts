// O2S calls of the Sample Management screen: O2S routes (/api/v1/{organizationId}/merchandising/sample-request/...)
// through GMT costing's `request`, so lib/o2s passes them through and only turns the answer into { success, message,
// data } (a page into { items, meta }). Every round / status route answers the request as it now is.

import {
  request,
  selectOptions,
  type ApiContext,
  type LoadParams,
  type Page,
  type Query,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { SampleRequestFilterValues, SampleRequestRecord } from "./sample-request.types"

export type { ApiContext, LoadParams } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export {
  downloadAttachment,
  loadBuyerOptions,
  loadColorOptions,
  loadStyleOptions,
  loadSupplierOptions,
  saveBlob,
  uploadFile,
} from "@/features/merchandising/gmt-costing/gmt-costing.api"

const ROOT = "/merchandising/sample-request"

export function fetchSampleRequests(
  ctx: ApiContext,
  params: { page: number; limit: number; filters: SampleRequestFilterValues; deletedOnly?: boolean },
) {
  return request<Page<SampleRequestRecord>>(ctx, `${ROOT}/paginated-list`, {
    query: {
      pageNumber: params.page,
      pageSize: params.limit,
      ...params.filters,
      deletedOnly: params.deletedOnly ? true : undefined,
    },
    fallback: params.deletedOnly ? "Unable to load the deleted sample requests." : "Unable to load sample requests.",
  })
}

const at = (id: string, path = "") => `${ROOT}/${encodeURIComponent(id)}${path}`

export const fetchSampleRequest = (ctx: ApiContext, id: string) =>
  request<SampleRequestRecord>(ctx, at(id), { fallback: "Unable to load the sample request." })

export async function createSampleRequest(ctx: ApiContext, body: unknown) {
  const created = await request<SampleRequestRecord>(ctx, `${ROOT}/`, {
    method: "POST",
    body,
    fallback: "Unable to save the sample request.",
  })
  if (!created?.id) throw new Error("The sample request was saved, but the API did not return it.")
  return created
}

export const updateSampleRequest = (ctx: ApiContext, id: string, body: unknown) =>
  request<unknown>(ctx, at(id), { method: "PUT", body, fallback: "Unable to update the sample request." })

export const cancelSampleRequest = (ctx: ApiContext, id: string, reason: string) =>
  request<SampleRequestRecord>(ctx, at(id, "/cancel"), {
    method: "PUT",
    body: { reason },
    fallback: "Unable to cancel the sample request.",
  })

export const reopenSampleRequest = (ctx: ApiContext, id: string) =>
  request<SampleRequestRecord>(ctx, at(id, "/reopen"), { method: "PUT", fallback: "Unable to reopen the sample request." })

export const deleteSampleRequest = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id), { method: "DELETE", fallback: "Unable to delete the sample request." })

export const restoreSampleRequest = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/restore"), { method: "POST", fallback: "Unable to restore the sample request." })

export const permanentlyDeleteSampleRequest = (ctx: ApiContext, id: string) =>
  request<unknown>(ctx, at(id, "/permanent"), {
    method: "DELETE",
    fallback: "Unable to delete the sample request permanently.",
  })

type DispatchBody = {
  dispatchDate: string
  quantity: number
  courierName: string | null
  awbNo: string | null
  dispatchRemarks: string | null
}

type FeedbackBody = {
  feedbackStatus: string
  feedbackDate: string | null
  commentedByName: string | null
  buyerComments: string | null
  fileAttachmentId: string | null
}

/** Sends the sample to the buyer: a new round. */
export const addSampleSubmission = (ctx: ApiContext, id: string, body: DispatchBody) =>
  request<SampleRequestRecord>(ctx, at(id, "/submissions"), { method: "POST", body, fallback: "Unable to record the dispatch." })

/** Corrects a round's dispatch. */
export const updateSampleSubmission = (ctx: ApiContext, id: string, submissionId: string, body: DispatchBody) =>
  request<SampleRequestRecord>(ctx, at(id, `/submissions/${encodeURIComponent(submissionId)}`), {
    method: "PUT",
    body,
    fallback: "Unable to update the dispatch.",
  })

/** The buyer's decision on the latest round. */
export const saveSampleFeedback = (ctx: ApiContext, id: string, submissionId: string, body: FeedbackBody) =>
  request<SampleRequestRecord>(ctx, at(id, `/submissions/${encodeURIComponent(submissionId)}/feedback`), {
    method: "PUT",
    body,
    fallback: "Unable to record the buyer's feedback.",
  })

/** Takes back the latest round while the buyer has not answered it. */
export const deleteSampleSubmission = (ctx: ApiContext, id: string, submissionId: string) =>
  request<SampleRequestRecord>(ctx, at(id, `/submissions/${encodeURIComponent(submissionId)}`), {
    method: "DELETE",
    fallback: "Unable to take back the round.",
  })

/** The organization's active sample types (Sample Type Setup), by name. */
export const loadSampleTypeOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/merchandising/sample-type", (r) => String(r.name ?? ""), {
    name: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
  })

export const loadSizeOptions = (ctx: ApiContext, p: LoadParams) =>
  selectOptions(ctx, "/merchandising/size", (r) => String(r.sizeName ?? ""), {
    sizeName: p.query,
    isActive: true,
    pageNumber: p.page,
    pageSize: p.limit,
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
