"use client"

import { useMemo, useState } from "react"
import { MoreHorizontal, Shirt } from "lucide-react"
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
  type PaginationMeta,
  type StyleAccessRules,
  type StyleFilterValues,
  type StyleRecord,
} from "../style.types"

const CELL_TEXT_CLASS = "truncate text-xs text-slate-700 dark:text-slate-200"

// Fixed widths: the table grows to their sum and scrolls inside its card.
const COLUMN_CLASS_NAMES: Record<string, string> = {
  style: "sticky left-0 z-10 h-8 w-56 bg-white py-1 dark:bg-slate-950",
  buyer: "h-8 w-40 py-1",
  itemType: "h-8 w-32 py-1",
  department: "h-8 w-32 py-1",
  uom: "h-8 w-20 py-1",
  cm: "h-8 w-28 py-1",
  currency: "h-8 w-28 py-1",
  status: "h-8 w-24 py-1",
  created: "h-8 w-44 py-1",
  updated: "h-8 w-44 py-1",
  actions: "h-8 w-24 py-1",
}

type RowActionHandlers = {
  access: StyleAccessRules
  onEdit: (id: string) => void
  onDelete: (record: StyleRecord) => void
}

type ActiveStylesSectionProps = RowActionHandlers & {
  data: StyleRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: StyleFilterValues
  loadBuyerOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onFilterChange: (nextValues: StyleFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}

function formatDate(value?: string | null) {
  if (!value) return "Not available"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(parsed)
}

function getBuyerLabel(record: StyleRecord) {
  return record.buyer?.name?.trim() || "No buyer"
}

function getUserLabel(user?: { name?: string | null } | null, fallback?: string | null) {
  return user?.name?.trim() || fallback?.trim() || ""
}

function getStatusLabel(record: StyleRecord) {
  if (record.deleted_at) return "Deleted"
  return record.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(record: StyleRecord) {
  if (record.deleted_at) return "destructive" as const
  return record.isActive === false ? ("outline" as const) : ("secondary" as const)
}

function getImageUrl(record: StyleRecord) {
  return (
    record.image?.thumbnail_url?.trim() ||
    record.image?.public_url?.trim() ||
    record.image?.file_url?.trim() ||
    record.image?.file_path?.trim() ||
    ""
  )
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
        <Shirt className="size-5" />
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

/** The style's image, or the first letter of its number. `className` sets the box and letter sizes. */
function StyleThumbnail({ record, className }: { record: StyleRecord; className: string }) {
  const imageUrl = getImageUrl(record)

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 font-semibold text-slate-700 dark:border-white/10 dark:bg-white/3 dark:text-slate-200 ${className}`}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- O2S file URLs are not configured for next/image
        <img src={imageUrl} alt={record.styleNo || "Style image"} className="h-full w-full object-cover" />
      ) : (
        (record.styleNo?.trim() || "?").charAt(0).toUpperCase()
      )}
    </div>
  )
}

function RowActions({ record, access, onEdit, onDelete }: RowActionHandlers & { record: StyleRecord }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {access.canUpdate ? <DropdownMenuItem onSelect={() => onEdit(record.id)}>Edit style</DropdownMenuItem> : null}
        {access.canUpdate && access.canDelete ? <DropdownMenuSeparator /> : null}
        {access.canDelete ? (
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(record)}>
            Delete style
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveStylesSection({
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
  onEdit,
  onDelete,
}: ActiveStylesSectionProps) {
  const [pickedBuyer, setPickedBuyer] = useState<AppComboboxOption | null>(null)
  // Shown only while it is the buyer filtered by, so Reset and an organization switch clear it too.
  const filterBuyer = pickedBuyer?.value === filters.buyerId ? pickedBuyer : null
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No styles found"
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
          <div className="flex items-center gap-2">
            <StyleThumbnail record={row.original} className="size-7 text-[11px]" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.styleNo}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.styleName || "-"}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "buyer",
      header: "Buyer",
      cell: ({ row }) => <p className={`${CELL_TEXT_CLASS} font-medium`}>{getBuyerLabel(row.original)}</p>,
    },
    {
      id: "itemType",
      header: "Item Type",
      cell: ({ row }) => <p className={CELL_TEXT_CLASS}>{row.original.itemType || "-"}</p>,
    },
    {
      id: "department",
      header: "Department",
      cell: ({ row }) => <p className={CELL_TEXT_CLASS}>{row.original.productDepartment || "-"}</p>,
    },
    {
      id: "uom",
      header: "UOM",
      cell: ({ row }) => <p className={CELL_TEXT_CLASS}>{row.original.itemUom || "-"}</p>,
    },
    {
      id: "cm",
      header: () => <span className="block text-right">CM Sewing</span>,
      cell: ({ row }) => <p className={`${CELL_TEXT_CLASS} text-right`}>{row.original.cmSewing ?? "-"}</p>,
    },
    {
      id: "currency",
      header: "Currency",
      cell: ({ row }) => <p className={CELL_TEXT_CLASS}>{row.original.currency?.currencyName || "-"}</p>,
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
            <p className={CELL_TEXT_CLASS}>{formatDate(row.original.created_at)}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{creator ? `Created by ${creator}` : "-"}</p>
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
            <p className={CELL_TEXT_CLASS}>{formatDate(row.original.updated_at)}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{editor ? `Updated by ${editor}` : "-"}</p>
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
            <RowActions record={row.original} access={access} onEdit={onEdit} onDelete={onDelete} />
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
      title="No styles found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : access.canCreate
            ? "Create the first style to get started."
            : "No style records are available for the selected organization."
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
      getRowId={(record) => record.id}
      emptyState={emptyState}
      columnClassNames={COLUMN_CLASS_NAMES}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterStyleBuyer",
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
                  inputProps={{ id: "filterStyleBuyer" }}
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
              id: "filterStyleNo",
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
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <StyleThumbnail record={record} className="size-9 text-sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.styleNo}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{record.styleName || "-"}</p>
              </div>
            </div>
            {access.canUpdate || access.canDelete ? (
              <RowActions record={record} access={access} onEdit={onEdit} onDelete={onDelete} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(record)} className="rounded-full px-3 py-1">{getStatusLabel(record)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{getBuyerLabel(record)}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Created: {formatDate(record.created_at)}</p>
          </div>
        </article>
      )}
    />
  )
}
