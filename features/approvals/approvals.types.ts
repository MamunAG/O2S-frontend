// The Approvals page and Approval Setup: the API's DocumentApproval / ApprovalSetup DTOs, field names as O2S sends them.

/** A document's own approval status (APPROVAL_STATUS on its table). */
export type ApprovalStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "RETURNED" | "REJECTED"

/** A submission's status. */
export type ApprovalRequestStatus = "PENDING" | "APPROVED" | "RETURNED" | "REJECTED" | "CANCELLED"

export type ApprovalActionType = "SUBMIT" | "APPROVE" | "RETURN" | "REJECT" | "CANCEL"

/** How a level stands on one submission. */
export type ApprovalLevelState = "DONE" | "CURRENT" | "WAITING" | "SKIPPED" | "RETURNED" | "REJECTED"

export type ApprovalBox = "WAITING" | "SUBMITTED" | "ACTED" | "ALL"

export type DocumentApprovalAction = {
  id: string
  levelNo: number
  action: ApprovalActionType
  comment?: string | null
  actedBy: string
  actedByName?: string | null
  actedDate: string
}

export type DocumentApprovalLevel = {
  levelNo: number
  state: ApprovalLevelState
  approverNames: string[]
  approvedByName?: string | null
  approvedDate?: string | null
}

export type DocumentApproval = {
  id: string
  documentType: string
  documentTypeTitle?: string | null
  link?: string | null
  documentId: string
  documentNo: string
  description?: string | null
  status: ApprovalRequestStatus
  currentLevel: number
  levelCount: number
  submittedBy: string
  submittedByName?: string | null
  submittedDate: string
  submitComment?: string | null
  completedBy?: string | null
  completedByName?: string | null
  completedDate?: string | null
  lastComment?: string | null
  canApprove: boolean
  canCancel: boolean
  /** The chain the submission follows: the submitter's own Approval Setup of the type, else the default one. */
  approvalSetupId?: string | null
  actions?: DocumentApprovalAction[] | null
  levels?: DocumentApprovalLevel[] | null
  createdDate?: string | null
  updatedDate?: string | null
  createdByName?: string | null
  updatedByName?: string | null
}

export type ApprovalDocumentType = {
  documentType: string
  title: string
  menuName: string
  link: string
  /** Chains of this type (the default one and the user-wise ones). */
  setupCount: number
  /** Whether an "All users" default chain exists. */
  hasDefault: boolean
  /** The most levels of a chain. */
  levelCount: number
  approverCount: number
}

export type DocumentApprovalSummary = {
  waiting: number
  submittedPending: number
  returnedRecently: number
}

/** GET /{id}/document: what the document's own view shows (its shape is the document type's). */
export type DocumentApprovalView = {
  documentType: string
  documentId: string
  view: unknown
}

export type ApprovalFilters = {
  documentType: string
  status: "" | ApprovalRequestStatus
  search: string
  fromSubmittedDate: string
  toSubmittedDate: string
}

export const EMPTY_APPROVAL_FILTERS: ApprovalFilters = {
  documentType: "",
  status: "",
  search: "",
  fromSubmittedDate: "",
  toSubmittedDate: "",
}

/** One approver of an Approval Setup chain (the detail rows): level + approver. */
export type ApprovalSetupLevel = {
  id?: string | null
  levelNo: number
  userId: string
  userName?: string | null
  fullName?: string | null
  email?: string | null
  isUserActive?: boolean
  isActive: boolean
  remarks?: string | null
}

/**
 * One Approval Setup (the master): a document type + the user whose documents the chain approves (null = all users,
 * the default chain), with its levels and approvers.
 */
export type ApprovalSetup = {
  id: string
  documentType: string
  documentTypeTitle?: string | null
  userId?: string | null
  userName?: string | null
  fullName?: string | null
  email?: string | null
  isUserActive?: boolean
  isActive: boolean
  remarks?: string | null
  levels: ApprovalSetupLevel[]
  levelCount: number
  approverCount: number
  approverSummary?: string | null
  createdDate?: string | null
  updatedDate?: string | null
  createdByName?: string | null
  updatedByName?: string | null
}

export type ApprovalSetupFilters = {
  documentType: string
  /** A user id, "default" = the "All users" chains, "" = every chain. */
  userId: string
  search: string
  isActive: "" | "true" | "false"
}

export const EMPTY_APPROVAL_SETUP_FILTERS: ApprovalSetupFilters = { documentType: "", userId: "", search: "", isActive: "" }

export type ApprovalDecision = "approve" | "return" | "reject" | "cancel"
