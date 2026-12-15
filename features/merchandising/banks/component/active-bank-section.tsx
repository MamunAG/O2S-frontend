"use client"

import { useMemo, useState } from "react"
import { MoreHorizontal, Plus } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns } from "@/components/app-audit-columns"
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
  type PaginationMeta,
  type BankFilterValues,
  type BankRecord,
} from "../bank.types"

const ALL_STATUS_VALUE = "__all_statuses__"

type ActiveBankSectionProps = {
  data: BankRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: BankFilterValues
  onFilterChange: (nextValues: BankFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onEdit: (id: string) => void
  onDelete: (bank: BankRecord) => void
  /** The Country filter's pages. */
  loadCountryOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
}

function getStatusLabel(bank: BankRecord) {
  if (bank.deleted_at) return "Deleted"
  return bank.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(bank: BankRecord) {
  if (bank.deleted_at) return "destructive" as const
  return bank.isActive === false ? ("outline" as const) : ("secondary" as const)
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
  bank,
  onEdit,
  onDelete,
}: {
  bank: BankRecord
  onEdit: (id: string) => void
  onDelete: (bank: BankRecord) => void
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
        <DropdownMenuItem onSelect={() => onEdit(bank.id)}>Edit bank</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(bank)}>
          Delete bank
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveBankSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
  loadCountryOptions,
}: ActiveBankSectionProps) {
  // The picked country's label, kept while the filter still names it.
  const [pickedCountry, setPickedCountry] = useState<AppComboboxOption | null>(null)
  const countryValue = pickedCountry?.value === filters.countryId ? pickedCountry : null

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No banks found"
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
          <div className="flex items-center gap-2">
            <div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/3">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                {(row.original.name?.trim() || "?").charAt(0).toUpperCase()}
              </span>
            </div>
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
    ...appAuditColumns<BankRecord>(),
    {
      id: "actions",
      header: () => <span className="pr-4">Actions</span>,
      cell: ({ row }) => (
        <div className="pr-4 text-right">
          <RowActions bank={row.original} onEdit={onEdit} onDelete={onDelete} />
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
      title="No banks found"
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
      getRowId={(bank) => bank.id}
      emptyState={emptyState}
      columnClassNames={{
        bank: "h-8 py-1",
        country: "h-8 py-1",
        swift: "h-8 py-1",
        contact: "h-8 py-1",
        status: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 py-1",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterBankName",
              label: "Name",
              kind: "text",
              value: filters.name,
              placeholder: "Bank or branch",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "filterBankSwift",
              label: "SWIFT",
              kind: "text",
              value: filters.swiftCode,
              placeholder: "SWIFT / BIC",
              onValueChange: (swiftCode) => onFilterChange({ ...filters, swiftCode }),
            },
            {
              id: "filterBankCountry",
              label: "Country",
              kind: "custom",
              control: (
                <AppCombobox
                  value={countryValue}
                  onValueChange={(option) => {
                    setPickedCountry(option)
                    onFilterChange({ ...filters, countryId: option?.value ?? "" })
                  }}
                  loadItems={loadCountryOptions}
                  initialLimit={10}
                  searchLimit={10}
                  inputProps={{ id: "filterBankCountry" }}
                  placeholder="All countries"
                  loadingMessage="Loading countries..."
                  emptyMessage="No countries match your search."
                  showClear={Boolean(filters.countryId)}
                  inputClassName="h-7 w-full min-w-0 rounded-md text-xs"
                />
              ),
            },
            {
              id: "filterBankStatus",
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
            <RowActions bank={bank} onEdit={onEdit} onDelete={onDelete} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(bank)} className="rounded-full px-3 py-1">{getStatusLabel(bank)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={bank} />
          </div>
        </article>
      )}
    />
  )
}
