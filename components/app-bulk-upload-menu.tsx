"use client"

import { useRef } from "react"
import { Download, Loader2, MoreHorizontal, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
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
}

/** "Download template" / "Upload <records>" for the page header's `leadingActions` (before Refresh). */
export function AppBulkUploadMenu({ recordsLabel, downloading, uploading, onDownload, onUpload }: AppBulkUploadMenuProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon-sm" className="rounded-xl">
            {downloading || uploading ? <Loader2 className="size-3.5 animate-spin" /> : <MoreHorizontal className="size-3.5" />}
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
