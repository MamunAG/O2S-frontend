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
  type BuyerAccessRules,
  type BuyerFilterValues,
  type BuyerRecord,
  type PaginationMeta,
} from "../buyer.types"

export type DeletedBuyerActionMode = "restore" | "permanent"

type DeletedBuyersSectionProps = {
  data: BuyerRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BuyerFilterValues
  access: BuyerAccessRules
  loadCountryOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onFilterChange: (nextValues: BuyerFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (buyer: BuyerRecord, mode: DeletedBuyerActionMode) => void
}

function getCountryLabel(buyer: BuyerRecord) {
  return buyer.country?.name?.trim() || "No country"
}

function getDeletedByLabel(buyer: BuyerRecord) {
  const user = buyer.deleted_by_user?.name?.trim() || buyer.deleted_by_id?.trim() || ""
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
  buyer,
  onOpenAction,
}: {
  buyer: BuyerRecord
  onOpenAction: (buyer: BuyerRecord, mode: DeletedBuyerActionMode) => void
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
        <DropdownMenuItem onSelect={() => onOpenAction(buyer, "restore")}>Restore buyer</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(buyer, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedBuyersSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadCountryOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: DeletedBuyersSectionProps) {
  const [pickedCountry, setPickedCountry] = useState<AppComboboxOption | null>(null)
  // Shown only while it is the country filtered by, so Reset and an organization switch clear it too.
  const filterCountry = pickedCountry?.value === filters.countryId ? pickedCountry : null
  const filtersActive = Object.values(filters).some((value) => value.trim())
  // The API asks for Delete on the Buyer menu for both restore and permanent delete.
  const canAct = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted buyers found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<BuyerRecord>[]>(() => [
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => (
        <div className="pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.name}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.displayName}</p>
        </div>
      ),
    },
    {
      id: "email",
      header: "Email",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.email || "-"}</span>,
    },
    {
      id: "country",
      header: "Country",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{getCountryLabel(row.original)}</span>,
    },
    ...appAuditColumns<BuyerRecord>(),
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
            <RowActions buyer={row.original} onOpenAction={onOpenAction} />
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
      title="No deleted buyers found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : "Soft deleted buyers will appear here when users remove them."
      }
    />
  )

  return (
    <AppDataSection
      title="Deleted buyers"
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
      getRowId={(buyer) => buyer.id}
      emptyState={emptyState}
      mobileSkeletonClassName="h-28 rounded-2xl"
      columnClassNames={{
        buyer: "h-8 py-1",
        email: "h-8 py-1",
        country: "h-8 py-1",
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
              id: "deletedBuyerName",
              label: "Buyer name",
              kind: "text",
              value: filters.name,
              placeholder: "Input buyer name",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "deletedBuyerDisplayName",
              label: "Display name",
              kind: "text",
              value: filters.displayName,
              placeholder: "Input display name",
              onValueChange: (displayName) => onFilterChange({ ...filters, displayName }),
            },
            {
              id: "deletedBuyerCountry",
              label: "Country",
              kind: "custom",
              control: (
                <AppCombobox
                  value={filterCountry}
                  onValueChange={(country) => {
                    setPickedCountry(country)
                    onFilterChange({ ...filters, countryId: country?.value ?? "" })
                  }}
                  loadItems={loadCountryOptions}
                  initialLimit={10}
                  searchLimit={10}
                  inputProps={{ id: "deletedBuyerCountry" }}
                  placeholder="All countries"
                  loadingMessage="Loading countries..."
                  emptyMessage="No countries match your search."
                  showClear={Boolean(filters.countryId)}
                  inputClassName="h-7 w-full min-w-0 rounded-md text-xs"
                  contentClassName="rounded-lg"
                />
              ),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(buyer) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{buyer.name}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{buyer.displayName}</p>
            </div>
            {canAct ? <RowActions buyer={buyer} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getCountryLabel(buyer)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Email: {buyer.email || "-"}</p>
            <AppAuditLines record={buyer} />
            <p>Deleted At: {formatAuditDateTime(buyer.deleted_at)}</p>
            <p>{getDeletedByLabel(buyer)}</p>
          </div>
        </article>
      )}
    />
  )
}
