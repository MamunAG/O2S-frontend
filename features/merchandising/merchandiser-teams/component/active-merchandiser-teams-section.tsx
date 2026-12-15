"use client"

import { useMemo } from "react"
import { MoreHorizontal, UsersRound } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { PINNED_ACTIONS_CLASS } from "@/features/merchandising/payments/component/payment-common"
import type { PaymentAccessRules } from "@/features/merchandising/payments/use-payment-documents"
import { cn } from "@/lib/utils"

import {
  EMPTY_FILTERS,
  type MerchandiserTeamFilterValues,
  type MerchandiserTeamRecord,
  type PaginationMeta,
} from "../merchandiser-team.types"
import { MerchandiserTeamFilters, type MerchandiserTeamFilterLoaders } from "./merchandiser-team-filters"

export type MerchandiserTeamRowAction = "open" | "delete"

/** Active / Inactive. */
export function TeamStatusBadge({ isActive, className }: { isActive?: boolean; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2 py-0 text-[11px]",
        isActive === false
          ? "border-slate-300 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300"
          : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
        className,
      )}
    >
      {isActive === false ? "Inactive" : "Active"}
    </Badge>
  )
}

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: MerchandiserTeamRecord, action: MerchandiserTeamRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: MerchandiserTeamRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{access.canUpdate ? "Edit team" : "View team"}</DropdownMenuItem>
        {access.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete team
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const TWO_LINES = "h-8 py-1"

export function ActiveMerchandiserTeamsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  filterLoaders,
  access,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onAction,
}: RowActionHandlers & {
  data: MerchandiserTeamRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: MerchandiserTeamFilterValues
  filterLoaders: MerchandiserTeamFilterLoaders
  onFilterChange: (next: MerchandiserTeamFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No merchandiser teams found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<MerchandiserTeamRecord>[]>(
    () => [
      {
        id: "team",
        header: "Team",
        cell: ({ row }) => (
          <div className="max-w-52 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.name}>
              {row.original.name || "-"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.description ?? undefined}>
              {row.original.description || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "leader",
        header: "Team Leader",
        cell: ({ row }) => (
          <p className="max-w-48 truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.teamLeaderName ?? undefined}>
            {row.original.teamLeaderName || "-"}
          </p>
        ),
      },
      {
        id: "members",
        header: "Members",
        cell: ({ row }) => (
          <div className="max-w-64">
            <p className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">{row.original.memberCount}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.memberNames ?? undefined}>
              {row.original.memberNames || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "buyers",
        header: "Buyers",
        cell: ({ row }) => (
          <div className="max-w-64">
            <p className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">{row.original.buyerCount}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.buyerNames ?? undefined}>
              {row.original.buyerNames || "-"}
            </p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <TeamStatusBadge isActive={row.original.isActive} />,
      },
      ...appAuditColumns<MerchandiserTeamRecord>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex justify-center">
            <RowActions record={row.original} access={access} onAction={onAction} />
          </div>
        ),
      },
    ],
    [access, onAction],
  )

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  return (
    // No title: the active section has no header bar (R15).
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
      onPageSizeChange={(nextPageSize) => {
        onLimitChange(nextPageSize)
        onPageChange(1)
      }}
      getRowId={(record) => record.id}
      emptyState={
        <LcEmptyState
          icon={<UsersRound className="size-5" />}
          title="No merchandiser teams found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Set up a team of merchandisers and the buyers it handles with the New button."
                : "No merchandiser teams are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["team"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        team: TWO_LINES,
        leader: TWO_LINES,
        members: TWO_LINES,
        buyers: TWO_LINES,
        status: TWO_LINES,
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <MerchandiserTeamFilters
          idPrefix="filterTeam-"
          filters={filters}
          loaders={filterLoaders}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.name || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                Leader: {record.teamLeaderName || "-"}
              </p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <TeamStatusBadge isActive={record.isActive} className="px-3 py-1" />
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p className="truncate">
              {record.memberCount} member(s): {record.memberNames || "-"}
            </p>
            <p className="truncate">
              {record.buyerCount} buyer(s): {record.buyerNames || "-"}
            </p>
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
