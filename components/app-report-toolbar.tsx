"use client"

import type { ReactNode } from "react"
import { FileSpreadsheet, Printer } from "lucide-react"

import { AppActionButton } from "@/components/app-action-button"
import { cn } from "@/lib/utils"

type AppReportToolbarProps = {
  /** Left side: what the report shows now ("3 POs · 42 lines"), a title, or nothing. */
  summary?: ReactNode
  /** Downloads exactly what the report shows as an .xlsx. */
  onExportExcel: () => void
  exporting?: boolean
  /** Prints the report's `app-print-area`; defaults to the browser's print. */
  onPrint?: () => void
  /** Nothing to export or print yet (no search, no rows, still loading). */
  disabled?: boolean
  /** More report actions (PDF, email, back, refresh), after Print. */
  children?: ReactNode
  className?: string
}

/**
 * Every report's toolbar (R20): Export Excel and Print, sticky at the top of the report's scroll area so they stay
 * in reach on a long report, and left out of the printout. The report's printable part carries `app-print-area`
 * (`app/globals.css`), so Print prints only that, over as many pages as it needs, even inside a dialog.
 */
export function AppReportToolbar({
  summary,
  onExportExcel,
  exporting = false,
  onPrint,
  disabled = false,
  children,
  className,
}: AppReportToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Report actions"
      className={cn(
        "sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-slate-200/70 bg-white/90 px-3 py-1.5 backdrop-blur print:hidden dark:border-white/10 dark:bg-slate-950/85",
        className,
      )}
    >
      <div className="min-w-0 flex-1 truncate text-xs text-slate-600 dark:text-slate-300">{summary}</div>
      <div className="flex flex-wrap items-center gap-2">
        <AppActionButton icon={<FileSpreadsheet />} loading={exporting} disabled={disabled || exporting} onClick={onExportExcel}>
          Export Excel
        </AppActionButton>
        <AppActionButton icon={<Printer />} disabled={disabled} onClick={onPrint ?? (() => window.print())}>
          Print
        </AppActionButton>
        {children}
      </div>
    </div>
  )
}
