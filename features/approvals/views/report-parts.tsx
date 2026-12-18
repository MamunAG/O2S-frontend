"use client"

// The pieces the approval reports share (approval-document-registry.tsx): a label + value line, a titled section and
// a small read-only table whose columns resize (R28).

import type { ReactNode } from "react"

import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

export type ReportColumn = AppGridColumn & { label: string; right?: boolean }

const CELL = "border border-slate-200 px-1.5 py-1 dark:border-white/10"

export function Info({ label, value }: { label: string; value: string }) {
  return (
    <p className="min-w-0 wrap-break-word">
      <span className="text-slate-500 dark:text-slate-400">{label}: </span>
      <span className="font-medium text-slate-900 dark:text-white">{value || "--"}</span>
    </p>
  )
}

export function ReportSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={className ?? "min-w-0 space-y-2"}>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      {children}
    </section>
  )
}

export function SmallTable({ gridId, columns, rows, footer }: { gridId: string; columns: ReportColumn[]; rows: string[][]; footer?: string[] }) {
  return (
    <div className="overflow-x-auto">
      <AppGridTable gridId={gridId} columns={columns} className="border-collapse">
        <thead>
          <tr className="bg-slate-50 dark:bg-white/5">
            {columns.map((column) => (
              <AppGridTh key={column.id} column={column.id} className={`${CELL} ${column.right ? "text-right" : "text-left"}`}>
                {column.label}
              </AppGridTh>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((text, j) => (
                <td key={j} className={`${CELL} ${columns[j]?.right ? "text-right tabular-nums" : ""}`}>
                  {text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer ? (
          <tfoot>
            <tr className="bg-slate-50 font-semibold dark:bg-white/5">
              {footer.map((text, j) => (
                <td key={j} className={`${CELL} ${columns[j]?.right ? "text-right tabular-nums" : ""}`}>
                  {text}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </AppGridTable>
    </div>
  )
}
