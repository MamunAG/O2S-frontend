"use client"

// The Approvals page's list: one box at a time (waiting for me, submitted by me, decided by me, all I may see), in
// the API's order (waiting = oldest first, the others newest first). A row opens the document dialog.

import { useMemo } from "react"
import Link from "@/components/app-link"
import { ClipboardCheck, ExternalLink, Eye, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns, formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { AppDatePicker } from "@/components/app-date-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import {
  EMPTY_APPROVAL_FILTERS,
  type ApprovalBox,
  type ApprovalDocumentType,
  type ApprovalFilters,
  type ApprovalRequestStatus,
  type DocumentApproval,
} from "../approvals.types"
import { levelText, requestStatusClassName, requestStatusLabel } from "../approvals.utils"

const ALL = "__all__"
const DATE_FILTER_CLASS = "flex h-7 w-full min-w-0 rounded-md px-2 text-xs"

const STATUS_OPTIONS: Array<{ value: ApprovalRequestStatus; label: string }> = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "RETURNED", label: "Returned" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Withdrawn" },
]

const EMPTY_TEXT: Record<ApprovalBox, { title: string; description: string }> = {
  WAITING: { title: "Nothing waits for you", description: "আপনি যে লেভেলে অনুমোদন করেন সেখানে পাঠানো ডকুমেন্ট এখানে দেখাবে, পুরোনোটা আগে।" },
  SUBMITTED: { title: "You have submitted nothing", description: "ডকুমেন্টের নিজের স্ক্রিন থেকে অনুমোদনের জন্য পাঠান (যেমন GMT Costing-এর সারির মেনু)।" },
  ACTED: { title: "You have decided on nothing yet", description: "আপনি যেগুলো অনুমোদন, ফেরত বা বাতিল করেছেন সেগুলো এখানে দেখাবে।" },
  ALL: { title: "No approvals", description: "আপনি দেখতে পারেন এমন সব জমা এখানে দেখাবে।" },
}

type PageMeta = { total: number; page: number; limit: number; totalPages: number }

function StatusBadge({ approval }: { approval: DocumentApproval }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", requestStatusClassName(approval.status))}>
      {requestStatusLabel(approval.status)}
    </Badge>
  )
}

function RowActions({ approval, onOpen }: { approval: DocumentApproval; onOpen: (approval: DocumentApproval) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onSelect={() => onOpen(approval)}>
          <Eye className="size-3.5" /> {approval.canApprove ? "Open and decide" : "Open"}
        </DropdownMenuItem>
        {approval.link ? (
          <DropdownMenuItem asChild>
            <Link href={approval.link} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-3.5" /> Open the document&apos;s screen
            </Link>
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ApprovalsSection({
  box,
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  types,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpen,
}: {
  box: ApprovalBox
  data: DocumentApproval[]
  meta: PageMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ApprovalFilters
  types: ApprovalDocumentType[]
  onFilterChange: (filters: ApprovalFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onOpen: (approval: DocumentApproval) => void
}) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No approvals"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<DocumentApproval>[]>(
    () => [
      {
        id: "sl",
        header: "SL",
        cell: ({ row }) => <span className="pl-2 text-xs tabular-nums text-slate-700 dark:text-slate-200">{(page - 1) * limit + row.index + 1}</span>,
      },
      {
        id: "document",
        header: "Document",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.documentTypeTitle || row.original.documentType}</p>
            <button
              type="button"
              title={row.original.documentNo}
              className="block w-full truncate text-left text-xs font-semibold text-slate-950 hover:underline dark:text-slate-50"
              onClick={() => onOpen(row.original)}
            >
              {row.original.documentNo}
            </button>
          </div>
        ),
      },
      {
        id: "description",
        header: "Description",
        cell: ({ row }) => (
          <p className="line-clamp-2 text-xs wrap-break-word text-slate-700 dark:text-slate-200" title={row.original.description ?? undefined}>
            {row.original.description || "-"}
          </p>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div className="min-w-0">
            <StatusBadge approval={row.original} />
            {row.original.canApprove ? (
              <p className="mt-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">Your decision</p>
            ) : null}
          </div>
        ),
      },
      {
        id: "level",
        header: "Level",
        cell: ({ row }) => (
          <span className="text-xs text-slate-700 dark:text-slate-200">
            {levelText(row.original.currentLevel, row.original.levelCount, row.original.status) ||
              (row.original.levelCount ? `${row.original.levelCount} level(s)` : "-")}
          </span>
        ),
      },
      {
        id: "submitted",
        header: "Submitted",
        cell: ({ row }) => (
          <div className="min-w-0 wrap-break-word">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.submittedByName || "-"}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatAuditDateTime(row.original.submittedDate)}</p>
          </div>
        ),
      },
      {
        id: "decided",
        header: "Decided",
        cell: ({ row }) =>
          row.original.completedDate ? (
            <div className="min-w-0 wrap-break-word">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.completedByName || "-"}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatAuditDateTime(row.original.completedDate)}</p>
            </div>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">-</span>
          ),
      },
      {
        id: "comment",
        header: "Last comment",
        cell: ({ row }) => (
          <p className="line-clamp-2 text-xs wrap-break-word text-slate-600 dark:text-slate-300" title={row.original.lastComment ?? undefined}>
            {row.original.lastComment || "-"}
          </p>
        ),
      },
      ...appAuditColumns<DocumentApproval>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="pr-2 text-right">
            <RowActions approval={row.original} onOpen={onOpen} />
          </div>
        ),
      },
    ],
    [limit, onOpen, page],
  )

  const reset = () => onFilterChange(EMPTY_APPROVAL_FILTERS)
  const empty = EMPTY_TEXT[box]

  return (
    <AppDataSection
      data={data}
      columns={columns}
      loading={loading}
      pageSummary={pageSummary}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      pageSizeOptions={[5, 10, 25, 50]}
      onPageChange={onPageChange}
      onPageSizeChange={(next) => {
        onLimitChange(next)
        onPageChange(1)
      }}
      getRowId={(approval) => approval.id}
      leadingColumnIds={["sl", "document"]}
      columnResizeStorageKey="document-approvals"
      columnClassNames={{
        sl: "h-8 w-14 py-1",
        document: "h-8 w-44 py-1",
        description: "h-8 w-64 py-1",
        status: "h-8 w-28 py-1",
        level: "h-8 w-28 py-1",
        submitted: "h-8 w-36 py-1",
        decided: "h-8 w-36 py-1",
        comment: "h-8 w-56 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions:
          "sticky right-0 z-10 h-8 w-10 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950",
      }}
      emptyState={
        <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-10 text-center dark:border-white/10 dark:bg-slate-950/60">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
            <ClipboardCheck className="size-5" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">{empty.title}</h3>
          <p className="mt-1 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">{empty.description}</p>
        </div>
      }
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "approvalSearch",
              label: "Search",
              kind: "text",
              value: filters.search,
              placeholder: "Number or description",
              onValueChange: (search) => onFilterChange({ ...filters, search }),
            },
            {
              id: "approvalType",
              label: "Document",
              kind: "select",
              value: filters.documentType || ALL,
              options: [{ value: ALL, label: "All documents" }, ...types.map((type) => ({ value: type.documentType, label: type.title }))],
              onValueChange: (value) => onFilterChange({ ...filters, documentType: value === ALL ? "" : value }),
            },
            {
              id: "approvalStatus",
              label: "Status",
              kind: "select",
              value: filters.status || ALL,
              options: [{ value: ALL, label: "All statuses" }, ...STATUS_OPTIONS],
              onValueChange: (value) =>
                onFilterChange({ ...filters, status: value === ALL ? "" : (value as ApprovalRequestStatus) }),
            },
            {
              id: "approvalFrom",
              label: "Submitted from",
              kind: "custom",
              control: (
                <AppDatePicker
                  id="approvalFrom"
                  value={filters.fromSubmittedDate}
                  max={filters.toSubmittedDate}
                  onValueChange={(fromSubmittedDate) => onFilterChange({ ...filters, fromSubmittedDate })}
                  className={DATE_FILTER_CLASS}
                />
              ),
            },
            {
              id: "approvalTo",
              label: "Submitted to",
              kind: "custom",
              control: (
                <AppDatePicker
                  id="approvalTo"
                  value={filters.toSubmittedDate}
                  min={filters.fromSubmittedDate}
                  onValueChange={(toSubmittedDate) => onFilterChange({ ...filters, toSubmittedDate })}
                  className={DATE_FILTER_CLASS}
                />
              ),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={reset}
        />
      }
      renderMobileItem={(approval) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(approval)}>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{approval.documentTypeTitle || approval.documentType}</p>
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{approval.documentNo}</p>
              {approval.description ? <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{approval.description}</p> : null}
            </button>
            <RowActions approval={approval} onOpen={onOpen} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge approval={approval} />
            {levelText(approval.currentLevel, approval.levelCount, approval.status) ? (
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                {levelText(approval.currentLevel, approval.levelCount, approval.status)}
              </Badge>
            ) : null}
            {approval.canApprove ? (
              <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 px-2 py-0 text-[11px] text-amber-800">
                Your decision
              </Badge>
            ) : null}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>
              Submitted: {approval.submittedByName || "-"} · {formatAuditDateTime(approval.submittedDate)}
            </p>
            {approval.lastComment ? <p className="line-clamp-2">Comment: {approval.lastComment}</p> : null}
            <AppAuditLines record={approval} />
          </div>
        </article>
      )}
    />
  )
}
