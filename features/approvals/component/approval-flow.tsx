"use client"

// One submission's levels (who decides at each, where it stands) and its history (submit, each decision, with
// comments), oldest first. The Approvals dialog's side panel and a document screen's approval history use it.

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type { DocumentApproval } from "../approvals.types"
import { actionClassName, actionLabel, levelStateClassName, levelStateLabel } from "../approvals.utils"

export function ApprovalLevels({ approval }: { approval: DocumentApproval }) {
  const levels = approval.levels ?? []
  if (!levels.length) return <p className="text-xs text-slate-500 dark:text-slate-400">No approval levels are set up.</p>
  return (
    <ol className="space-y-1.5">
      {levels.map((level) => (
        <li
          key={level.levelNo}
          className={cn(
            "rounded-lg border px-2.5 py-1.5 text-xs",
            level.state === "CURRENT"
              ? "border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-500/10"
              : "border-slate-200/70 bg-white/70 dark:border-white/10 dark:bg-white/3",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-900 dark:text-white">Level {level.levelNo}</span>
            <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", levelStateClassName(level.state))}>
              {levelStateLabel(level.state)}
            </Badge>
          </div>
          <p className="mt-0.5 wrap-break-word text-slate-600 dark:text-slate-300">
            {level.approverNames.length ? level.approverNames.join(", ") : "No approver"}
          </p>
          {level.approvedByName ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              by {level.approvedByName} · {formatAuditDateTime(level.approvedDate)}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

export function ApprovalHistory({ approval }: { approval: DocumentApproval }) {
  const actions = approval.actions ?? []
  if (!actions.length) return <p className="text-xs text-slate-500 dark:text-slate-400">Nothing yet.</p>
  return (
    <ol className="relative space-y-2 border-l border-slate-200 pl-3 dark:border-white/10">
      {actions.map((action) => (
        <li key={action.id} className="relative text-xs">
          <span className="absolute top-1.5 -left-[17px] size-2 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden />
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", actionClassName(action.action))}>
              {actionLabel(action.action)}
            </Badge>
            {action.action !== "SUBMIT" && action.action !== "CANCEL" && action.levelNo > 0 ? (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">level {action.levelNo}</span>
            ) : null}
          </div>
          <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">{action.actedByName || "-"}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatAuditDateTime(action.actedDate)}</p>
          {action.comment ? (
            <p className="mt-1 rounded-md bg-slate-50 px-2 py-1 wrap-break-word whitespace-pre-line text-slate-700 dark:bg-white/5 dark:text-slate-200">
              {action.comment}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  )
}
