"use client"

import { useMemo, useState } from "react"
import { MoreHorizontal, UserRound } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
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

type RowActionHandlers = {
  access: BuyerAccessRules
  onEdit: (id: string) => void
  onDelete: (buyer: BuyerRecord) => void
}

type ActiveBuyersSectionProps = RowActionHandlers & {
  data: BuyerRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BuyerFilterValues
  loadCountryOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onFilterChange: (nextValues: BuyerFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

function formatDate(value?: string | null) {
  if (!value) return "Not available"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(parsed)
}

function getCountryLabel(buyer: BuyerRecord) {
  return buyer.country?.name?.trim() || "No country"
}

function getUserLabel(user?: { name?: string | null } | null, fallback?: string | null) {
  return user?.name?.trim() || fallback?.trim() || ""
}

function getStatusLabel(buyer: BuyerRecord) {
  if (buyer.deleted_at) return "Deleted"
  return buyer.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(buyer: BuyerRecord) {
  if (buyer.deleted_at) return "destructive" as const
  return buyer.isActive === false ? ("outline" as const) : ("secondary" as const)
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel: string
  /** Leave out for a state without a button. */
  onAction?: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <UserRound className="size-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
      {onAction ? (
        <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

function RowActions({ buyer, access, onEdit, onDelete }: RowActionHandlers & { buyer: BuyerRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(buyer.id)}>Edit buyer</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(buyer)}>
            Delete buyer
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveBuyersSection({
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
  onEdit,
  onDelete,
}: ActiveBuyersSectionProps) {
  const [pickedCountry, setPickedCountry] = useState<AppComboboxOption | null>(null)
  // Shown only while it is the country filtered by, so Reset and an organization switch clear it too.
  const filterCountry = pickedCountry?.value === filters.countryId ? pickedCountry : null
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No buyers found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<BuyerRecord>[]>(() => [
    {
      id: "name",
      header: "Buyer",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {(row.original.name?.trim() || "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.name}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.displayName}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.contact || "-"}</span>,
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
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={getStatusTone(row.original)} className="rounded-full px-2 py-0">
          {getStatusLabel(row.original)}
        </Badge>
      ),
    },
    {
      id: "created",
      header: "Created",
      cell: ({ row }) => {
        const creator = getUserLabel(row.original.created_by_user, row.original.created_by_id)
        return (
          <div>
            <p className="text-xs text-slate-700 dark:text-slate-200">{formatDate(row.original.created_at)}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {creator ? `Created by ${creator}` : "No creator metadata"}
            </p>
          </div>
        )
      },
    },
    {
      id: "updated",
      header: "Updated",
      cell: ({ row }) => {
        if (!row.original.updated_by_id && !row.original.updated_by_user) {
          return <p className="text-xs text-slate-500 dark:text-slate-400">Not edited yet</p>
        }

        const editor = getUserLabel(row.original.updated_by_user, row.original.updated_by_id)
        return (
          <div>
            <p className="text-xs text-slate-700 dark:text-slate-200">{formatDate(row.original.updated_at)}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {editor ? `Updated by ${editor}` : "No editor metadata"}
            </p>
          </div>
        )
      },
    },
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) =>
        access.canUpdate || access.canDelete ? (
          <div className="pr-4 text-right">
            <RowActions buyer={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
          </div>
        ) : (
          <div className="pr-4 text-right text-xs text-slate-400 dark:text-slate-500">No actions</div>
        ),
    },
  ], [access, onDelete, onEdit])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No buyers found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first buyer to get started."
            : "No buyer records are available for the selected organization."
      }
      actionLabel="Reset"
      onAction={filtersActive ? clearFilters : undefined}
    />
  )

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
      getRowId={(buyer) => buyer.id}
      emptyState={emptyState}
      columnClassNames={{
        name: "h-8 py-1",
        contact: "h-8 py-1",
        email: "h-8 py-1",
        country: "h-8 py-1",
        status: "h-8 py-1",
        created: "h-8 py-1",
        updated: "h-8 py-1",
        actions: "h-8 py-1",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterBuyerName",
              label: "Buyer name",
              kind: "text",
              value: filters.name,
              placeholder: "Input buyer name",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "filterBuyerDisplayName",
              label: "Display name",
              kind: "text",
              value: filters.displayName,
              placeholder: "Input display name",
              onValueChange: (displayName) => onFilterChange({ ...filters, displayName }),
            },
            {
              id: "filterBuyerCountry",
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
                  inputProps={{ id: "filterBuyerCountry" }}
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
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
                {(buyer.name?.trim() || "?").charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{buyer.name}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{buyer.displayName}</p>
              </div>
            </div>
            {access.canUpdate || access.canDelete ? (
              <RowActions buyer={buyer} access={access} onEdit={onEdit} onDelete={onDelete} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(buyer)} className="rounded-full px-3 py-1">{getStatusLabel(buyer)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getCountryLabel(buyer)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Contact: {buyer.contact || "-"}</p>
            <p>Email: {buyer.email || "-"}</p>
            <p>Created: {formatDate(buyer.created_at)}</p>
          </div>
        </article>
      )}
    />
  )
}
