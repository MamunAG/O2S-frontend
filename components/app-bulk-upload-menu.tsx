"use client"

import { useRef, type ReactNode } from "react"
import { Download, Loader2, MoreHorizontal, Upload } from "lucide-react"

import { AppActionButton } from "@/components/app-action-button"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** One more item of the menu, after the template / upload pair (Job Entry's Export). */
export type AppBulkUploadMenuAction = {
  key: string
  label: string
  busyLabel?: string
  icon: ReactNode
  busy?: boolean
  disabled?: boolean
  title?: string
  onSelect: () => void
}

type AppBulkUploadMenuProps = {
  /** The records' plural name in the menu ("suppliers"). */
  recordsLabel: string
  downloading: boolean
  uploading: boolean
  onDownload: () => void
  onUpload: (file: File) => void
  /** In a form section's header: the trigger is sized as the section's other buttons (rounded-lg, size-3 icon). */
  compact?: boolean
  /** Extra classes for the trigger (e.g. the section buttons' colour). */
  triggerClassName?: string
  /** The download item's label (default "Download template"; Job Entry: "Download PO details template"). */
  downloadLabel?: string
  /** Items after the template / upload pair, under a separator; one that is busy spins the trigger too. */
  actions?: AppBulkUploadMenuAction[]
}

/** "Download template" / "Upload <records>" (+ `actions`) for the page header's `leadingActions` (before Refresh). */
export function AppBulkUploadMenu({
  recordsLabel,
  downloading,
  uploading,
  onDownload,
  onUpload,
  compact = false,
  triggerClassName,
  downloadLabel = "Download template",
  actions = [],
}: AppBulkUploadMenuProps) {
  const iconClass = compact ? "size-3" : "size-3.5"
  const busy = downloading || uploading || actions.some((action) => action.busy)
  const inputRef = useRef<HTMLInputElement | null>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {compact ? (
            // R22: a big editor's section header keeps its h-6 buttons.
            <Button type="button" variant="outline" size="icon-sm" className={cn("rounded-lg", triggerClassName)}>
              {busy ? <Loader2 className={cn(iconClass, "animate-spin")} /> : <MoreHorizontal className={iconClass} />}
              <span className="sr-only">Open bulk actions for {recordsLabel}</span>
            </Button>
          ) : (
            // R35: in a page header, the shared header button (h-7, as Refresh / New).
            <AppActionButton
              iconOnly
              icon={<MoreHorizontal />}
              loading={busy}
              className={triggerClassName}
              aria-label={`Open bulk actions for ${recordsLabel}`}
            />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={onDownload} disabled={downloading}>
            <Download className="size-3.5" />
            {downloading ? `${downloadLabel.replace(/^Download/, "Downloading")}...` : downloadLabel}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => inputRef.current?.click()} disabled={uploading}>
            <Upload className="size-3.5" />
            {uploading ? `Uploading ${recordsLabel}...` : `Upload ${recordsLabel}`}
          </DropdownMenuItem>
          {actions.length > 0 ? <DropdownMenuSeparator /> : null}
          {actions.map((action) => (
            <DropdownMenuItem
              key={action.key}
              onSelect={action.onSelect}
              disabled={action.disabled || action.busy}
              title={action.title}
            >
              {action.busy ? <Loader2 className="size-3.5 animate-spin" /> : action.icon}
              {action.busy && action.busyLabel ? action.busyLabel : action.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ""
          if (file) onUpload(file)
        }}
      />
    </>
  )
}
