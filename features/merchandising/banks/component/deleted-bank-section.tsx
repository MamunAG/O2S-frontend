"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppAuditLines, appAuditColumns, formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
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

import {
  EMPTY_FILTERS,
  type PaginationMeta,
  type BankFilterValues,
  type BankRecord,
} from "../bank.types"

const ALL_STATUS_VALUE = "__all_deleted_statuses__"

export type DeletedBankActionMode = "restore" | "permanent"

type DeletedBankSectionProps = {
  data: BankRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BankFilterValues
  onFilterChange: (nextValues: BankFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (bank: BankRecord, mode: DeletedBankActionMode) => void
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Trash2 className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
    </div>
  )
}

function RowActions({
  bank,
  onOpenAction,
}: {
  bank: BankRecord
  onOpenAction: (bank: BankRecord, mode: DeletedBankActionMode) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open deleted item actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onOpenAction(bank, "restore")}>Restore bank</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(bank, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedBankSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: DeletedBankSectionProps) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted banks found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<BankRecord>[]>(() => [
    {
      id: "bank",
      header: "Bank",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {(row.original.name?.trim() || "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.name}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.branchName || "Head office / no branch"}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "country",
      header: "Country",
      cell: ({ row }) => <span className="block truncate text-xs text-slate-700 dark:text-slate-200">{row.original.countryName || "-"}</span>,
    },
    {
      id: "swift",
      header: "SWIFT / Routing",
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate text-xs font-mono text-slate-700 dark:text-slate-200">{row.original.swiftCode || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.routingNo || "-"}</p>
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200">{row.original.contactPerson || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{[row.original.phone, row.original.email].filter(Boolean).join(" · ") || "-"}</p>
        </div>
      ),
    },
    // R27: the same Created / Updated columns as the active table, then Deleted At
    ...appAuditColumns<BankRecord>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deleted_at)}</p>,
    },
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) => (
        <div className="pr-4 text-right">
          <RowActions bank={row.original} onOpenAction={onOpenAction} />
        </div>
      ),
    },
  ], [onOpenAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState title="No deleted banks found" description="Try clearing or relaxing the current filters." />
  )

  return (
    <AppDataSection
      title="Deleted banks"
      collapsible
      defaultCollapsed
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
      getRowId={(bank) => bank.id}
      emptyState={emptyState}
      mobileSkeletonClassName="h-28 rounded-2xl"
      headerBadges={
        <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
          {meta?.total ?? data.length} deleted
        </Badge>
      }
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "deletedBankName",
              label: "Name",
              kind: "text",
              value: filters.name,
              placeholder: "Bank or branch",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "deletedBankStatus",
              label: "Status",
              kind: "select",
              value: filters.isActive || ALL_STATUS_VALUE,
              placeholder: "All statuses",
              options: [
                { value: ALL_STATUS_VALUE, label: "All statuses" },
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ],
              onValueChange: (value) => onFilterChange({ ...filters, isActive: value === ALL_STATUS_VALUE ? "" : value }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(bank) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{bank.name}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{[bank.branchName, bank.swiftCode, bank.countryName].filter(Boolean).join(" · ") || "-"}</p>
            </div>
            <RowActions bank={bank} onOpenAction={onOpenAction} />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={bank} />
            <p>Deleted At: {formatAuditDateTime(bank.deleted_at)}</p>
          </div>
        </article>
      )}
    />
  )
}
