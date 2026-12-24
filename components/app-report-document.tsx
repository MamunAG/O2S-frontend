"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppReportToolbar } from "@/components/app-report-toolbar"
import { cn } from "@/lib/utils"

// The report document (new-page skill, R36): the page a report of one record opens in (a new blank tab), laid out as
// the paper a company prints, signs and forwards. The toolbar stays fixed at the top; the report gives only its body
// (and the heading's words, its facts and signatures):
//
//   <AppReportDocument
//     title="Salary Sheet" documentTitle="Salary Sheet · Acme · 2026-12"
//     toolbar={{ summary, onExportExcel, exporting, disabled }}
//     loading={loading} error={error}
//     companyName={run.companyName} companyAddress={run.companyAddress} subtitle="For the period …"
//     stamp={{ approved: true, detail: "Rahim · 2026-12-28" }}
//     facts={[{ label: "Pay group", value: "Staff" }, …]}
//     signatures={[{ title: "Prepared by", name, date }, …]}
//   >
//     <table …>  {/* the body: ruled with APP_REPORT_TH_CLASS / APP_REPORT_TD_CLASS … */}
//     <AppReportTotals words={amountInWords(net, "BDT")} rows={[…]} />
//   </AppReportDocument>

// --- the ruled table (R36): each cell a right and bottom rule, the wrapper the left and top; one line per row ---
export const APP_REPORT_RULE_CLASS = "border-r border-b border-slate-300 last:border-r-0 dark:border-white/15 print:border-slate-500"
/** The table's wrapper: draws the left and top rules, scrolls sideways on screen, opens up in print. */
export const APP_REPORT_TABLE_WRAPPER_CLASS =
  "max-w-full min-w-0 overflow-x-auto border-t border-l border-slate-300 dark:border-white/15 print:overflow-visible print:border-slate-500"
/** On the table (or `AppGridTable`): in print it fits the page by its content, not the screen's column widths. */
export const APP_REPORT_TABLE_CLASS =
  "border-separate border-spacing-0 text-[11px] print:!w-full print:!min-w-0 print:!table-auto print:text-[8.5px] print:[&_col]:!w-auto"
export const APP_REPORT_TH_CLASS = cn(
  APP_REPORT_RULE_CLASS,
  "bg-slate-100 px-1.5 py-1 text-left align-bottom text-[10.5px] leading-tight font-semibold whitespace-normal text-slate-700 dark:bg-slate-900 dark:text-slate-200 print:bg-slate-100 print:text-black",
)
/** A `colSpan` header over a group of columns (Earnings, Deductions …). */
export const APP_REPORT_GROUP_TH_CLASS = cn(
  APP_REPORT_RULE_CLASS,
  "bg-slate-200/70 px-1.5 py-0.5 text-center text-[10px] font-bold tracking-wider text-slate-700 uppercase dark:bg-slate-800 dark:text-slate-200 print:bg-slate-200 print:text-black",
)
export const APP_REPORT_TD_CLASS = cn(APP_REPORT_RULE_CLASS, "px-1.5 py-0.5 leading-tight whitespace-nowrap print:text-black")
export const APP_REPORT_NUM_CLASS = "text-right tabular-nums"
/** The Total row's cells (with `font-bold` on the row and `[&>td]:border-t-2 [&>td]:border-t-slate-500`). */
export const APP_REPORT_TOTAL_CLASS = "bg-slate-100 dark:bg-slate-900 print:bg-slate-100"
export const APP_REPORT_TOTAL_ROW_CLASS = "font-bold [&>td]:border-t-2 [&>td]:border-t-slate-500"

/** "01 Dec 2026" from a date or date-time, read as the calendar day it names. */
export function reportDay(value: string | null | undefined) {
  if (!value) return "-"
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime())
    ? value.slice(0, 10)
    : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
}

/** A report amount: two decimals, the currency in front when given ("BDT 1,250.00"). */
export function reportAmount(value: unknown, currency?: string) {
  const amount = Number(value)
  const text = (Number.isFinite(amount) ? amount : 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return currency ? `${currency} ${text}` : text
}

export type AppReportStamp = {
  approved: boolean
  /** Under the word: who and when for an approved record, "Status: Under review" otherwise. */
  detail?: string
}

/** Approved (green) / Not approved (red), stamped beside the heading. */
export function AppApprovalStamp({ approved, detail }: AppReportStamp) {
  return (
    <div
      className={cn(
        "inline-flex flex-col items-center rounded border-2 px-2.5 py-0.5 leading-tight [print-color-adjust:exact]",
        approved ? "border-emerald-700 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300" : "border-red-600 text-red-600 dark:border-red-400 dark:text-red-300",
      )}
    >
      <span className="text-[11px] font-extrabold tracking-[0.18em] uppercase">{approved ? "Approved" : "Not approved"}</span>
      {detail ? <span className="text-[9.5px] font-medium">{detail}</span> : null}
    </div>
  )
}

export type AppReportSignature = { title: string; name?: string | null; date?: string | null }

/** Signature lines (Prepared by, Reviewed by, Approved by, Authorised signatory), each with who and the day under it. */
export function AppReportSignatures({ items }: { items: AppReportSignature[] }) {
  if (!items.length) return null
  return (
    <div className="grid grid-cols-2 gap-x-8 gap-y-2 pt-2 sm:grid-cols-4 print:grid-cols-4 print:break-inside-avoid">
      {items.map((item) => (
        <div key={item.title} className="min-w-0 text-center">
          <div className="h-9 print:h-12" />
          <div className="border-t border-slate-500 pt-0.5 text-[10.5px] font-semibold">{item.title}</div>
          <div className="truncate text-[10px] text-slate-500 print:text-slate-700">
            {item.name ? `${item.name}${item.date ? ` · ${reportDay(item.date)}` : ""}` : " "}
          </div>
        </div>
      ))}
    </div>
  )
}

export type AppReportTotalRow = { label: string; value: string; strong?: boolean }

/** The amount in words beside a small ruled totals box; the strong row (Net payable) is bold on grey. */
export function AppReportTotals({ words, wordsLabel = "Amount in words", rows }: { words?: string; wordsLabel?: string; rows: AppReportTotalRow[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start print:grid-cols-[1fr_auto] print:items-start">
      <p className="min-w-0 leading-snug">
        {words ? (
          <>
            <span className="font-semibold">{wordsLabel}: </span>
            <span className="italic">{words}</span>
          </>
        ) : null}
      </p>
      {rows.length ? (
        <table className="border-collapse text-[11px] print:text-[9px]">
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className={cn(row.strong && "font-bold")}>
                <th className={cn("border border-slate-300 px-2 py-0.5 text-left font-medium print:border-slate-500", row.strong && "bg-slate-100 font-bold dark:bg-slate-900")}>
                  {row.label}
                </th>
                <td className={cn("border border-slate-300 px-2 py-0.5 text-right tabular-nums print:border-slate-500", row.strong && "bg-slate-100 dark:bg-slate-900")}>
                  {row.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  )
}

type AppReportDocumentProps = {
  /** The report's name on the paper ("Salary Sheet"). */
  title: string
  /** The browser tab's title (also printed in the page header); default: `title`. */
  documentTitle?: string
  /** R20's toolbar: what is shown, Export Excel, Print (default `window.print()`), more actions as children. */
  toolbar: {
    summary?: ReactNode
    onExportExcel: () => void
    exporting?: boolean
    onPrint?: () => void
    disabled?: boolean
    children?: ReactNode
  }
  loading?: boolean
  /** Shown instead of the paper when there is nothing to show (the record could not be read). */
  error?: string
  /** False while loading or after an error: the paper is not drawn. */
  ready: boolean
  companyName?: string | null
  companyAddress?: string | null
  /** Under the title ("For the period 01 Dec 2026 to 31 Dec 2026"). */
  subtitle?: ReactNode
  /** Only for a record that is approved; none = no stamp. */
  stamp?: AppReportStamp | null
  /** The record in one ruled line, under the heading. */
  facts?: Array<{ label: string; value: ReactNode }>
  signatures?: AppReportSignature[]
  /** After "System-generated from O2S on …" ("Run status: Approved"). */
  footerNote?: string
  orientation?: "landscape" | "portrait"
  /** Screen-only parts after the paper's footer (the history, notes for the office); not printed. */
  after?: ReactNode
  children: ReactNode
}

/**
 * A report of one record on a page of its own (R36): the toolbar fixed at the top, under it the paper — the company's
 * name and address, the report's title and subtitle, the approval stamp on the right, the record's facts in one ruled
 * line, the body, the signatures and a "System-generated" footer. Print (R20) prints only the paper, A4.
 */
export function AppReportDocument({
  title,
  documentTitle,
  toolbar,
  loading = false,
  error,
  ready,
  companyName,
  companyAddress,
  subtitle,
  stamp,
  facts = [],
  signatures = [],
  footerNote,
  orientation = "landscape",
  after,
  children,
}: AppReportDocumentProps) {
  // When the report was opened (read once: a render never reads the clock).
  const [generatedAt] = useState(() => new Date().toISOString())

  // The tab's title, which the browser also prints in the page header.
  const tabTitle = documentTitle || title
  useEffect(() => {
    document.title = `${tabTitle} · O2S`
  }, [tabTitle])

  return (
    // The page never scrolls: the toolbar stays fixed and only the body under it scrolls (print opens it all up).
    <main className="flex h-svh flex-col bg-slate-200/70 text-slate-900 print:h-auto print:bg-white dark:bg-slate-950 dark:text-slate-100">
      <style>{`@media print { @page { size: A4 ${orientation}; margin: 8mm } }`}</style>
      <AppReportToolbar
        className="shrink-0"
        summary={toolbar.summary}
        onExportExcel={toolbar.onExportExcel}
        exporting={toolbar.exporting}
        onPrint={toolbar.onPrint}
        disabled={toolbar.disabled || !ready || loading}
      >
        {toolbar.children}
      </AppReportToolbar>

      <div className="min-h-0 w-full min-w-0 flex-1 overflow-auto p-1 sm:p-1.5 print:overflow-visible print:p-0">
        {loading ? (
          <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="size-5 animate-spin" />
            Loading the {title.toLowerCase()}…
          </div>
        ) : !ready ? (
          <div className="mx-auto mt-16 max-w-md border border-red-200 bg-white p-6 text-center text-sm text-red-700 dark:border-red-500/30 dark:bg-slate-900 dark:text-red-300">
            {error || `The ${title.toLowerCase()} could not be loaded.`}
          </div>
        ) : (
          <>
            <article className="app-print-area min-w-0 space-y-2 border border-slate-300 bg-white px-2 py-2 text-[11px] sm:px-3 sm:py-2.5 print:border-0 print:p-0 print:text-[9px] print:text-black dark:border-white/10 dark:bg-slate-950">
              {/* The heading in the middle, the stamp beside it on the right; on a phone the stamp goes under it. */}
              <header className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-start print:grid-cols-[1fr_auto_1fr] print:items-start">
                <div className="hidden sm:block print:block" aria-hidden="true" />
                <div className="min-w-0 text-center">
                  {companyName ? (
                    <h1 className="text-lg leading-tight font-bold tracking-wide wrap-break-word uppercase sm:text-xl print:text-base">{companyName}</h1>
                  ) : null}
                  {companyAddress ? (
                    <p className="mx-auto max-w-2xl text-[11px] leading-snug whitespace-pre-line wrap-break-word text-slate-600 dark:text-slate-300 print:text-[9px] print:text-black">
                      {companyAddress}
                    </p>
                  ) : null}
                  <p className="mt-1.5 inline-block border-b-2 border-slate-800 px-2 text-sm font-bold tracking-[0.25em] uppercase dark:border-slate-200 print:text-xs">
                    {title}
                  </p>
                  {subtitle ? (
                    <p className="mt-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 print:text-[9px] print:text-black">{subtitle}</p>
                  ) : null}
                </div>
                <div className="justify-self-center sm:justify-self-end print:justify-self-end">{stamp ? <AppApprovalStamp {...stamp} /> : null}</div>
              </header>

              {facts.length ? (
                <dl className="flex flex-wrap gap-x-5 gap-y-0.5 border-y border-slate-300 py-1 print:border-slate-500">
                  {facts.map((fact) => (
                    <div key={fact.label} className="flex min-w-0 gap-1">
                      <dt className="text-slate-500 print:text-slate-700">{fact.label}:</dt>
                      <dd className="truncate font-semibold">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              {children}

              <AppReportSignatures items={signatures} />

              <p className="border-t border-slate-200 pt-1 text-center text-[9.5px] text-slate-400 dark:border-white/10 print:border-slate-400 print:text-slate-600">
                System-generated from O2S on {formatAuditDateTime(generatedAt)}
                {footerNote ? ` · ${footerNote}` : ""}
              </p>
            </article>
            {after ? <div className="mt-1.5 space-y-2 text-[11px] print:hidden">{after}</div> : null}
          </>
        )}
      </div>
    </main>
  )
}
