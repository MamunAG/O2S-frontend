"use client"

// The records the caller follows: each with how they are told and the last change they were told about.

import { useMemo } from "react"
import Link from "@/components/app-link"
import { Eye, MoreHorizontal } from "lucide-react"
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

import { EMPTY_FOLLOW_FILTERS, type FollowFilters, type RecordType, type RecordWatchRecord } from "../reminders.types"
import { channelText, formatWhen, recordLink, relativeTime } from "../reminders.utils"

const ALL = "__all__"
const CELL = "h-8 py-1"

type PageMeta = { total: number; page: number; limit: number; totalPages: number }

function RowActions({
  follow,
  link,
  onEdit,
  onRemind,
  onUnfollow,
}: {
  follow: RecordWatchRecord
  link: string
  onEdit: (follow: RecordWatchRecord) => void
  onRemind: (follow: RecordWatchRecord) => void
  onUnfollow: (follow: RecordWatchRecord) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {follow.recordDeletedAt ? null : <DropdownMenuItem onSelect={() => onEdit(follow)}>Change how I am told</DropdownMenuItem>}
        {link && !follow.recordDeletedAt ? (
          <DropdownMenuItem asChild>
            <Link href={link}>Open the record</Link>
          </DropdownMenuItem>
        ) : null}
        {follow.recordDeletedAt ? null : <DropdownMenuItem onSelect={() => onRemind(follow)}>Set a reminder on it</DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onUnfollow(follow)}>
          Unfollow
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function RecordName({ follow, link }: { follow: RecordWatchRecord; link: string }) {
  const label = follow.entityLabel || follow.entityId
  if (link && !follow.recordDeletedAt) {
    return (
      <Link href={link} className="block truncate text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300" title={label}>
        {label}
      </Link>
    )
  }
  return (
    <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={label}>
      {label}
    </p>
  )
}

export function FollowsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  types,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onCreate,
  onEdit,
  onRemind,
  onUnfollow,
}: {
  data: RecordWatchRecord[]
  meta: PageMeta | null
  page: number
  limit: number
  loading: boolean
  filters: FollowFilters
  types: RecordType[]
  onFilterChange: (filters: FollowFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onCreate: () => void
  onEdit: (follow: RecordWatchRecord) => void
  onRemind: (follow: RecordWatchRecord) => void
  onUnfollow: (follow: RecordWatchRecord) => void
}) {
  const typeLinks = useMemo(() => new Map(types.map((type) => [type.code, type.link])), [types])
  const linkOf = useMemo(() => (follow: RecordWatchRecord) => recordLink(follow, typeLinks.get(follow.entityType)), [typeLinks])

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "You follow no record"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<RecordWatchRecord>[]>(
    () => [
      {
        id: "record",
        header: "Record",
        cell: ({ row }) => (
          <div className="min-w-0 pl-4">
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.entityTypeTitle ?? row.original.entityType}</p>
            <RecordName follow={row.original} link={linkOf(row.original)} />
          </div>
        ),
      },
      {
        id: "channels",
        header: "Tell me by",
        cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-200">{channelText(row.original)}</span>,
      },
      {
        id: "lastChange",
        header: "Last change",
        cell: ({ row }) =>
          row.original.recordDeletedAt ? (
            <div className="min-w-0">
              <Badge variant="destructive" className="rounded-full px-2 py-0 text-[11px]">
                Deleted
              </Badge>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(row.original.recordDeletedAt)}</p>
            </div>
          ) : row.original.lastChange ? (
            <div className="min-w-0">
              <p className="line-clamp-2 text-xs text-slate-700 dark:text-slate-200" title={row.original.lastChange}>
                {row.original.lastChange}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{relativeTime(row.original.lastNotifiedAt)}</p>
            </div>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">No change yet</span>
          ),
      },
      {
        id: "notices",
        header: "Notices",
        cell: ({ row }) => <span className="text-xs tabular-nums text-slate-700 dark:text-slate-200">{row.original.noticeCount}</span>,
      },
      ...appAuditColumns<RecordWatchRecord>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="pr-2 text-right">
            <RowActions follow={row.original} link={linkOf(row.original)} onEdit={onEdit} onRemind={onRemind} onUnfollow={onUnfollow} />
          </div>
        ),
      },
    ],
    [linkOf, onEdit, onRemind, onUnfollow],
  )

  const emptyState = (
    <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-10 text-center dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-11 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <Eye className="size-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">You follow no record here</h3>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
        Follow a job, an order, an export or back-to-back L/C, a shipment ... and we tell you when someone changes it.
      </p>
      <Button type="button" onClick={onCreate} className="mt-4 rounded-xl">
        Follow a record
      </Button>
    </div>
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
      onPageChange={onPageChange}
      onPageSizeChange={(next) => {
        onLimitChange(next)
        onPageChange(1)
      }}
      getRowId={(follow) => follow.id}
      emptyState={emptyState}
      columnResizeStorageKey="record-follows"
      columnClassNames={{
        record: CELL,
        channels: CELL,
        lastChange: CELL,
        notices: CELL,
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 w-10 py-1",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "followSearch",
              label: "Search",
              kind: "text",
              value: filters.search,
              placeholder: "Record name or number",
              onValueChange: (search) => onFilterChange({ ...filters, search }),
            },
            {
              id: "followType",
              label: "Record type",
              kind: "select",
              value: filters.entityType || ALL,
              options: [{ value: ALL, label: "All records" }, ...types.map((type) => ({ value: type.code, label: type.title }))],
              onValueChange: (value) => onFilterChange({ ...filters, entityType: value === ALL ? "" : value }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={() => onFilterChange(EMPTY_FOLLOW_FILTERS)}
        />
      }
      renderMobileItem={(follow) => {
        const link = linkOf(follow)
        return (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{follow.entityTypeTitle ?? follow.entityType}</p>
                <RecordName follow={follow} link={link} />
              </div>
              <RowActions follow={follow} link={link} onEdit={onEdit} onRemind={onRemind} onUnfollow={onUnfollow} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                {channelText(follow)}
              </Badge>
              {follow.recordDeletedAt ? (
                <Badge variant="destructive" className="rounded-full px-2 py-0 text-[11px]">
                  Deleted
                </Badge>
              ) : null}
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                {follow.noticeCount} notices
              </Badge>
            </div>
            <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
              {follow.lastChange ? (
                <p className="line-clamp-2">
                  {follow.lastChange} {follow.lastNotifiedAt ? `· ${relativeTime(follow.lastNotifiedAt)}` : ""}
                </p>
              ) : null}
              <AppAuditLines record={follow} />
            </div>
          </article>
        )
      }}
    />
  )
}
