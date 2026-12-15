"use client"

import { useMemo, type ReactNode } from "react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns } from "@/components/app-audit-columns"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS, type AppDataFilterField } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"

export type HrDisplayColumn<T> = {
  id: string
  header: string
  render: (record: T) => ReactNode
}

/**
 * The kind of table section:
 * - `active`: the page's main list (R15): no header bar, the card starts with its filters.
 * - `secondary`: a list under it (deleted, inactive, closed, this session's …) (R14): a header with its title and one
 *   count badge, collapsible and collapsed at first.
 * - `panel`: a list of its own that stays open (a header, no count badge, not collapsible).
 */
// R22: the row menu column is narrow and pinned to the right at every width.
const PINNED_ACTIONS_CLASS =
  "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950"

export type HrSectionKind = "active" | "secondary" | "panel"

export function HrRecordsSection<T>({
  kind,
  title,
  description,
  countLabel = "deleted",
  count,
  data,
  loading,
  columns: displayColumns,
  getRowId,
  search,
  searchLabel = "Search",
  searchPlaceholder = "Search records",
  onSearchChange,
  filterFields = [],
  onReset,
  headerActions,
  page = 1,
  totalPages = 1,
  pageSize,
  onPageChange,
  onPageSizeChange,
  emptyMessage = "No records found.",
  renderMobileItem,
}: {
  kind: HrSectionKind
  /** The header's title: `secondary` and `panel` only (an `active` section has no header, R15). */
  title?: string
  /** A one-line note in Bangla the table cannot show elsewhere (R13, R34); `secondary` and `panel` only. */
  description?: string
  /** `secondary`: the badge after the title, "<n> <countLabel>" (default "deleted"). */
  countLabel?: string
  /** `secondary`: the count in the badge when the list is paged (the total, not this page's rows). */
  count?: number
  data: T[]
  loading?: boolean
  columns: HrDisplayColumn<T>[]
  getRowId: (record: T) => string
  search?: string
  searchLabel?: string
  searchPlaceholder?: string
  /** A text filter that applies once typing pauses (R1a); the section also goes back to page 1. */
  onSearchChange?: (value: string) => void
  /** More filters after the search box (selects and comboboxes apply at once, R1a). */
  filterFields?: AppDataFilterField[]
  /** Reset: clears the search by default; pass this when there are other filters to clear too. */
  onReset?: () => void
  headerActions?: ReactNode
  page?: number
  totalPages?: number
  pageSize?: number
  onPageChange?: (page: number) => void
  onPageSizeChange?: (size: number) => void
  emptyMessage?: string
  renderMobileItem?: (record: T) => ReactNode
}) {
  const columns = useMemo<ColumnDef<T>[]>(() => {
    const own: ColumnDef<T>[] = displayColumns.map((column) => ({
      id: column.id,
      header: column.id === "actions" ? () => <span className="sr-only">{column.header || "Actions"}</span> : column.header,
      cell: ({ row }) => column.render(row.original),
    }))
    // R27: every HR list gets Created / Updated (who over when), before Actions (or at the end)
    const audit = appAuditColumns<T>()
    const actionsAt = own.findIndex((column) => column.id === "actions")
    return actionsAt === -1 ? [...own, ...audit] : [...own.slice(0, actionsAt), ...audit, ...own.slice(actionsAt)]
  }, [displayColumns])

  // Mobile cards (R25, R27): the actions top right, every other column as "Header: value", then the audit lines.
  const mobileItem = useMemo(() => {
    if (renderMobileItem) return renderMobileItem
    const actions = displayColumns.find((column) => column.id === "actions")
    const rest = displayColumns.filter((column) => column.id !== "actions")
    function HrMobileCard(record: T) {
      return (
        <div className="min-w-0 space-y-1.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1 break-words">{rest[0]?.render(record)}</div>
            {actions ? <div className="shrink-0">{actions.render(record)}</div> : null}
          </div>
          {rest.slice(1).map((column) => (
            <div key={column.id} className="flex min-w-0 gap-2">
              <span className="w-24 shrink-0 text-slate-500 dark:text-slate-400">{column.header}</span>
              <div className="min-w-0 flex-1 break-words">{column.render(record)}</div>
            </div>
          ))}
          <div className="space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            <AppAuditLines record={record as object} />
          </div>
        </div>
      )
    }
    return HrMobileCard
  }, [displayColumns, renderMobileItem])

  const summary = data.length ? `${data.length} record${data.length === 1 ? "" : "s"} on this page` : emptyMessage
  const fields: AppDataFilterField[] = [
    ...(onSearchChange
      ? [
          {
            id: `${(title ?? "records").replace(/\s/g, "")}-search`,
            label: searchLabel,
            kind: "text" as const,
            value: search ?? "",
            placeholder: searchPlaceholder,
            onValueChange: (value: string) => {
              onSearchChange(value)
              onPageChange?.(1)
            },
          },
        ]
      : []),
    ...filterFields,
  ]
  const filters = fields.length ? (
    <AppDataFilterForm
      fields={fields}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={
        onReset ??
        (() => {
          onSearchChange?.("")
          onPageChange?.(1)
        })
      }
    />
  ) : undefined
  const empty = <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">{emptyMessage}</p>
  const withHeader = kind !== "active"

  return (
    <AppDataSection
      title={withHeader ? title : undefined}
      description={withHeader ? description : undefined}
      data={data}
      columns={columns}
      columnClassNames={{ ...APP_AUDIT_COLUMN_CLASS_NAMES, actions: PINNED_ACTIONS_CLASS }}
      loading={loading}
      filters={filters}
      headerActions={withHeader ? headerActions : undefined}
      headerBadges={
        kind === "secondary" ? (
          <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
            {count ?? data.length} {countLabel}
          </Badge>
        ) : undefined
      }
      collapsible={kind === "secondary"}
      defaultCollapsed={kind === "secondary"}
      pageSummary={summary}
      page={page}
      totalPages={totalPages}
      pageSize={pageSize}
      pageSizeOptions={pageSize ? [5, 10, 25, 50] : undefined}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      getRowId={getRowId}
      emptyState={empty}
      mobileEmptyState={empty}
      renderMobileItem={(record) => mobileItem(record)}
    />
  )
}
