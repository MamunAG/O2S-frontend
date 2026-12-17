// Labels and badge colours of the Approvals page, the document approval panel and the screens that show a status.

import type { ApprovalActionType, ApprovalLevelState, ApprovalRequestStatus, ApprovalStatus } from "./approvals.types"

const DOCUMENT_STATUS_LABEL: Record<ApprovalStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  RETURNED: "Returned",
  REJECTED: "Rejected",
}

const REQUEST_STATUS_LABEL: Record<ApprovalRequestStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  RETURNED: "Returned",
  REJECTED: "Rejected",
  CANCELLED: "Withdrawn",
}

const ACTION_LABEL: Record<ApprovalActionType, string> = {
  SUBMIT: "Submitted",
  APPROVE: "Approved",
  RETURN: "Returned for correction",
  REJECT: "Rejected",
  CANCEL: "Withdrawn",
}

const LEVEL_STATE_LABEL: Record<ApprovalLevelState, string> = {
  DONE: "Approved",
  CURRENT: "Deciding now",
  WAITING: "Waiting",
  SKIPPED: "Skipped",
  RETURNED: "Returned",
  REJECTED: "Rejected",
}

const TONE = {
  slate: "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200",
  amber: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  orange: "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200",
  red: "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
  blue: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200",
}

export const documentStatusLabel = (status?: string | null) =>
  DOCUMENT_STATUS_LABEL[(status || "DRAFT") as ApprovalStatus] ?? status ?? "Draft"

export function documentStatusClassName(status?: string | null) {
  switch (status) {
    case "SUBMITTED":
      return TONE.amber
    case "APPROVED":
      return TONE.emerald
    case "RETURNED":
      return TONE.orange
    case "REJECTED":
      return TONE.red
    default:
      return TONE.slate
  }
}

export const requestStatusLabel = (status: string) => REQUEST_STATUS_LABEL[status as ApprovalRequestStatus] ?? status

export function requestStatusClassName(status: string) {
  switch (status) {
    case "PENDING":
      return TONE.amber
    case "APPROVED":
      return TONE.emerald
    case "RETURNED":
      return TONE.orange
    case "REJECTED":
      return TONE.red
    default:
      return TONE.slate
  }
}

export const actionLabel = (action: string) => ACTION_LABEL[action as ApprovalActionType] ?? action

export function actionClassName(action: string) {
  switch (action) {
    case "SUBMIT":
      return TONE.blue
    case "APPROVE":
      return TONE.emerald
    case "RETURN":
      return TONE.orange
    case "REJECT":
      return TONE.red
    default:
      return TONE.slate
  }
}

export const levelStateLabel = (state: string) => LEVEL_STATE_LABEL[state as ApprovalLevelState] ?? state

export function levelStateClassName(state: string) {
  switch (state) {
    case "DONE":
      return TONE.emerald
    case "CURRENT":
      return TONE.amber
    case "RETURNED":
      return TONE.orange
    case "REJECTED":
      return TONE.red
    default:
      return TONE.slate
  }
}

/** The document can't be changed while it waits for a decision, once approved or once rejected. */
export const isApprovalLocked = (status?: string | null) => status === "SUBMITTED" || status === "APPROVED" || status === "REJECTED"

/** It may be sent for approval: a draft, or one returned for correction. */
export const canSubmitForApproval = (status?: string | null) => !status || status === "DRAFT" || status === "RETURNED"

/** "Level 2 of 3", or "" when no level is pending. */
export function levelText(currentLevel: number, levelCount: number, status: string) {
  if (status !== "PENDING" || currentLevel <= 0) return ""
  return levelCount > 0 ? `Level ${currentLevel} of ${levelCount}` : `Level ${currentLevel}`
}
