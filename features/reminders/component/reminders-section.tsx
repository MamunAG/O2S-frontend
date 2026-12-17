"use client"

// The caller's reminders: pending ones soonest first, then the rest latest first (the API's order).

import { useMemo } from "react"
import Link from "next/link"
import { BellPlus, MoreHorizontal } from "lucide-react"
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
import { cn } from "@/lib/utils"

import { EMPTY_REMINDER_FILTERS, REMINDER_STATUS_OPTIONS, type RecordType, type ReminderFilters, type ReminderRecord } from "../reminders.types"
import { channelText, formatDay, formatWhen, recordLink, relativeTime, repeatText, statusClassName, statusText } from "../reminders.utils"

const ALL = "__all__"
const CELL = "h-8 py-1"

type PageMeta = { total: number; page: number; limit: number; totalPages: number }

function StatusBadge({ reminder }: { reminder: ReminderRecord }) {
  return (
    <Badge
      variant="outline"
      className={cn("rounded-full px-2 py-0 text-[11px]", statusClassName(reminder.status))}
      title={reminder.lastError || undefined}
    >
      {statusText(reminder.status)}
    </Badge>
  )
}

/** "TNA · TNA Task": the record type, and the page it was set from when that is another one (a TNA's task row). */
function recordKindText(reminder: ReminderRecord) {
  const type = reminder.entityTypeTitle ?? reminder.entityType ?? ""
  const page = reminder.pageName?.trim() ?? ""
  if (!page || page.toLowerCase() === type.toLowerCase()) return type
  return type ? `${type} · ${page}` : page
}

function RecordCell({ reminder, link }: { reminder: ReminderRecord; link: string }) {
  if (!reminder.entityType && !reminder.pageName) return <span className="text-xs text-slate-500 dark:text-slate-400">-</span>
  const label = reminder.entityLabel || reminder.entityId || "-"
  return (
    <div className="min-w-0">
      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={recordKindText(reminder)}>
        {recordKindText(reminder)}
      </p>
      {link ? (
        <Link href={link} className="block truncate text-xs font-medium text-blue-700 hover:underline dark:text-blue-300" title={label}>
          {label}
        </Link>
      ) : (
        <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200" title={label}>
          {label}
        </p>
      )}
    </div>
  )
}

function RowActions({
  reminder,
  link,
  onEdit,
  onCancel,
  onDelete,
}: {
  reminder: ReminderRecord
  link: string
  onEdit: (reminder: ReminderRecord) => void
  onCancel: (reminder: ReminderRecord) => void
  onDelete: (reminder: ReminderRecord) => void
}) {
  const canCancel = reminder.status === "PENDING" || reminder.status === "FAILED"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onEdit(reminder)}>
          {reminder.status === "PENDING" ? "Edit reminder" : "Edit and set again"}
        </DropdownMenuItem>
        {link ? (
          <DropdownMenuItem asChild>
            <Link href={link}>Open the record</Link>
          </DropdownMenuItem>
        ) : null}
        {canCancel ? <DropdownMenuItem onSelect={() => onCancel(reminder)}>Cancel reminder</DropdownMenuItem> : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(reminder)}>
          Delete reminder
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function RemindersSection({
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
  onCancel,
  onDelete,
}: {
  data: ReminderRecord[]
  meta: PageMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ReminderFilters
  types: RecordType[]
  onFilterChange: (filters: ReminderFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onCreate: () => void
  onEdit: (reminder: ReminderRecord) => void
  onCancel: (reminder: ReminderRecord) => void
  onDelete: (reminder: ReminderRecord) => void
}) {
  const typeLinks = useMemo(() => new Map(types.map((type) => [type.code, type.link])), [types])
  const linkOf = useMemo(
    () => (reminder: ReminderRecord) => recordLink(reminder, reminder.entityType ? typeLinks.get(reminder.entityType) : null),
    [typeLinks],
  )

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No reminders"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ReminderRecord>[]>(
    () => [
      {
        id: "reminder",
        header: "Reminder",
        cell: ({ row }) => (
          <div className="min-w-0 pl-4">
            <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50" title={row.original.title}>
              {row.original.title}
            </p>
            {row.original.note ? (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={row.original.note}>
                {row.original.note}
              </p>
            ) : null}
          </div>
        ),
      },
      { id: "record", header: "Record", cell: ({ row }) => <RecordCell reminder={row.original} link={linkOf(row.original)} /> },
      {
        id: "when",
        header: "When",
        cell: ({ row }) => (
          <div className="min-w-0 wrap-break-word">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{formatWhen(row.original.remindAt)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {row.original.status === "PENDING" ? relativeTime(row.original.remindAt) : null}
            </p>
          </div>
        ),
      },
      {
        id: "repeat",
        header: "Repeat",
        cell: ({ row }) => (
          <div className="min-w-0 wrap-break-word text-xs text-slate-700 dark:text-slate-200">
            {repeatText(row.original.repeatType)}
            {row.original.repeatType !== "NONE" && row.original.repeatUntil ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">until {formatDay(row.original.repeatUntil)}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: "channels",
        header: "Tell me by",
        cell: ({ row }) => <span className="text-xs text-slate-700 dark:text-slate-200">{channelText(row.original)}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div className="min-w-0">
            <StatusBadge reminder={row.original} />
            {row.original.sentCount > 0 ? (
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Sent {row.original.sentCount}x{row.original.lastSentAt ? ` · last ${relativeTime(row.original.lastSentAt)}` : ""}
              </p>
            ) : null}
          </div>
        ),
      },
      ...appAuditColumns<ReminderRecord>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="pr-2 text-right">
            <RowActions reminder={row.original} link={linkOf(row.original)} onEdit={onEdit} onCancel={onCancel} onDelete={onDelete} />
          </div>
        ),
      },
    ],
    [linkOf, onCancel, onDelete, onEdit],
  )

  const reset = () => onFilterChange(EMPTY_REMINDER_FILTERS)

  const emptyState = (
    <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-10 text-center dark:border-white/10 dark:bg-slate-950/60">
      <div className="flex size-11 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        <BellPlus className="size-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-slate-950 dark:text-white">No reminders here</h3>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
        Set one for any job, order, L/C or shipment — or for anything else — and we remind you on time.
      </p>
      <Button type="button" onClick={onCreate} className="mt-4 rounded-xl">
        New reminder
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
      getRowId={(reminder) => reminder.id}
      emptyState={emptyState}
      columnResizeStorageKey="reminders"
      columnClassNames={{
        reminder: CELL,
        record: CELL,
        when: CELL,
        repeat: CELL,
        channels: CELL,
        status: CELL,
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        actions: "h-8 w-10 py-1",
      }}
      filters={
        <AppDataFilterForm
          fields={[
            {
              id: "reminderSearch",
              label: "Search",
              kind: "text",
              value: filters.search,
              placeholder: "Title, note or record",
              onValueChange: (search) => onFilterChange({ ...filters, search }),
            },
            {
              id: "reminderStatus",
              label: "Status",
              kind: "select",
              value: filters.status || ALL,
              options: [{ value: ALL, label: "All statuses" }, ...REMINDER_STATUS_OPTIONS],
              onValueChange: (value) => onFilterChange({ ...filters, status: value === ALL ? "" : value }),
            },
            {
              id: "reminderType",
              label: "Record type",
              kind: "select",
              value: filters.entityType || ALL,
              options: [{ value: ALL, label: "All records" }, ...types.map((type) => ({ value: type.code, label: type.title }))],
              onValueChange: (value) => onFilterChange({ ...filters, entityType: value === ALL ? "" : value }),
            },
          ]}
          debounceMs={FILTER_DEBOUNCE_MS}
          onReset={reset}
        />
      }
      renderMobileItem={(reminder) => {
        const link = linkOf(reminder)
        return (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{reminder.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatWhen(reminder.remindAt)}
                  {reminder.status === "PENDING" ? ` · ${relativeTime(reminder.remindAt)}` : ""}
                </p>
              </div>
              <RowActions reminder={reminder} link={link} onEdit={onEdit} onCancel={onCancel} onDelete={onDelete} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusBadge reminder={reminder} />
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                {repeatText(reminder.repeatType)}
              </Badge>
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                {channelText(reminder)}
              </Badge>
            </div>
            <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
              {reminder.entityType ? (
                <p className="truncate">
                  {recordKindText(reminder)}:{" "}
                  {link ? (
                    <Link href={link} className="font-medium text-blue-700 hover:underline dark:text-blue-300">
                      {reminder.entityLabel || reminder.entityId}
                    </Link>
                  ) : (
                    reminder.entityLabel || reminder.entityId
                  )}
                </p>
              ) : null}
              {reminder.note ? <p className="line-clamp-2">{reminder.note}</p> : null}
              {reminder.lastError ? <p className="text-red-700 dark:text-red-300">{reminder.lastError}</p> : null}
              <AppAuditLines record={reminder} />
            </div>
          </article>
        )
      }}
    />
  )
}
