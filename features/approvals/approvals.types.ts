// The Approvals page and Approval Setup: the API's DocumentApproval / ApprovalLevel DTOs, field names as O2S sends them.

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

/** One approver row of Approval Setup. */
export type ApprovalLevelRow = {
  id: string
  documentType: string
  levelNo: number
  userId: string
  userName?: string | null
  fullName?: string | null
  email?: string | null
  isUserActive: boolean
  isActive: boolean
  remarks?: string | null
  createdDate?: string | null
  updatedDate?: string | null
  createdByName?: string | null
  updatedByName?: string | null
}

export type ApprovalDecision = "approve" | "return" | "reject" | "cancel"
