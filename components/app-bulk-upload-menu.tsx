"use client"

import { useRef } from "react"
import { Download, Loader2, MoreHorizontal, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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
}

/** "Download template" / "Upload <records>" for the page header's `leadingActions` (before Refresh). */
export function AppBulkUploadMenu({
  recordsLabel,
  downloading,
  uploading,
  onDownload,
  onUpload,
  compact = false,
  triggerClassName,
}: AppBulkUploadMenuProps) {
  const iconClass = compact ? "size-3" : "size-3.5"
  const inputRef = useRef<HTMLInputElement | null>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon-sm" className={cn(compact ? "rounded-lg" : "rounded-xl", triggerClassName)}>
            {downloading || uploading ? <Loader2 className={cn(iconClass, "animate-spin")} /> : <MoreHorizontal className={iconClass} />}
            <span className="sr-only">Open bulk actions for {recordsLabel}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={onDownload} disabled={downloading}>
            <Download className="size-3.5" />
            {downloading ? "Downloading template..." : "Download template"}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => inputRef.current?.click()} disabled={uploading}>
            <Upload className="size-3.5" />
            {uploading ? `Uploading ${recordsLabel}...` : `Upload ${recordsLabel}`}
          </DropdownMenuItem>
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
