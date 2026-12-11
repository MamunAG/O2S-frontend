// M-13 calls of Job Entry on the O2S routes (/api/v1/{organizationId}/merchandising/job/...) through GMT costing's
// `request`, so lib/o2s passes them through (with the top bar's factory: Job is a factory-based screen) and only turns
// the answer into { success, message, data }. Each answers the job as the API now has it (its JobDto).

import { request, type ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"

import type { JobAmendmentRecord, JobFile } from "./job.types"

export type { ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
export { downloadAttachment, saveBlob, uploadFile } from "@/features/merchandising/gmt-costing/gmt-costing.api"

const at = (id: string, path: string) => `/merchandising/job/${encodeURIComponent(id)}${path}`

/** What the confirmation and history routes answer that the editor reads (the rest of the JobDto is left alone). */
export type JobConfirmationAnswer = {
  isConfirmed?: boolean
  confirmedDate?: string | null
  confirmedByName?: string | null
  amendmentNo?: number | null
  lastAmendmentDate?: string | null
  amendments?: JobAmendmentRecord[]
}

/** The buyer confirmed the order on `date` (yyyy-MM-dd, not in the future). */
export const confirmJob = (ctx: ApiContext, id: string, date: string) =>
  request<JobConfirmationAnswer>(ctx, at(id, "/confirm"), { method: "PUT", body: { date: date || null }, fallback: "Unable to confirm the order." })

/** Back to unconfirmed: only while no amendment or correction exists. */
export const unconfirmJob = (ctx: ApiContext, id: string) =>
  request<JobConfirmationAnswer>(ctx, at(id, "/unconfirm"), { method: "PUT", fallback: "Unable to take the confirmation back." })

export type JobAmendmentEditValues = {
  reason: string
  date: string
  buyerReference: string
  file: JobFile | null
  buyerConfirmedDate: string
  buyerConfirmedByName: string
}

/**
 * Corrects a history row afterwards: the reason, and on an amendment its date, the buyer's reference, file and written
 * confirmation (the whole set: a field left empty is cleared). The job's lines are changed by saving the job, not here.
 */
export function updateJobAmendment(ctx: ApiContext, id: string, row: JobAmendmentRecord, values: JobAmendmentEditValues) {
  const correction = row.entryType === "CORRECTION"
  return request<JobConfirmationAnswer>(ctx, at(id, `/amendments/${encodeURIComponent(row.id)}`), {
    method: "PUT",
    body: {
      id: row.id,
      entryType: row.entryType,
      reason: values.reason.trim(),
      amendmentDate: correction ? null : values.date || null,
      buyerReference: correction ? null : values.buyerReference.trim() || null,
      fileAttachmentId: correction ? null : values.file?.id ?? null,
      buyerConfirmedDate: correction ? null : values.buyerConfirmedDate || null,
      buyerConfirmedByName: correction ? null : values.buyerConfirmedByName.trim() || null,
    },
    fallback: "Unable to save the amendment.",
  })
}
