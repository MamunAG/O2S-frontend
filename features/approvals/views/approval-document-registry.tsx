"use client"

// The factory's frontend half: documentType → the report component the approval dialog shows for it, whatever the
// kind of document. The key is the backend's IApprovalDocument.DocumentType; the component reads the JSON its
// GetViewAsync returns. Each report loads on its own (next/dynamic), only when a document of its kind is opened.
//
// A new kind of document = its report file here + one line in APPROVAL_DOCUMENT_REPORTS:
//   "gmt-costing": GmtCostingReport,
//   "gmt-budget": GmtBudgetReport,
// A kind without one falls back to GenericDocumentReport (its plain fields).

import type { ComponentType } from "react"
import dynamic from "next/dynamic"

import { Skeleton } from "@/components/ui/skeleton"

import { GenericDocumentReport } from "./generic-document-report"

export type ApprovalDocumentReportProps = { view: unknown }

function ReportLoading() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-8 rounded-lg" />
      ))}
    </div>
  )
}

const GmtCostingReport = dynamic(() => import("./gmt-costing-report"), { loading: ReportLoading })
const GmtBudgetReport = dynamic(() => import("./gmt-budget-report"), { loading: ReportLoading })

export const APPROVAL_DOCUMENT_REPORTS: Record<string, ComponentType<ApprovalDocumentReportProps>> = {
  "gmt-costing": GmtCostingReport,
  "gmt-budget": GmtBudgetReport,
}

/** Whether a kind of document has a report of its own (else the generic one shows). */
export const hasApprovalDocumentReport = (documentType: string) => documentType in APPROVAL_DOCUMENT_REPORTS

/** The approval dialog's body: the report registered for the document's kind. */
export function ApprovalDocumentReport({ documentType, view }: { documentType: string; view: unknown }) {
  const Report = APPROVAL_DOCUMENT_REPORTS[documentType] ?? GenericDocumentReport
  return <Report view={view} />
}
