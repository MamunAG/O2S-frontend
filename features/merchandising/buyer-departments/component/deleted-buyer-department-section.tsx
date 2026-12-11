"use client"

import { useMemo, useState } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"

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
  type BuyerDepartmentFilterValues,
  type BuyerDepartmentRecord,
} from "../buyer-department.types"

const ALL_STATUS_VALUE = "__all_deleted_statuses__"

export type DeletedBuyerDepartmentActionMode = "restore" | "permanent"

type DeletedBuyerDepartmentSectionProps = {
  data: BuyerDepartmentRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BuyerDepartmentFilterValues
  onFilterChange: (nextValues: BuyerDepartmentFilterValues) => void
  /** The Buyer filter\'s pages (the organization\'s active buyers). */
  loadBuyerOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (buyerDepartment: BuyerDepartmentRecord, mode: DeletedBuyerDepartmentActionMode) => void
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
  buyerDepartment,
  onOpenAction,
}: {
  buyerDepartment: BuyerDepartmentRecord
  onOpenAction: (buyerDepartment: BuyerDepartmentRecord, mode: DeletedBuyerDepartmentActionMode) => void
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
        <DropdownMenuItem onSelect={() => onOpenAction(buyerDepartment, "restore")}>Restore buyer department</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(buyerDepartment, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedBuyerDepartmentSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  onFilterChange,
  loadBuyerOptions,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: DeletedBuyerDepartmentSectionProps) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted buyer departments found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  // The picked buyer shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  const [pickedBuyer, setPickedBuyer] = useState<AppComboboxOption | null>(null)
  const buyerValue = pickedBuyer?.value === filters.buyerId ? pickedBuyer : null

  const columns = useMemo<ColumnDef<BuyerDepartmentRecord>[]>(() => [
    {
      id: "buyerDepartment",
      header: "Buyer department",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {(row.original.name?.trim() || "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.name}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.buyerName || "-"}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => <span className="block truncate text-xs text-slate-700 dark:text-slate-200">{row.original.buyerName || "-"}</span>,
    },
    {
      id: "description",
      header: "Description",
      cell: ({ row }) => (
        <span className="block truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.description ?? undefined}>
          {row.original.description || "-"}
        </span>
      ),
    },
    // R27: the same Created / Updated columns as the active table, then Deleted At
    ...appAuditColumns<BuyerDepartmentRecord>(),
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
          <RowActions buyerDepartment={row.original} onOpenAction={onOpenAction} />
        </div>
      ),
    },
  ], [onOpenAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState title="No deleted buyer departments found" description="Try clearing or relaxing the current filters." />
  )

  return (
    <AppDataSection
      title="Deleted buyer departments"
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
      getRowId={(buyerDepartment) => buyerDepartment.id}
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
              id: "deletedBuyerDepartmentName",
              label: "Name",
              kind: "text",
              value: filters.name,
              placeholder: "Input buyer department name",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "deletedBuyerDepartmentBuyer",
              label: "Buyer",
              kind: "custom",
              control: (
                <AppCombobox
                  value={buyerValue}
                  onValueChange={(option) => {
                    setPickedBuyer(option)
                    onFilterChange({ ...filters, buyerId: option?.value ?? "" })
                  }}
                  loadItems={loadBuyerOptions}
                  initialLimit={10}
                  searchLimit={10}
                  inputProps={{ id: "deletedBuyerDepartmentBuyer" }}
                  placeholder="All buyers"
                  loadingMessage="Loading buyers..."
                  emptyMessage="No buyers match your search."
                  showClear={Boolean(filters.buyerId)}
                  inputClassName="h-7 w-full min-w-0 rounded-md text-xs"
                />
              ),
            },
            {
              id: "deletedBuyerDepartmentStatus",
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
      renderMobileItem={(buyerDepartment) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{buyerDepartment.name}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{buyerDepartment.buyerName || "-"}</p>
            </div>
            <RowActions buyerDepartment={buyerDepartment} onOpenAction={onOpenAction} />
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={buyerDepartment} />
            <p>Deleted At: {formatAuditDateTime(buyerDepartment.deleted_at)}</p>
          </div>
        </article>
      )}
    />
  )
}
