"use client"

// Small controls shared by the GMT Costing screen (and the budget / booking ports that follow it).

import { useState, type ReactNode } from "react"

import { AppConfigurationTrigger, appConfigurationPopoverSide, type AppConfigurationPlacement } from "@/components/app-configuration-trigger"
import { APP_FORM_SECTION_BODY_CLASS, APP_FORM_SECTION_CARD_CLASS, APP_FORM_SECTION_HEADER_CLASS } from "@/components/app-form-section"
import { APP_COMBOBOX_CONTENT_CLASS, AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import type { AppGridCellProps } from "@/components/app-grid-keyboard"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export const FIELD_CLASS = "min-w-0 space-y-1.5"
export const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md px-2 text-xs"
export const CELL_INPUT_CLASS = "h-7 w-full min-w-0 rounded-sm px-1.5 text-xs"
export const COMBO_CONTENT_CLASS = APP_COMBOBOX_CONTENT_CLASS // the shared dropdown look (R26)
/** A section card and its header / body: the shared compact ones (components/app-form-section.ts). */
export const SECTION_CARD_CLASS = APP_FORM_SECTION_CARD_CLASS
export const SECTION_HEADER_CLASS = APP_FORM_SECTION_HEADER_CLASS
export const SECTION_BODY_CLASS = APP_FORM_SECTION_BODY_CLASS
export const TH_CLASS = "px-1.5 py-2 text-left font-medium whitespace-nowrap text-foreground"
export const TD_CLASS = "px-1.5 py-1 align-middle"
/** A dialog's header and footer bars, and its footer buttons (full size on mobile, compact from sm up). */
export const DIALOG_HEADER_CLASS = "border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10"
export const DIALOG_FOOTER_CLASS = "border-t border-slate-200/70 px-6 py-2 dark:border-white/10"
export const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
export const SAVE_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"

export function FieldLabel({ children, required = false, htmlFor }: { children: ReactNode; required?: boolean; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

const display = (value: number) => (Number.isFinite(value) && value !== 0 ? String(value) : "")

/**
 * A number box that keeps what is typed ("1.", "0.0") while it has focus and hands a number up on every
 * change; a blank box is 0. Outside focus it shows the value it is given (a calculated value follows).
 */
export function NumInput({
  value,
  onValueChange,
  disabled,
  className,
  placeholder = "0",
  readOnly,
  id,
  title,
  gridCell,
}: {
  value: number
  onValueChange?: (value: number) => void
  disabled?: boolean
  className?: string
  placeholder?: string
  readOnly?: boolean
  id?: string
  title?: string
  /** A cell of a keyboard grid (R24): `appGridCell(...)`. Only an editable box joins the grid. */
  gridCell?: AppGridCellProps
}) {
  // what is typed, kept while it still reads as the value (a value written from outside replaces it)
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft !== null && Number(draft || 0) === value ? draft : display(value)
  return (
    <Input
      {...(readOnly || !onValueChange || disabled ? {} : gridCell)}
      id={id}
      title={title}
      inputMode="decimal"
      value={shown}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly || !onValueChange}
      className={cn(CELL_INPUT_CLASS, "text-right tabular-nums", readOnly || !onValueChange ? "bg-slate-50 dark:bg-white/5" : "", className)}
      onFocus={(event) => {
        setDraft(display(value))
        event.target.select()
      }}
      onBlur={() => setDraft(null)}
      onChange={(event) => {
        const next = event.target.value.replace(/,/g, "")
        if (next !== "" && next !== "-" && !/^-?\d*\.?\d*$/.test(next)) return
        setDraft(next)
        const parsed = Number(next)
        onValueChange?.(Number.isFinite(parsed) ? parsed : 0)
      }}
    />
  )
}

/** A remote combobox holding an id + label pair (a row's picked lookup). */
export function LookupCombobox({
  value,
  label,
  onChange,
  loadItems,
  placeholder,
  disabled,
  className,
  inputClassName = CELL_INPUT_CLASS,
  id,
  gridCell,
}: {
  value: string | null | undefined
  label: string
  onChange: (option: AppComboboxOption | null) => void
  loadItems: (params: AppComboboxLoadParams) => Promise<{ items: AppComboboxOption[]; hasNextPage: boolean }>
  placeholder?: string
  disabled?: boolean
  className?: string
  inputClassName?: string
  id?: string
  /** A cell of a keyboard grid (R24): `appGridCell(...)`. */
  gridCell?: AppGridCellProps
}) {
  const selected = value ? { value: String(value), label: label || String(value) } : null
  return (
    <AppCombobox
      value={selected}
      onValueChange={onChange}
      loadItems={loadItems}
      initialLimit={20}
      searchLimit={20}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
      inputClassName={inputClassName}
      contentClassName={COMBO_CONTENT_CLASS}
      inputProps={id || gridCell ? { ...(disabled ? {} : gridCell), ...(id ? { id } : {}) } : undefined}
      showClear={Boolean(value) && !disabled}
    />
  )
}

export const formatNumber = (value: number, digits = 4) =>
  Number.isFinite(value) ? value.toLocaleString("en-US", { maximumFractionDigits: digits }) : "0"

export function formatDate(value?: string | null) {
  if (!value) return "--"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10)
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(parsed)
}

/** A settings popover's text setting: typed into a draft, saved when the field is left or on Enter (R23). */
export function SettingText({
  label,
  hint,
  value,
  disabled,
  onChange,
}: {
  label: string
  hint: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  // typed into a draft and saved when the field is left (or Enter), not on every key
  const [draft, setDraft] = useState(value)
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    setDraft(value)
  }
  const commit = () => {
    if (draft.trim() !== value.trim()) onChange(draft.trim())
  }
  return (
    <div className="space-y-1">
      <FieldLabel>{label}</FieldLabel>
      <Input
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            commit()
          }
        }}
        className={INPUT_CLASS}
        placeholder="Comma-separated"
      />
      <p className="text-[11px] text-slate-500">{hint}</p>
    </div>
  )
}

export type ConfigurationSetting = {
  key: string
  label: string
  hint: string
  value: string
  onChange: (value: string) => void
}

/**
 * A dialog's Configuration popover (R29: the footer's left side from sm up, an icon beside the title on mobile): the organization's settings for the
 * dialog, one text setting per row. Everyone sees the values; only an organization admin changes them.
 */
export function ConfigurationPopover({
  title,
  canEdit,
  settings,
  placement = "footer",
}: {
  title: string
  canEdit: boolean
  settings: ConfigurationSetting[]
  /** `footer` (default, from sm up) or `header`: the mobile icon beside the dialog's title. A dialog renders both. */
  placement?: AppConfigurationPlacement
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <AppConfigurationTrigger placement={placement} />
      </PopoverTrigger>
      <PopoverContent side={appConfigurationPopoverSide(placement)} align="start" className="w-80 max-w-[calc(100vw-2rem)] space-y-3 p-3 text-xs">
        <p className="font-semibold">{title}</p>
        {settings.map((setting) => (
          <SettingText
            key={setting.key}
            label={setting.label}
            hint={setting.hint}
            value={setting.value}
            disabled={!canEdit}
            onChange={setting.onChange}
          />
        ))}
        {!canEdit ? <p className="text-[11px] text-amber-700 dark:text-amber-300">শুধু অর্গানাইজেশনের অ্যাডমিন এটি পরিবর্তন করতে পারেন।</p> : null}
      </PopoverContent>
    </Popover>
  )
}
