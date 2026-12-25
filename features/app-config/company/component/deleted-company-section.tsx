"use client"

import { useMemo } from "react"

import { MoreHorizontal, Trash2 } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns, formatAuditDateTime } from "@/components/app-audit-columns"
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

import { EMPTY_FILTERS, type CompanyFilterValues, type CompanyRecord, type PaginationMeta } from "../company.types"

const ALL_STATUS_VALUE = "__all_deleted_statuses__"

export type DeletedCompanyActionMode = "restore" | "permanent"

type DeletedCompanySectionProps = {
  data: CompanyRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: CompanyFilterValues
  onFilterChange: (nextValues: CompanyFilterValues) => void
  onPageChange: (nextPage: number | ((current: number) => number)) => void
  onLimitChange: (nextPageSize: number) => void
  onOpenAction: (company: CompanyRecord, mode: DeletedCompanyActionMode) => void
}


function getStatusLabel(company: CompanyRecord) {
  return company.deleted_at ? "Deleted" : company.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(company: CompanyRecord) {
  if (company.deleted_at) return "destructive" as const
  return company.isActive === false ? "outline" as const : "secondary" as const
}

function RowActions({
  company,
  onOpenAction,
}: {
  company: CompanyRecord
  onOpenAction: (company: CompanyRecord, mode: DeletedCompanyActionMode) => void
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
        <DropdownMenuItem onSelect={() => onOpenAction(company, "restore")}>Restore company</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onOpenAction(company, "permanent")}>
          Delete permanently
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function EmptyState({
  title,
  description,
}: {
  title: string
  description: string
}) {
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

export function DeletedCompanySection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onOpenAction,
}: DeletedCompanySectionProps) {
  const deletedPageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No deleted companies found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<CompanyRecord>[]>(() => [
    {
      id: "company",
      header: "Company",
      cell: ({ row }) => (
        <div className="pl-4">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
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
      id: "code",
      header: "Code",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.code || "-"}</span>,
    },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.contact || "-"}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <Badge variant={getStatusTone(row.original)} className="rounded-full px-3 py-1">{getStatusLabel(row.original)}</Badge>,
    },
    ...appAuditColumns<CompanyRecord>(),
    {
      id: "deleted",
      header: "Deleted At",
      cell: ({ row }) => <p className="text-xs text-slate-700 dark:text-slate-200">{formatAuditDateTime(row.original.deleted_at)}</p>,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions company={row.original} onOpenAction={onOpenAction} />
        </div>
      ),
    },
  ], [onOpenAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  const emptyState = (
    <EmptyState
      title="No deleted companies found"
      description="Try clearing or relaxing the current filters."
    />
  )

  return (
    <AppDataSection
      title="Deleted companies"
      collapsible
      defaultCollapsed
      data={data}
      columns={columns}
      loading={loading}
      pageSummary={deletedPageSummary}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      pageSizeOptions={[5, 10, 25, 50]}
      onPageChange={(nextPage) => onPageChange(nextPage)}
      onPageSizeChange={(nextPageSize) => {
        onLimitChange(nextPageSize)
        onPageChange(1)
      }}
      getRowId={(company) => company.id}
      emptyState={emptyState}
      columnClassNames={{
        company: "h-8 py-1",
        code: "h-8 py-1",
        contact: "h-8 py-1",
        status: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        deleted: "h-8 py-1",
        actions: "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white px-1 py-1 dark:border-white/10 dark:bg-slate-950",
      }}
      mobileSkeletonClassName="h-28 rounded-2xl"
      headerBadges={
        <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-[11px]">
          {meta?.total ?? data.length} deleted
        </Badge>
      }
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "deletedCompanyName",
              label: "Company name",
              kind: "text",
              value: filters.name,
              placeholder: "Input company name",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "deletedCompanyDisplayName",
              label: "Display name",
              kind: "text",
              value: filters.displayName,
              placeholder: "Input display name",
              onValueChange: (displayName) => onFilterChange({ ...filters, displayName }),
            },
            {
              id: "deletedCompanyStatus",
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
      renderMobileItem={(company) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{company.name}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{company.displayName}</p>
            </div>
            <RowActions company={company} onOpenAction={onOpenAction} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(company)} className="rounded-full px-3 py-1">{getStatusLabel(company)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{company.code || "No code"}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <AppAuditLines record={company} />
            <p>Deleted: {formatAuditDateTime(company.deleted_at)}</p>
            <p>Email: {company.email || "-"}</p>
          </div>
        </article>
      )}
    />
  )
}
