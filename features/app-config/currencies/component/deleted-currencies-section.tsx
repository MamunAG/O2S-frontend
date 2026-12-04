"use client"

import { useMemo } from "react"
import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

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
  type CurrencyAccessRules,
  type CurrencyFilterValues,
  type CurrencyRecord,
  type PaginationMeta,
} from "../currency.types"

export type DeletedCurrencyActionMode = "restore" | "permanent"

type DeletedCurrenciesSectionProps = {
  data: CurrencyRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: CurrencyFilterValues
  access: CurrencyAccessRules
  onFilterChange: (nextValues: CurrencyFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (currency: CurrencyRecord, mode: DeletedCurrencyActionMode) => void
}

function getDeletedByLabel(currency: CurrencyRecord) {
  const user = currency.deleted_by_user?.name?.trim() || currency.deleted_by_id?.trim() || ""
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
  currency,
  onOpenAction,
}: {
  currency: CurrencyRecord
  onOpenAction: (currency: CurrencyRecord, mode: DeletedCurrencyActionMode) => void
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
        <DropdownMenuItem onSelect={() => onOpenAction(currency, "restore")}>Restore currency</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(currency, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedCurrenciesSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: DeletedCurrenciesSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  // The API asks for Delete on the Currency menu for both restore and permanent delete.
  const canAct = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted currencies found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<CurrencyRecord>[]>(() => [
    {
      id: "currency",
      header: "Currency",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.currencyName}>
            {row.original.currencyName}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.currencyCode} - {row.original.symbol}</p>
        </div>
      ),
    },
    ...appAuditColumns<CurrencyRecord>(),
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
            <RowActions currency={row.original} onOpenAction={onOpenAction} />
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
      title="No deleted currencies found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : "Soft deleted currencies will appear here when users remove them."
      }
    />
  )

  return (
    <AppDataSection
      title="Deleted currencies"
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
      getRowId={(currency) => currency.id}
      emptyState={emptyState}
      mobileSkeletonClassName="h-28 rounded-2xl"
      columnClassNames={{
        currency: "h-8 py-1",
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
              id: "deletedCurrencyName",
              label: "Currency name",
              kind: "text",
              value: filters.currencyName,
              placeholder: "Input currency name",
              onValueChange: (currencyName) => onFilterChange({ ...filters, currencyName }),
            },
            {
              id: "deletedCurrencyCode",
              label: "Currency code",
              kind: "text",
              value: filters.currencyCode,
              placeholder: "Input currency code",
              onValueChange: (currencyCode) => onFilterChange({ ...filters, currencyCode }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(currency) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{currency.currencyName}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{currency.currencyCode} - {currency.symbol}</p>
            </div>
            {canAct ? <RowActions currency={currency} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={currency} />
            <p>Deleted At: {formatAuditDateTime(currency.deleted_at)}</p>
            <p>{getDeletedByLabel(currency)}</p>
          </div>
        </article>
      )}
    />
  )
}
