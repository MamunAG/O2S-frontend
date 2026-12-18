"use client"

// Approval Setup's list: a row per chain (document type + the user whose documents it approves, or "All users" =
// the default), with its levels and approvers in one line. By type, the default first (the API's order).

import { useCallback, useMemo } from "react"
import { Eye, MoreHorizontal, Pencil, ShieldCheck, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns } from "@/components/app-audit-columns"
import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import { loadApproverOptions, type ApiContext } from "../approvals.api"
import {
  EMPTY_APPROVAL_SETUP_FILTERS,
  type ApprovalDocumentType,
  type ApprovalSetup,
  type ApprovalSetupFilters,
} from "../approvals.types"

const ALL = "__all__"
const DEFAULT_OPTION = { value: "default", label: "All users (default)", description: "The default chains" }

type PageMeta = { total: number; page: number; limit: number; totalPages: number }

export const setupUserLabel = (setup: ApprovalSetup) =>
  setup.userId ? setup.fullName?.trim() || setup.userName || setup.userId : "All users (default)"

function ActiveBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2 py-0 text-[11px]",
        active
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          : "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300",
      )}
    >
      {active ? "Active" : "Inactive"}
    </Badge>
  )
}

function RowActions({
  setup,
  canUpdate,
  canDelete,
  onOpen,
  onDelete,
}: {
  setup: ApprovalSetup
  canUpdate: boolean
  canDelete: boolean
  onOpen: (setup: ApprovalSetup) => void
  onDelete: (setup: ApprovalSetup) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onOpen(setup)}>
          {canUpdate ? <Pencil className="size-3.5" /> : <Eye className="size-3.5" />} {canUpdate ? "Edit" : "View"}
        </DropdownMenuItem>
        {canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(setup)}>
            <Trash2 className="size-3.5" /> Delete
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ApprovalSetupSection({
  ctx,
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  filterUserLabel,
  types,
  canUpdate,
  canDelete,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpen,
  onDelete,
}: {
  ctx: ApiContext
  data: ApprovalSetup[]
  meta: PageMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ApprovalSetupFilters
  filterUserLabel: string
  types: ApprovalDocumentType[]
  canUpdate: boolean
  canDelete: boolean
  onFilterChange: (filters: ApprovalSetupFilters, userLabel?: string) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onOpen: (setup: ApprovalSetup) => void
  onDelete: (setup: ApprovalSetup) => void
}) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No approval setups"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  // The user filter offers "All users (default)" first, then the organization's users.
  const loadUsers = useCallback(
    async (p: AppComboboxLoadParams) => {
      const result = await loadApproverOptions(ctx, p)
      const showDefault = p.page === 1 && (!p.query || DEFAULT_OPTION.label.toLowerCase().includes(p.query.toLowerCase()))
      return { ...result, items: showDefault ? [DEFAULT_OPTION, ...result.items] : result.items }
    },
    [ctx],
  )

  const columns = useMemo<ColumnDef<ApprovalSetup>[]>(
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
          <button
            type="button"
            className="block w-full truncate text-left text-xs font-semibold text-slate-950 hover:underline dark:text-slate-50"
            title={row.original.documentTypeTitle || row.original.documentType}
            onClick={() => onOpen(row.original)}
          >
            {row.original.documentTypeTitle || row.original.documentType}
          </button>
        ),
      },
      {
        id: "user",
        header: "User",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className={cn("truncate text-xs", row.original.userId ? "font-medium text-slate-800 dark:text-slate-100" : "italic text-slate-600 dark:text-slate-300")}>
              {setupUserLabel(row.original)}
            </p>
            {row.original.userId && row.original.email ? (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.email}</p>
            ) : null}
            {row.original.userId && row.original.isUserActive === false ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">Inactive user</p>
            ) : null}
          </div>
        ),
      },
      {
        id: "levels",
        header: "Levels",
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-slate-700 dark:text-slate-200">
            {row.original.levelCount} · {row.original.approverCount} approver(s)
          </span>
        ),
      },
      {
        id: "approvers",
        header: "Approvers",
        cell: ({ row }) => (
          <p className="line-clamp-2 text-xs wrap-break-word text-slate-700 dark:text-slate-200" title={row.original.approverSummary ?? undefined}>
            {row.original.approverSummary || "-"}
          </p>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <ActiveBadge active={row.original.isActive} />,
      },
      ...appAuditColumns<ApprovalSetup>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="pr-2 text-right">
            <RowActions setup={row.original} canUpdate={canUpdate} canDelete={canDelete} onOpen={onOpen} onDelete={onDelete} />
          </div>
        ),
      },
    ],
    [canDelete, canUpdate, limit, onDelete, onOpen, page],
  )

  const userValue = filters.userId
    ? filters.userId === DEFAULT_OPTION.value
      ? DEFAULT_OPTION
      : { value: filters.userId, label: filterUserLabel || filters.userId, description: "" }
    : null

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
      getRowId={(setup) => setup.id}
      leadingColumnIds={["sl", "document"]}
      columnResizeStorageKey="approval-setups"
      columnClassNames={{
        sl: "h-8 w-14 py-1",
        document: "h-8 w-40 py-1",
        user: "h-8 w-48 py-1",
        levels: "h-8 w-36 py-1",
        approvers: "h-8 w-72 py-1",
        status: "h-8 w-24 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions:
          "sticky right-0 z-10 h-8 w-10 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950",
      }}
      emptyState={
        <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-10 text-center dark:border-white/10 dark:bg-slate-950/60">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
            <ShieldCheck className="size-5" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">No approval setups</h3>
          <p className="mt-1 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
            ডকুমেন্টের ধরন বেছে প্রথমে “All users” ডিফল্ট চেইন তৈরি করুন, তারপর দরকার হলে নির্দিষ্ট ইউজারের জন্য আলাদা চেইন।
          </p>
        </div>
      }
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "setupSearch",
              label: "Search",
              kind: "text",
              value: filters.search,
              placeholder: "User or approver",
              onValueChange: (search) => onFilterChange({ ...filters, search }),
            },
            {
              id: "setupType",
              label: "Document",
              kind: "select",
              value: filters.documentType || ALL,
              options: [{ value: ALL, label: "All documents" }, ...types.map((type) => ({ value: type.documentType, label: type.title }))],
              onValueChange: (value) => onFilterChange({ ...filters, documentType: value === ALL ? "" : value }),
            },
            {
              id: "setupUser",
              label: "User",
              kind: "custom",
              control: (
                <AppCombobox
                  value={userValue}
                  onValueChange={(picked) => onFilterChange({ ...filters, userId: picked?.value ?? "" }, picked?.label ?? "")}
                  loadItems={loadUsers}
                  placeholder="Every chain"
                  inputClassName="h-7 w-full min-w-0 rounded-md px-2 text-xs"
                  renderItem={(item) => (
                    <div className="min-w-0">
                      <p className="truncate">{item.label}</p>
                      {item.description ? <p className="truncate text-[11px] font-normal text-slate-500">{item.description}</p> : null}
                    </div>
                  )}
                />
              ),
            },
            {
              id: "setupActive",
              label: "Status",
              kind: "select",
              value: filters.isActive || ALL,
              options: [
                { value: ALL, label: "All statuses" },
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ],
              onValueChange: (value) => onFilterChange({ ...filters, isActive: value === ALL ? "" : (value as "true" | "false") }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={() => onFilterChange(EMPTY_APPROVAL_SETUP_FILTERS, "")}
        />
      }
      renderMobileItem={(setup) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(setup)}>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{setup.documentTypeTitle || setup.documentType}</p>
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{setupUserLabel(setup)}</p>
              {setup.approverSummary ? <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{setup.approverSummary}</p> : null}
            </button>
            <RowActions setup={setup} canUpdate={canUpdate} canDelete={canDelete} onOpen={onOpen} onDelete={onDelete} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <ActiveBadge active={setup.isActive} />
            <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
              {setup.levelCount} level(s) · {setup.approverCount} approver(s)
            </Badge>
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={setup} />
          </div>
        </article>
      )}
    />
  )
}
