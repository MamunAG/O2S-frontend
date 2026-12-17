"use client"

// The factory's frontend half: which component shows a kind of document in the approval dialog, by its
// `documentType` (the backend's IApprovalDocument.DocumentType). A new kind of document adds one line here, its view
// reading the JSON its backend GetViewAsync returns. A kind without one falls back to a plain list of the fields.

import type { ComponentType } from "react"

import { formatAuditDateTime } from "@/components/app-audit-columns"

import { GmtCostingApprovalView } from "./gmt-costing-approval-view"

export type ApprovalDocumentViewProps = { view: unknown }

export const APPROVAL_DOCUMENT_VIEWS: Record<string, ComponentType<ApprovalDocumentViewProps>> = {
  "gmt-costing": GmtCostingApprovalView,
}

const DATE_LIKE = /^\d{4}-\d{2}-\d{2}T/

function label(key: string) {
  return key
    .replace(/^lst/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase())
}

function text(value: unknown) {
  if (value === null || value === undefined || value === "") return "-"
  if (typeof value === "boolean") return value ? "Yes" : "No"
  if (typeof value === "string" && DATE_LIKE.test(value)) return formatAuditDateTime(value)
  return String(value)
}

/** Any document: its plain fields, and the size of each list. */
function GenericApprovalView({ view }: ApprovalDocumentViewProps) {
  const record = view && typeof view === "object" ? (view as Record<string, unknown>) : null
  if (!record) return <p className="text-sm text-slate-500">This document has nothing to show.</p>
  const entries = Object.entries(record).filter(([key]) => !key.toLowerCase().endsWith("id") && key !== "id")
  return (
    <dl className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(([key, value]) => (
        <div key={key} className="min-w-0 wrap-break-word">
          <dt className="inline text-slate-500 dark:text-slate-400">{label(key)}: </dt>
          <dd className="inline font-medium text-slate-900 dark:text-white">
            {Array.isArray(value) ? `${value.length} row(s)` : value && typeof value === "object" ? "…" : text(value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function ApprovalDocumentBody({ documentType, view }: { documentType: string; view: unknown }) {
  const View = APPROVAL_DOCUMENT_VIEWS[documentType] ?? GenericApprovalView
  return <View view={view} />
}
