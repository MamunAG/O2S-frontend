"use client"

// The audit columns every index table shows, the active and the deleted section alike (new-page skill, R27):
// Created (Created By over Created At) and Updated (Updated By over Updated At) — the dates with their time. A record gets these names from the
// adapter (lib/o2s/crud.ts withAuditNames: created_by_user, created_at, updated_by_user, updated_at); a screen on
// its own O2S routes may carry O2S's names (createdByName, createdDate, …), which are read as well.

import type { ColumnDef } from "@tanstack/react-table"

import { cn } from "@/lib/utils"

type AuditUser = { name?: string | null } | null | undefined

/** The audit fields a record may carry: code-crafter's names (crudRules) or O2S's own. */
export type AppAuditFields = {
  created_by_user?: AuditUser
  updated_by_user?: AuditUser
  created_at?: string | null
  updated_at?: string | null
  createdByName?: string | null
  updatedByName?: string | null
  createdDate?: string | null
  updatedDate?: string | null
}

const DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" })

/** A date with its time ("Dec 4, 2026, 10:35 AM"); "-" when there is none. */
export function formatAuditDateTime(value?: string | null) {
  if (!value) return "-"
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : DATE_TIME_FORMAT.format(parsed)
}

/** Any record: the audit fields are all optional and read safely, whatever else the record holds. */
function audit(record: unknown): AppAuditFields {
  return (record ?? {}) as AppAuditFields
}

function createdBy(record: AppAuditFields) {
  return record.created_by_user?.name?.trim() || record.createdByName?.trim() || "-"
}
function createdAt(record: AppAuditFields) {
  return record.created_at ?? record.createdDate ?? null
}
function updatedBy(record: AppAuditFields) {
  return record.updated_by_user?.name?.trim() || record.updatedByName?.trim() || "-"
}
function updatedAt(record: AppAuditFields) {
  return record.updated_at ?? record.updatedDate ?? null
}

// The shared table is table-fixed at full width: the cells wrap ("Dec 4, 2026," / "10:35 AM") instead of spilling
// into the next column, so the audit columns never widen the page (R25).
const CELL_CLASS = "wrap-break-word text-xs text-slate-700 dark:text-slate-200"

/** Who, then when, one under the other in one cell. */
function AuditCell({ by, at }: { by: string; at?: string | null }) {
  return (
    <div className="min-w-0">
      <p className={cn(CELL_CLASS, "font-medium")}>{by}</p>
      <p className="wrap-break-word text-[11px] text-slate-500 dark:text-slate-400">{formatAuditDateTime(at)}</p>
    </div>
  )
}

/**
 * The two audit columns: Created (Created By over Created At) and Updated (Updated By over Updated At). Put them
 * after the record's own columns, before Actions.
 */
export function appAuditColumns<T>(): ColumnDef<T>[] {
  return [
    {
      id: "created",
      header: "Created",
      cell: ({ row }) => <AuditCell by={createdBy(audit(row.original))} at={createdAt(audit(row.original))} />,
    },
    {
      id: "updated",
      header: "Updated",
      cell: ({ row }) => <AuditCell by={updatedBy(audit(row.original))} at={updatedAt(audit(row.original))} />,
    },
  ]
}

/** Spread into AppDataSection's columnClassNames: the audit cells sized as the template's. */
export const APP_AUDIT_COLUMN_CLASS_NAMES = {
  created: "h-8 py-1",
  updated: "h-8 py-1",
} as const

/** The same in a mobile card (renderMobileItem): who and when on one line each. */
export function AppAuditLines({ record: value }: { record: object }) {
  const record = audit(value)
  return (
    <>
      <p>Created: {createdBy(record)} · {formatAuditDateTime(createdAt(record))}</p>
      <p>Updated: {updatedBy(record)} · {formatAuditDateTime(updatedAt(record))}</p>
    </>
  )
}
