"use client"

import { useMemo } from "react"

import { MoreHorizontal, Plus } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns } from "@/components/app-audit-columns"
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

const ALL_STATUS_VALUE = "__all_statuses__"

type CompanyTableSectionProps = {
  data: CompanyRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: CompanyFilterValues
  onFilterChange: (nextValues: CompanyFilterValues) => void
  onPageChange: (nextPage: number | ((current: number) => number)) => void
  onLimitChange: (nextPageSize: number) => void
  onEdit: (companyId: string) => void
  onDelete: (company: CompanyRecord) => void
}

function getStatusLabel(company: CompanyRecord) {
  if (company.deleted_at) return "Deleted"
  return company.isActive === false ? "Inactive" : "Active"
}

function getStatusTone(company: CompanyRecord) {
  if (company.deleted_at) return "destructive" as const
  return company.isActive === false ? "outline" as const : "secondary" as const
}

function getCompanyImageUrl(company: CompanyRecord) {
  return (
    company.image?.thumbnail_url?.trim() ||
    company.image?.public_url?.trim() ||
    company.image?.file_url?.trim() ||
    company.image?.file_path?.trim() ||
    ""
  )
}

function CompanyAvatar({ company, className, textClassName }: { company: CompanyRecord; className: string; textClassName: string }) {
  const imageUrl = getCompanyImageUrl(company)

  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/3 ${className}`}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- O2S file URLs are not configured for next/image
        <img src={imageUrl} alt={company.name || "Company image"} className="h-full w-full object-cover" />
      ) : (
        <span className={`font-semibold text-slate-700 dark:text-slate-200 ${textClassName}`}>
          {(company.name?.trim() || "?").charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  )
}

function RowActions({
  company,
  onEdit,
  onDelete,
}: {
  company: CompanyRecord
  onEdit: (companyId: string) => void
  onDelete: (company: CompanyRecord) => void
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
        <DropdownMenuItem onSelect={() => onEdit(company.id)}>Edit company</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(company)}>
          Delete company
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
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

export function ActiveCompanySection({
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
}: CompanyTableSectionProps) {
  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No companies found"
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
          <div className="flex items-center gap-2">
            <CompanyAvatar company={row.original} className="size-7" textClassName="text-[11px]" />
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
      id: "email",
      header: "Email",
      cell: ({ row }) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{row.original.email || "-"}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <Badge variant={getStatusTone(row.original)} className="rounded-full px-2 py-0">{getStatusLabel(row.original)}</Badge>,
    },
    ...appAuditColumns<CompanyRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions company={row.original} onEdit={onEdit} onDelete={onDelete} />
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
      title="No companies found"
      description="Try clearing or relaxing the current filters."
      actionLabel="Reset"
      onAction={clearFilters}
    />
  )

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
        email: "h-8 py-1",
        status: "h-8 py-1",
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "sticky right-0 z-10 h-8 w-12 border-l border-slate-200/70 bg-white px-1 py-1 dark:border-white/10 dark:bg-slate-950",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "filterCompanyName",
              label: "Company name",
              kind: "text",
              value: filters.name,
              placeholder: "Input company name",
              onValueChange: (name) => onFilterChange({ ...filters, name }),
            },
            {
              id: "filterCompanyDisplayName",
              label: "Display name",
              kind: "text",
              value: filters.displayName,
              placeholder: "Input display name",
              onValueChange: (displayName) => onFilterChange({ ...filters, displayName }),
            },
            {
              id: "filterCompanyStatus",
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
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <CompanyAvatar company={company} className="size-10" textClassName="text-sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{company.name}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{company.displayName}</p>
              </div>
            </div>
            <RowActions company={company} onEdit={onEdit} onDelete={onDelete} />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant={getStatusTone(company)} className="rounded-full px-3 py-1">{getStatusLabel(company)}</Badge>
            <Badge variant="outline" className="rounded-full px-3 py-1">{company.code || "No code"}</Badge>
          </div>

          <div className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Contact: {company.contact || "-"}</p>
            <p>Email: {company.email || "-"}</p>
            <AppAuditLines record={company} />
          </div>
        </article>
      )}
    />
  )
}
