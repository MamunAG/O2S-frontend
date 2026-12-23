"use client"

// The record a reminder points at or a follow watches: its type (the record types the caller may Read), then the record
// itself (O2S /support/reminder/record-options, searched by number / name). Shared by both dialogs.

import { useCallback, useMemo } from "react"

import { AppCombobox, type AppComboboxLoadParams } from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Checkbox } from "@/components/ui/checkbox"

import { fetchRecordOptions, type ApiContext } from "../reminders.api"
import type { RecordOption, RecordType } from "../reminders.types"

const NO_TYPE = "__none__"

type RecordPick = { value: string; label: string; description?: string | null }

export function FieldLabel({ children, required = false, htmlFor }: { children: React.ReactNode; required?: boolean; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  )
}

export function RecordPicker({
  ctx,
  types,
  typesLoading,
  entityType,
  entity,
  onChange,
  required = false,
  locked = false,
  disabled = false,
}: {
  ctx: ApiContext
  types: RecordType[]
  typesLoading: boolean
  entityType: string
  entity: RecordOption | null
  onChange: (entityType: string, entity: RecordOption | null) => void
  /** A follow needs a record; a reminder may be about nothing in particular. */
  required?: boolean
  /** Editing a follow: the record stays. */
  locked?: boolean
  disabled?: boolean
}) {
  const type = types.find((item) => item.code === entityType) ?? null
  const typeOptions = useMemo(
    () => [
      ...(required ? [] : [{ value: NO_TYPE, label: "No record (a plain reminder)" }]),
      ...types.map((item) => ({ value: item.code, label: item.title })),
      // A saved type the caller may no longer pick still shows its name.
      ...(entityType && !type ? [{ value: entityType, label: entityType }] : []),
    ],
    [entityType, required, type, types],
  )

  const typeValue = typeOptions.find((option) => option.value === (entityType || (required ? "" : NO_TYPE))) ?? null

  const loadItems = useCallback(
    async ({ query, page, limit }: AppComboboxLoadParams) => {
      if (!entityType) return { items: [], hasNextPage: false }
      const result = await fetchRecordOptions(ctx, entityType, query, page, limit)
      return {
        items: result.items.map((item) => ({ value: item.id, label: item.label, description: item.description })),
        hasNextPage: result.hasNextPage,
      }
    },
    [ctx, entityType],
  )

  const value = entity ? { value: entity.id, label: entity.label, description: entity.description } : null

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="min-w-0 space-y-0.5">
        <FieldLabel required={required} htmlFor="recordType">
          Record type
        </FieldLabel>
        <AppCombobox<RecordPick>
          items={typeOptions}
          value={typeValue}
          // Cleared: no record (a plain reminder), or nothing picked yet on a follow.
          onValueChange={(next) => onChange(!next || next.value === NO_TYPE ? "" : next.value, null)}
          placeholder={typesLoading ? "Loading..." : "Search record types..."}
          loading={typesLoading}
          disabled={disabled || locked || typesLoading}
          showClear={Boolean(entityType)}
          emptyMessage="No record type matches."
          inputProps={{ id: "recordType" }}
        />
      </div>
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-1">
          <FieldLabel required={required || Boolean(entityType)}>Record</FieldLabel>
          {type?.link ? <AppListPageLink href={type.link} label={type.title.toLowerCase()} /> : null}
        </div>
        <AppCombobox<RecordPick>
          // A new list for each type (the options of another type would still show).
          key={entityType || NO_TYPE}
          value={value}
          onValueChange={(next) =>
            onChange(entityType, next ? { id: next.value, label: next.label, description: next.description } : null)
          }
          loadItems={loadItems}
          placeholder={entityType ? `Search ${type?.title.toLowerCase() ?? "records"}...` : "Choose a record type first"}
          disabled={disabled || locked || !entityType}
          emptyMessage="No record matches."
          renderItem={(item) => (
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{item.label}</span>
              {item.description ? (
                <span className="truncate text-[11px] font-normal text-slate-500 dark:text-slate-400">{item.description}</span>
              ) : null}
            </span>
          )}
        />
      </div>
    </div>
  )
}

/** Notification and / or email: at least one (the dialog says so when both are off). */
export function ChannelChoice({
  notifyInApp,
  notifyEmail,
  onChange,
  disabled = false,
}: {
  notifyInApp: boolean
  notifyEmail: boolean
  onChange: (next: { notifyInApp: boolean; notifyEmail: boolean }) => void
  disabled?: boolean
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <FieldLabel required>Tell me by</FieldLabel>
      <div className="flex flex-wrap gap-2">
        <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm sm:min-h-7 sm:flex-none sm:text-xs dark:border-white/10">
          <Checkbox
            checked={notifyInApp}
            onCheckedChange={(checked) => onChange({ notifyInApp: checked === true, notifyEmail })}
            disabled={disabled}
          />
          Notification
        </label>
        <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm sm:min-h-7 sm:flex-none sm:text-xs dark:border-white/10">
          <Checkbox
            checked={notifyEmail}
            onCheckedChange={(checked) => onChange({ notifyInApp, notifyEmail: checked === true })}
            disabled={disabled}
          />
          Email
        </label>
      </div>
    </div>
  )
}
