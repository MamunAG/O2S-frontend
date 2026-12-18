"use client"

// Any kind of document without a report of its own (approval-document-registry.tsx): its plain fields, and the size
// of each list.

import { formatAuditDateTime } from "@/components/app-audit-columns"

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

export function GenericDocumentReport({ view }: { view: unknown }) {
  const record = view && typeof view === "object" ? (view as Record<string, unknown>) : null
  if (!record) return <p className="text-sm text-slate-500">This document has nothing to show.</p>
  // A view wrapping one object ({ budget }) shows that object's fields.
  const values = Object.values(record)
  const inner = values.length === 1 && values[0] && typeof values[0] === "object" && !Array.isArray(values[0]) ? (values[0] as Record<string, unknown>) : record
  const entries = Object.entries(inner).filter(([key]) => !key.toLowerCase().endsWith("id") && key !== "id")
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
