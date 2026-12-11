"use client"

import { useMemo, useState } from "react"
import { MoreHorizontal, Plus } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns } from "@/components/app-audit-columns"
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

const ALL_STATUS_VALUE = "__all_statuses__"

type ActiveBuyerDepartmentSectionProps = {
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
  onEdit: (id: string) => void
  onDelete: (buyerDepartment: BuyerDepartmentRecord) => void
}

function getStatusLabel(buyerDepartment: BuyerDepartmentRecord) {
  if (buyerDepartment.deleted_at) return "Deleted"
  return buyerDepartment.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(buyerDepartment: BuyerDepartmentRecord) {
  if (buyerDepartment.deleted_at) return "destructive" as const
  return buyerDepartment.isActive === false ? ("outline" as const) : ("secondary" as const)
}

function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel: string
  onAction: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Plus className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
      <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
        {actionLabel}
      </Button>
    </div>
  )
}

function RowActions({
  buyerDepartment,
  onEdit,
  onDelete,
}: {
  buyerDepartment: BuyerDepartmentRecord
  onEdit: (id: string) => void
  onDelete: (buyerDepartment: BuyerDepartmentRecord) => void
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
        <DropdownMenuItem onSelect={() => onEdit(buyerDepartment.id)}>Edit buyer department</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(buyerDepartment)}>
          Delete buyer department
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveBuyerDepartmentSection({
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
  onEdit,
  onDelete,
}: ActiveBuyerDepartmentSectionProps) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No buyer departments found"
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
          <div className="flex items-center gap-2">
            <div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/3">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                {(row.original.name?.trim() || "?").charAt(0).toUpperCase()}
              </span>
            </div>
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
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={getStatusTone(row.original)} className="rounded-full px-2 py-0">
          {getStatusLabel(row.original)}
        </Badge>
      ),
    },
    // R27: Created (who over when) and Updated (who over when), before Actions
    ...appAuditColumns<BuyerDepartmentRecord>(),
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) => (
        <div className="pr-4 text-right">
          <RowActions buyerDepartment={row.original} onEdit={onEdit} onDelete={onDelete} />
        </div>
      ),
    },
  ], [onDelete, onEdit])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No buyer departments found"
      description="Try clearing or relaxing the current filters."
      actionLabel="Reset"
      onAction={clearFilters}
    />
  )

  return (
    // No title: the active section has no header bar (R15) — its badges and any dropdown are in the page header.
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
      getRowId={(buyerDepartment) => buyerDepartment.id}
      emptyState={emptyState}
      columnClassNames={{
        buyerDepartment: "h-8 py-1",
        buyer: "h-8 py-1",
        description: "h-8 py-1",
        status: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 py-1",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterBuyerDepartmentName",
              label: "Name",
              kind: "text",
              value: filters.name,
              placeholder: "Input buyer department name",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "filterBuyerDepartmentBuyer",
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
                  inputProps={{ id: "filterBuyerDepartmentBuyer" }}
                  placeholder="All buyers"
                  loadingMessage="Loading buyers..."
                  emptyMessage="No buyers match your search."
                  showClear={Boolean(filters.buyerId)}
                  inputClassName="h-7 w-full min-w-0 rounded-md text-xs"
                />
              ),
            },
            {
              id: "filterBuyerDepartmentStatus",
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
            <RowActions buyerDepartment={buyerDepartment} onEdit={onEdit} onDelete={onDelete} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(buyerDepartment)} className="rounded-full px-3 py-1">{getStatusLabel(buyerDepartment)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={buyerDepartment} />
          </div>
        </article>
      )}
    />
  )
}
