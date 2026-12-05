"use client"

import { useMemo, useState } from "react"
import { ClipboardList, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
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
  buyerLabel,
  EMPTY_FILTERS,
  formatSheetDay,
  type PaginationMeta,
  type TechnicalSheetAccessRules,
  type TechnicalSheetFilterValues,
  type TechnicalSheetRecord,
} from "../technical-sheet.types"

export type OptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
export type StyleOptionLoader = (
  params: AppComboboxLoadParams,
  buyerId?: string,
) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const FILTER_CONTROL_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

// R22: the row menu column is as narrow as its button and pinned to the right at every width.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

type RowActionHandlers = {
  access: TechnicalSheetAccessRules
  onEdit: (id: string) => void
  onDelete: (technicalSheet: TechnicalSheetRecord) => void
}

type ActiveTechnicalSheetsSectionProps = RowActionHandlers & {
  data: TechnicalSheetRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: TechnicalSheetFilterValues
  loadBuyerOptions: OptionLoader
  loadStyleOptions: StyleOptionLoader
  onFilterChange: (nextValues: TechnicalSheetFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

function initialOf(technicalSheet: TechnicalSheetRecord) {
  return (technicalSheet.technicalSheetNo?.trim() || "?").charAt(0).toUpperCase()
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
        <ClipboardList className="size-5" />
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

function RowActions({ technicalSheet, access, onEdit, onDelete }: RowActionHandlers & { technicalSheet: TechnicalSheetRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(technicalSheet.id)}>Edit technical sheet</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(technicalSheet)}>
            Delete technical sheet
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The filter row: every filter is a `TechnicalSheetParams` property. The style picker lists the picked buyer's styles
 * (every style while no buyer is picked) and is cleared when the buyer changes. Pickers apply at once, the sheet no
 * once typing pauses.
 */
function TechnicalSheetFilters({
  filters,
  loadBuyerOptions,
  loadStyleOptions,
  onFilterChange,
  onReset,
}: {
  filters: TechnicalSheetFilterValues
  loadBuyerOptions: OptionLoader
  loadStyleOptions: StyleOptionLoader
  onFilterChange: (next: TechnicalSheetFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<{ buyer: AppComboboxOption | null; style: AppComboboxOption | null }>({
    buyer: null,
    style: null,
  })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  const buyerValue = picked.buyer?.value === filters.buyerId ? picked.buyer : null
  const styleValue = picked.style?.value === filters.styleId ? picked.style : null
  const buyerId = filters.buyerId.trim()

  return (
    <AppDataFilterForm
      fields={[
        {
          id: "filterTechnicalSheetNo",
          label: "Technical sheet no",
          kind: "text",
          value: filters.technicalSheetNo,
          placeholder: "Input sheet no",
          onValueChange: (technicalSheetNo) => onFilterChange({ ...filters, technicalSheetNo }),
        },
        {
          id: "filterTechnicalSheetBuyer",
          label: "Buyer",
          kind: "custom",
          control: (
            <AppCombobox
              value={buyerValue}
              onValueChange={(option) => {
                setPicked({ buyer: option, style: null })
                onFilterChange({ ...filters, buyerId: option?.value ?? "", styleId: "" })
              }}
              loadItems={loadBuyerOptions}
              initialLimit={10}
              searchLimit={10}
              inputProps={{ id: "filterTechnicalSheetBuyer" }}
              placeholder="All buyers"
              loadingMessage="Loading buyers..."
              emptyMessage="No buyers match your search."
              showClear={Boolean(filters.buyerId)}
              inputClassName={FILTER_CONTROL_CLASS}
            />
          ),
        },
        {
          id: "filterTechnicalSheetStyle",
          label: "Style",
          kind: "custom",
          control: (
            <AppCombobox
              // a new buyer is a new style list
              key={buyerId || "all-buyers"}
              value={styleValue}
              onValueChange={(option) => {
                setPicked((current) => ({ ...current, style: option }))
                onFilterChange({ ...filters, styleId: option?.value ?? "" })
              }}
              loadItems={(params) => loadStyleOptions(params, buyerId || undefined)}
              initialLimit={10}
              searchLimit={10}
              inputProps={{ id: "filterTechnicalSheetStyle" }}
              placeholder="All styles"
              loadingMessage="Loading styles..."
              emptyMessage="No styles match your search."
              showClear={Boolean(filters.styleId)}
              inputClassName={FILTER_CONTROL_CLASS}
            />
          ),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}

export function ActiveTechnicalSheetsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  access,
  loadBuyerOptions,
  loadStyleOptions,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
}: ActiveTechnicalSheetsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  const hasActions = access.canUpdate || access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No technical sheets found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<TechnicalSheetRecord>[]>(() => [
    {
      id: "technicalSheetNo",
      header: "Technical sheet no",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
              {initialOf(row.original)}
            </span>
            <p
              className="min-w-0 truncate text-xs font-semibold text-slate-950 dark:text-slate-50"
              title={row.original.technicalSheetNo}
            >
              {row.original.technicalSheetNo}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => <p className="truncate text-xs">{buyerLabel(row.original) || "-"}</p>,
    },
    {
      id: "style",
      header: "Style",
      cell: ({ row }) => <p className="truncate text-xs">{row.original.style?.styleNo || "-"}</p>,
    },
    {
      id: "technicalDate",
      header: "Date",
      cell: ({ row }) => <p className="text-xs">{formatSheetDay(row.original.technicalDate)}</p>,
    },
    {
      id: "gsm",
      header: "Body / Neck GSM",
      cell: ({ row }) => (
        <p className="truncate text-xs">
          {row.original.bodyGsm || row.original.neckGsm ? `${row.original.bodyGsm || "-"} / ${row.original.neckGsm || "-"}` : "-"}
        </p>
      ),
    },
    {
      id: "sizeName",
      header: "Sizes",
      cell: ({ row }) => (
        <p className="truncate text-xs" title={row.original.sizeName ?? undefined}>
          {row.original.sizeName || "-"}
        </p>
      ),
    },
    ...appAuditColumns<TechnicalSheetRecord>(),
    ...(hasActions
      ? [
          {
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }) => (
              <div className="flex justify-center">
                <RowActions technicalSheet={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
              </div>
            ),
          } satisfies ColumnDef<TechnicalSheetRecord>,
        ]
      : []),
  ], [access, hasActions, onDelete, onEdit])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
  }

  const emptyState = (
    <EmptyState
      title="No technical sheets found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first technical sheet for a buyer's style to get started."
            : "No technical sheet records are available for the selected organization."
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
      getRowId={(technicalSheet) => technicalSheet.id}
      emptyState={emptyState}
      columnClassNames={{
        technicalSheetNo: "h-8 py-1",
        buyer: "h-8 py-1",
        style: "h-8 py-1",
        technicalDate: "h-8 py-1",
        gsm: "h-8 py-1",
        sizeName: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={
        <TechnicalSheetFilters
          filters={filters}
          loadBuyerOptions={loadBuyerOptions}
          loadStyleOptions={loadStyleOptions}
          onFilterChange={onFilterChange}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(technicalSheet) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">
                {initialOf(technicalSheet)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{technicalSheet.technicalSheetNo}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {[buyerLabel(technicalSheet), technicalSheet.style?.styleNo].filter(Boolean).join(" · ") || "No buyer / style"}
                </p>
              </div>
            </div>
            {hasActions ? (
              <RowActions technicalSheet={technicalSheet} access={access} onEdit={onEdit} onDelete={onDelete} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {technicalSheet.technicalDate ? (
              <Badge variant="outline" className="rounded-full px-3 py-1">{formatSheetDay(technicalSheet.technicalDate)}</Badge>
            ) : null}
            {technicalSheet.bodyGsm ? (
              <Badge variant="secondary" className="rounded-full px-3 py-1">Body {technicalSheet.bodyGsm}</Badge>
            ) : null}
            {technicalSheet.neckGsm ? (
              <Badge variant="secondary" className="rounded-full px-3 py-1">Neck {technicalSheet.neckGsm}</Badge>
            ) : null}
            {technicalSheet.sizeName ? (
              <Badge variant="outline" className="max-w-full truncate rounded-full px-3 py-1">{technicalSheet.sizeName}</Badge>
            ) : null}
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={technicalSheet} />
          </div>
        </article>
      )}
    />
  )
}
