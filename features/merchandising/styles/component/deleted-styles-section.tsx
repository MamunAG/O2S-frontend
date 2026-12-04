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
import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines, formatAuditDateTime } from "@/components/app-audit-columns"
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
  type StyleAccessRules,
  type StyleFilterValues,
  type StyleRecord,
} from "../style.types"

export type DeletedStyleActionMode = "restore" | "permanent"

type DeletedStylesSectionProps = {
  data: StyleRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: StyleFilterValues
  access: StyleAccessRules
  loadBuyerOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onFilterChange: (nextValues: StyleFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (record: StyleRecord, mode: DeletedStyleActionMode) => void
}

function getBuyerLabel(record: StyleRecord) {
  return record.buyer?.name?.trim() || "No buyer"
}

function getDeletedByLabel(record: StyleRecord) {
  const user = record.deleted_by_user?.name?.trim() || record.deleted_by_id?.trim() || ""
  return user ? `Deleted by ${user}` : "Deleted item"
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
  record,
  onOpenAction,
}: {
  record: StyleRecord
  onOpenAction: (record: StyleRecord, mode: DeletedStyleActionMode) => void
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
        <DropdownMenuItem onSelect={() => onOpenAction(record, "restore")}>Restore style</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(record, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedStylesSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadBuyerOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: DeletedStylesSectionProps) {
  const [pickedBuyer, setPickedBuyer] = useState<AppComboboxOption | null>(null)
  // Shown only while it is the buyer filtered by, so Reset and an organization switch clear it too.
  const filterBuyer = pickedBuyer?.value === filters.buyerId ? pickedBuyer : null
  const filtersActive = Object.values(filters).some((value) => value.trim())
  // The API asks for Delete on the Style menu for both restore and permanent delete.
  const canAct = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted styles found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<StyleRecord>[]>(() => [
    {
      id: "style",
      header: "Style",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.styleNo}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.styleName || "-"}</p>
        </div>
      ),
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{getBuyerLabel(row.original)}</span>,
    },
    ...appAuditColumns<StyleRecord>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => (
        <div>
          <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deleted_at)}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{getDeletedByLabel(row.original)}</p>
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) =>
        canAct ? (
          <div className="pr-4 text-right">
            <RowActions record={row.original} onOpenAction={onOpenAction} />
          </div>
        ) : (
          <div className="pr-4 text-right text-xs text-slate-400 dark:text-slate-500">No actions</div>
        ),
    },
  ], [canAct, onOpenAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No deleted styles found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : "Soft deleted styles will appear here when users remove them."
      }
    />
  )

  return (
    <AppDataSection
      title="Deleted styles"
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
      getRowId={(record) => record.id}
      emptyState={emptyState}
      mobileSkeletonClassName="h-28 rounded-2xl"
      columnClassNames={{
        style: "h-8 py-1",
        buyer: "h-8 py-1",
        deleted: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 py-1",
      }}
      headerBadges={
        <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
          {meta?.total ?? data.length} deleted
        </Badge>
      }
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "deletedStyleBuyer",
              label: "Buyer",
              kind: "custom",
              control: (
                <AppCombobox
                  value={filterBuyer}
                  onValueChange={(buyer) => {
                    setPickedBuyer(buyer)
                    onFilterChange({ ...filters, buyerId: buyer?.value ?? "" })
                  }}
                  loadItems={loadBuyerOptions}
                  initialLimit={10}
                  searchLimit={10}
                  inputProps={{ id: "deletedStyleBuyer" }}
                  placeholder="All buyers"
                  loadingMessage="Loading buyers..."
                  emptyMessage="No buyers match your search."
                  showClear={Boolean(filters.buyerId)}
                  inputClassName="h-7 w-full min-w-0 rounded-md text-xs"
                  contentClassName="rounded-lg"
                />
              ),
            },
            {
              id: "deletedStyleNo",
              label: "Style No",
              kind: "text",
              value: filters.styleNo,
              placeholder: "Input style no",
              onValueChange: (styleNo) => onFilterChange({ ...filters, styleNo }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.styleNo}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{record.styleName || "-"}</p>
            </div>
            {canAct ? <RowActions record={record} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getBuyerLabel(record)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={record} />
            <p>Deleted At: {formatAuditDateTime(record.deleted_at)}</p>
            <p>{getDeletedByLabel(record)}</p>
          </div>
        </article>
      )}
    />
  )
}
