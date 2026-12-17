"use client"

// The GMT costings table card: filters (they apply on their own), desktop table, mobile cards and pager.

import { useCallback, useMemo } from "react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns } from "@/components/app-audit-columns"
import { ClipboardCheck, Copy, Eye, FileSpreadsheet, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { AppDatePicker } from "@/components/app-date-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { documentStatusClassName, documentStatusLabel, isApprovalLocked } from "@/features/approvals/approvals.utils"
import { cn } from "@/lib/utils"

import { loadBuyerOptions, loadStyleOptions, type ApiContext } from "../gmt-costing.api"
import { EMPTY_FILTERS, type AccessRules, type GmtCostingFilters, type GmtCostingListItem, type PageMeta } from "../gmt-costing.types"
import type { GmtCostingDialogMode } from "./gmt-costing-form-dialog"
import { formatDate, formatNumber, INPUT_CLASS, LookupCombobox } from "./gmt-ui"

const ALL_STATUS_VALUE = "__all__"
// Block-level: an inline date button leaves descender space under it, and Reset would sit lower than it.
const DATE_FILTER_CLASS = `${INPUT_CLASS} flex`
const CELL_TEXT_CLASS = "truncate text-xs text-slate-700 dark:text-slate-200"

// Fixed widths: the table grows to their sum and scrolls inside its card.
const COLUMN_CLASS_NAMES: Record<string, string> = {
  ...APP_AUDIT_COLUMN_CLASS_NAMES,
  sl: "h-8 w-14 py-1",
  costName: "h-8 w-56 py-1",
  buyer: "h-8 w-40 py-1",
  style: "h-8 w-44 py-1",
  techSheet: "h-8 w-32 py-1",
  costDate: "h-8 w-28 py-1",
  shipDate: "h-8 w-28 py-1",
  fob: "h-8 w-24 py-1",
  qty: "h-8 w-28 py-1",
  status: "h-8 w-24 py-1",
  approval: "h-8 w-28 py-1",
  // pinned to the right at every width, so the row menu is always in reach
  actions: "sticky right-0 z-10 h-8 w-10 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950",
}

type RowHandlers = {
  access: AccessRules
  onOpen: (mode: GmtCostingDialogMode, id: string) => void
  onSheet: (item: GmtCostingListItem) => void
  onApproval: (item: GmtCostingListItem) => void
  onDelete: (item: GmtCostingListItem) => void
}

type ActiveGmtCostingSectionProps = RowHandlers & {
  ctx: ApiContext
  data: GmtCostingListItem[]
  meta: PageMeta | null
  page: number
  limit: number
  loading: boolean
  filters: GmtCostingFilters
  onFilterChange: (filters: GmtCostingFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
}

function StatusBadge({ item, className }: { item: GmtCostingListItem; className: string }) {
  return (
    <Badge variant={item.isActive ? "secondary" : "outline"} className={className}>
      {item.isActive ? "Active" : "Inactive"}
    </Badge>
  )
}

const APPROVAL_FILTER_OPTIONS = [
  { value: ALL_STATUS_VALUE, label: "All approvals" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "APPROVED", label: "Approved" },
  { value: "RETURNED", label: "Returned" },
  { value: "REJECTED", label: "Rejected" },
]

function ApprovalBadge({ item, className, onClick }: { item: GmtCostingListItem; className: string; onClick?: () => void }) {
  const badge = (
    <Badge variant="outline" className={cn(className, documentStatusClassName(item.approvalStatus))}>
      {documentStatusLabel(item.approvalStatus)}
    </Badge>
  )
  if (!onClick) return badge
  return (
    <button type="button" onClick={onClick} title="Open the approval" className="rounded-full">
      {badge}
    </button>
  )
}

function RowActions({ item, access, onOpen, onSheet, onApproval, onDelete }: RowHandlers & { item: GmtCostingListItem }) {
  // Locked while it waits for a decision, once approved or rejected (the API refuses the update: 409).
  const locked = isApprovalLocked(item.approvalStatus)
  const deletable = item.approvalStatus !== "SUBMITTED" && item.approvalStatus !== "APPROVED"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onOpen("view", item.id)}>
          <Eye className="size-3.5" /> View
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onSheet(item)}>
          <FileSpreadsheet className="size-3.5" /> Costing sheet
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onApproval(item)}>
          <ClipboardCheck className="size-3.5" /> Approval
        </DropdownMenuItem>
        {access.canUpdate && !locked ? (
          <DropdownMenuItem onSelect={() => onOpen("edit", item.id)}>
            <Pencil className="size-3.5" /> Edit
          </DropdownMenuItem>
        ) : null}
        {access.canCreate ? (
          <DropdownMenuItem onSelect={() => onOpen("copy", item.id)}>
            <Copy className="size-3.5" /> Copy as new
          </DropdownMenuItem>
        ) : null}
        {access.canDelete && deletable ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(item)}>
              <Trash2 className="size-3.5" /> Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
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
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Plus className="size-5" />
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

export function ActiveGmtCostingSection({
  ctx,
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
  onOpen,
  onSheet,
  onApproval,
  onDelete,
}: ActiveGmtCostingSectionProps) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No GMT costings found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<GmtCostingListItem>[]>(() => {
    const text = (id: string, header: string, value: (item: GmtCostingListItem) => string): ColumnDef<GmtCostingListItem> => ({
      id,
      header,
      cell: ({ row }) => <p className={CELL_TEXT_CLASS}>{value(row.original)}</p>,
    })
    const number = (id: string, header: string, value: (item: GmtCostingListItem) => string): ColumnDef<GmtCostingListItem> => ({
      id,
      header: () => <p className="text-right">{header}</p>,
      cell: ({ row }) => <p className={`${CELL_TEXT_CLASS} text-right tabular-nums`}>{value(row.original)}</p>,
    })

    return [
      {
        id: "sl",
        header: "SL",
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-slate-700 dark:text-slate-200">{(page - 1) * limit + row.index + 1}</span>
        ),
      },
      {
        id: "costName",
        header: "Cost Name",
        cell: ({ row }) => (
          <button
            type="button"
            title={row.original.costName}
            className="block w-full truncate text-left text-xs font-semibold text-slate-950 hover:underline dark:text-slate-50"
            onClick={() => onOpen(access.canUpdate && !isApprovalLocked(row.original.approvalStatus) ? "edit" : "view", row.original.id)}
          >
            {row.original.costName}
          </button>
        ),
      },
      text("buyer", "Buyer", (item) => item.buyerName || "-"),
      {
        id: "style",
        header: "Style",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className={CELL_TEXT_CLASS}>{row.original.styleNo || "-"}</p>
            {row.original.styleName ? (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.styleName}</p>
            ) : null}
          </div>
        ),
      },
      text("techSheet", "Tech Sheet", (item) => item.technicalSheetNo || "-"),
      text("costDate", "Cost Date", (item) => formatDate(item.costDate)),
      text("shipDate", "Ship Date", (item) => formatDate(item.shipDate)),
      number("fob", "FOB ($)", (item) => formatNumber(Number(item.gmtTotalCostFob) || 0)),
      number("qty", "Expected Qty", (item) => formatNumber(Number(item.expectedOrderQty) || 0, 0)),
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge item={row.original} className="rounded-full px-2 py-0" />,
      },
      {
        id: "approval",
        header: "Approval",
        cell: ({ row }) => (
          <ApprovalBadge item={row.original} className="rounded-full px-2 py-0 text-[11px]" onClick={() => onApproval(row.original)} />
        ),
      },
      ...appAuditColumns<GmtCostingListItem>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="pr-1 text-right">
            <RowActions item={row.original} access={access} onOpen={onOpen} onSheet={onSheet} onApproval={onApproval} onDelete={onDelete} />
          </div>
        ),
      },
    ]
  }, [access, limit, onApproval, onDelete, onOpen, onSheet, page])

  const buyerId = filters.buyer?.value
  const loadBuyers = useCallback((p: AppComboboxLoadParams) => loadBuyerOptions(ctx, p), [ctx])
  const loadStyles = useCallback((p: AppComboboxLoadParams) => loadStyleOptions(ctx, p, buyerId), [buyerId, ctx])

  const clearFilters = () => onFilterChange(EMPTY_FILTERS)

  return (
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
      getRowId={(item) => item.id}
      leadingColumnIds={["sl", "costName"]}
      columnClassNames={COLUMN_CLASS_NAMES}
      columnResizeStorageKey="gmt-costing-list"
      emptyState={
        <EmptyState
          title="No GMT costings found"
          description="Try clearing or relaxing the current filters."
          actionLabel="Reset"
          onAction={clearFilters}
        />
      }
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "gmtFilterCostName",
              label: "Cost name",
              kind: "text",
              value: filters.costName,
              placeholder: "Input cost name",
              onValueChange: (costName) => onFilterChange({ ...filters, costName }),
            },
            {
              id: "gmtFilterBuyer",
              label: "Buyer",
              kind: "custom",
              control: (
                <LookupCombobox
                  id="gmtFilterBuyer"
                  value={filters.buyer?.value}
                  label={filters.buyer?.label ?? ""}
                  loadItems={loadBuyers}
                  placeholder="All buyers"
                  inputClassName={INPUT_CLASS}
                  onChange={(buyer) => onFilterChange({ ...filters, buyer, style: null })}
                />
              ),
            },
            {
              id: "gmtFilterStyle",
              label: "Style",
              kind: "custom",
              control: (
                <LookupCombobox
                  key={buyerId ?? "any"}
                  id="gmtFilterStyle"
                  value={filters.style?.value}
                  label={filters.style?.label ?? ""}
                  loadItems={loadStyles}
                  placeholder="All styles"
                  inputClassName={INPUT_CLASS}
                  onChange={(style) => onFilterChange({ ...filters, style })}
                />
              ),
            },
            {
              id: "gmtFilterFrom",
              label: "Cost date from",
              kind: "custom",
              control: (
                <AppDatePicker
                  id="gmtFilterFrom"
                  value={filters.fromCostDate}
                  max={filters.toCostDate}
                  onValueChange={(fromCostDate) => onFilterChange({ ...filters, fromCostDate })}
                  className={DATE_FILTER_CLASS}
                />
              ),
            },
            {
              id: "gmtFilterTo",
              label: "Cost date to",
              kind: "custom",
              control: (
                <AppDatePicker
                  id="gmtFilterTo"
                  value={filters.toCostDate}
                  min={filters.fromCostDate}
                  onValueChange={(toCostDate) => onFilterChange({ ...filters, toCostDate })}
                  className={DATE_FILTER_CLASS}
                />
              ),
            },
            {
              id: "gmtFilterStatus",
              label: "Status",
              kind: "select",
              value: filters.isActive || ALL_STATUS_VALUE,
              placeholder: "All statuses",
              options: [
                { value: ALL_STATUS_VALUE, label: "All statuses" },
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ],
              onValueChange: (value) =>
                onFilterChange({ ...filters, isActive: value === "true" || value === "false" ? value : "" }),
            },
            {
              id: "gmtFilterApproval",
              label: "Approval",
              kind: "select",
              value: filters.approvalStatus || ALL_STATUS_VALUE,
              placeholder: "All approvals",
              options: APPROVAL_FILTER_OPTIONS,
              onValueChange: (value) => onFilterChange({ ...filters, approvalStatus: value === ALL_STATUS_VALUE ? "" : value }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={clearFilters}
        />
      }
      renderMobileItem={(item) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{item.costName}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {item.buyerName || "-"} · {item.styleNo || "-"}
              </p>
            </div>
            <RowActions item={item} access={access} onOpen={onOpen} onSheet={onSheet} onApproval={onApproval} onDelete={onDelete} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge item={item} className="rounded-full px-3 py-1" />
            <ApprovalBadge item={item} className="rounded-full px-3 py-1" onClick={() => onApproval(item)} />
            <Badge variant="outline" className="rounded-full px-3 py-1">Cost {formatDate(item.costDate)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">FOB {formatNumber(Number(item.gmtTotalCostFob) || 0)}</Badge>
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={item} />
          </div>
        </article>
      )}
    />
  )
}
