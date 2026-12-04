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
  type ColorAccessRules,
  type ColorFilterValues,
  type ColorRecord,
  type PaginationMeta,
} from "../color.types"
import { getSwatchColor } from "../color-hex"

export type DeletedColorActionMode = "restore" | "permanent"

type DeletedColorsSectionProps = {
  data: ColorRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ColorFilterValues
  access: ColorAccessRules
  onFilterChange: (nextValues: ColorFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (color: ColorRecord, mode: DeletedColorActionMode) => void
}

function getDeletedByLabel(color: ColorRecord) {
  const user = color.deleted_by_user?.name?.trim() || color.deleted_by_id?.trim() || ""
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
  color,
  onOpenAction,
}: {
  color: ColorRecord
  onOpenAction: (color: ColorRecord, mode: DeletedColorActionMode) => void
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
        <DropdownMenuItem onSelect={() => onOpenAction(color, "restore")}>Restore color</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(color, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeletedColorsSection({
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
}: DeletedColorsSectionProps) {
  const filtersActive = Object.values(filters).some((value) => value.trim())
  // The API asks for Delete on the Color menu for both restore and permanent delete.
  const canAct = access.canDelete

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted colors found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ColorRecord>[]>(() => [
    {
      id: "color",
      header: "Color",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-2">
            <span
              className="size-7 shrink-0 rounded-full ring-1 ring-slate-900/10 dark:ring-white/10"
              style={{ backgroundColor: getSwatchColor(row.original.colorHexCode) }}
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.colorName}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.colorDisplayName?.trim() || "Not set"}</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "displayName",
      header: "Display name",
      cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-200">{row.original.colorDisplayName?.trim() || "Not set"}</span>,
    },
    {
      id: "hexCode",
      header: "Hex code",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.colorHexCode?.trim() || "Not set"}</span>,
    },
    ...appAuditColumns<ColorRecord>(),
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
            <RowActions color={row.original} onOpenAction={onOpenAction} />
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
      title="No deleted colors found"
      description={
        filtersActive
          ? "Try clearing or relaxing the current filters."
          : "Soft deleted colors will appear here when users remove them."
      }
    />
  )

  return (
    <AppDataSection
      title="Deleted colors"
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
      getRowId={(color) => color.id}
      emptyState={emptyState}
      mobileSkeletonClassName="h-28 rounded-2xl"
      columnClassNames={{
        color: "h-8 py-1",
        displayName: "h-8 py-1",
        hexCode: "h-8 py-1",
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
              id: "deletedColorName",
              label: "Color name",
              kind: "text",
              value: filters.colorName,
              placeholder: "Input color name",
              onValueChange: (colorName) => onFilterChange({ ...filters, colorName }),
            },
            {
              id: "deletedColorDisplayName",
              label: "Display name",
              kind: "text",
              value: filters.colorDisplayName,
              placeholder: "Input color display name",
              onValueChange: (colorDisplayName) => onFilterChange({ ...filters, colorDisplayName }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(color) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span
                className="size-9 shrink-0 rounded-full ring-1 ring-slate-900/10 dark:ring-white/10"
                style={{ backgroundColor: getSwatchColor(color.colorHexCode) }}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{color.colorName}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{color.colorDisplayName?.trim() || "Not set"}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{color.colorHexCode?.trim() || "Not set"}</p>
              </div>
            </div>
            {canAct ? <RowActions color={color} onOpenAction={onOpenAction} /> : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="destructive" className="rounded-full px-3 py-1">Deleted</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={color} />
            <p>Deleted At: {formatAuditDateTime(color.deleted_at)}</p>
            <p>{getDeletedByLabel(color)}</p>
          </div>
        </article>
      )}
    />
  )
}
