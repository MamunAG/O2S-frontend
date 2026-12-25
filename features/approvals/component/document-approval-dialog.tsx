"use client"

// A document's approval, opened from its own screen (GMT costing's row menu and editor): where it stands, Submit for
// approval (a draft or a returned one, for whoever may update it), Withdraw (the submitter, while pending), the latest
// submission's levels and history, and the earlier submissions. Any screen whose document has an IApprovalDocument
// on the API uses it with its own `documentType`.

import { useState } from "react"
import Link from "@/components/app-link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ClipboardCheck, Send, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { decideApproval, fetchDocumentApprovals, submitForApproval, type ApiContext } from "../approvals.api"
import type { ApprovalStatus, DocumentApproval } from "../approvals.types"
import {
  canSubmitForApproval,
  documentStatusClassName,
  documentStatusLabel,
  levelText,
  requestStatusClassName,
  requestStatusLabel,
} from "../approvals.utils"
import { APPROVALS_QUERY_KEY, endSessionOnAuthFailure, errorMessage } from "../use-approvals"
import { ApprovalDecisionDialog } from "./approval-decision-dialog"
import { ApprovalHistory, ApprovalLevels } from "./approval-flow"

const CLOSE_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:w-20 sm:px-2 sm:text-xs/relaxed"
const ACTION_BUTTON_CLASS = "h-8 rounded-xl px-2.5 text-xs sm:h-7"

/** The document's status as its latest submission leaves it (the list row may be older). */
function statusFrom(latest: DocumentApproval | undefined, fallback?: string | null): ApprovalStatus {
  if (!latest) return (fallback as ApprovalStatus) || "DRAFT"
  switch (latest.status) {
    case "PENDING":
      return "SUBMITTED"
    case "APPROVED":
      return "APPROVED"
    case "RETURNED":
      return "RETURNED"
    case "REJECTED":
      return "REJECTED"
    default:
      return "DRAFT"
  }
}

export function DocumentApprovalDialog({
  ctx,
  documentType,
  documentId,
  documentLabel,
  approvalStatus,
  canSubmit,
  onOpenChange,
  onChanged,
}: {
  ctx: ApiContext
  documentType: string
  documentId: string
  /** e.g. "GMT Costing · Basic tee SS26" */
  documentLabel: string
  approvalStatus?: string | null
  /** The caller may update the document (Submit for approval needs Update on its screen). */
  canSubmit: boolean
  onOpenChange: (open: boolean) => void
  /** The status changed (submitted, withdrawn): the screen reloads its rows. */
  onChanged?: () => void
}) {
  const client = useQueryClient()
  const [prompt, setPrompt] = useState<"submit" | "cancel" | null>(null)
  const [working, setWorking] = useState(false)

  const history = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "by-document", ctx.organizationId, documentType, documentId],
    queryFn: () => fetchDocumentApprovals(ctx, documentType, documentId),
    enabled: Boolean(ctx.organizationId && documentId),
  })

  const submissions = history.data ?? []
  const latest = submissions[0]
  const status = history.isSuccess ? statusFrom(latest, approvalStatus) : ((approvalStatus || "DRAFT") as ApprovalStatus)
  const mayWithdraw = Boolean(latest?.status === "PENDING" && latest.canCancel)
  const maySubmit = canSubmit && history.isSuccess && canSubmitForApproval(status)

  async function run(comment: string) {
    if (!prompt) return
    setWorking(true)
    try {
      if (prompt === "submit") {
        await submitForApproval(ctx, documentType, documentId, comment)
        toast.success("Submitted for approval.")
      } else if (latest) {
        await decideApproval(ctx, latest.id, "cancel", comment, latest.currentLevel)
        toast.success("Submission withdrawn.")
      }
      setPrompt(null)
      await client.invalidateQueries({ queryKey: [APPROVALS_QUERY_KEY] })
      onChanged?.()
    } catch (error) {
      if (!endSessionOnAuthFailure(error)) toast.error(errorMessage(error, "Unable to finish this."))
    } finally {
      setWorking(false)
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100vh-2rem)]">
        <DialogHeader className="gap-0.5 border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <DialogTitle>Approval</DialogTitle>
            <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", documentStatusClassName(status))}>
              {documentStatusLabel(status)}
            </Badge>
            {latest && levelText(latest.currentLevel, latest.levelCount, latest.status) ? (
              <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                {levelText(latest.currentLevel, latest.levelCount, latest.status)}
              </Badge>
            ) : null}
          </div>
          <DialogDescription className="truncate" title={documentLabel}>
            {documentLabel}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea
          className="min-h-0 w-full min-w-0 max-w-full flex-1"
          viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
        >
          <div className="space-y-4 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {maySubmit ? (
                <Button type="button" size="sm" className={ACTION_BUTTON_CLASS} onClick={() => setPrompt("submit")}>
                  <Send className="size-3.5" /> {status === "RETURNED" ? "Submit again" : "Submit for approval"}
                </Button>
              ) : null}
              {mayWithdraw ? (
                <Button type="button" size="sm" variant="outline" className={ACTION_BUTTON_CLASS} onClick={() => setPrompt("cancel")}>
                  <Undo2 className="size-3.5" /> Withdraw
                </Button>
              ) : null}
              {latest ? (
                <Button asChild type="button" size="sm" variant="outline" className={ACTION_BUTTON_CLASS}>
                  <Link href={`/approvals?id=${latest.id}`}>
                    <ClipboardCheck className="size-3.5" /> Open in Approvals
                  </Link>
                </Button>
              ) : null}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {status === "SUBMITTED"
                ? "অনুমোদনের অপেক্ষায়: সিদ্ধান্ত না হওয়া বা জমাদাতা ফিরিয়ে না নেওয়া পর্যন্ত ডকুমেন্টটি বদলানো যাবে না।"
                : status === "APPROVED"
                  ? "অনুমোদিত: ডকুমেন্টটি লক, আর বদলানো বা মোছা যাবে না।"
                  : status === "REJECTED"
                    ? "বাতিল: ডকুমেন্টটি লক, আর জমা দেওয়া যাবে না (মোছা যাবে)।"
                    : status === "RETURNED"
                      ? "সংশোধনের জন্য ফেরত এসেছে: ঠিক করে আবার জমা দিন।"
                      : "ড্রাফট: ঠিক থাকলে অনুমোদনের জন্য জমা দিন। কে অনুমোদন করবে তা Approval Setup-এ ঠিক করা হয়।"}
            </p>

            {history.error ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {errorMessage(history.error, "Unable to load the approval history.")}
              </p>
            ) : null}

            {history.isLoading ? (
              <Skeleton className="h-32 rounded-lg" />
            ) : latest ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <section className="min-w-0 space-y-2">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Approval levels</h3>
                  <ApprovalLevels approval={latest} />
                </section>
                <section className="min-w-0 space-y-2">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">History</h3>
                  <ApprovalHistory approval={latest} />
                </section>
              </div>
            ) : history.isSuccess ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                এখনও অনুমোদনের জন্য জমা দেওয়া হয়নি।
              </p>
            ) : null}

            {submissions.length > 1 ? (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Earlier submissions</h3>
                <ul className="space-y-1.5">
                  {submissions.slice(1).map((item) => (
                    <li key={item.id} className="rounded-lg border border-slate-200/70 px-2.5 py-1.5 text-xs dark:border-white/10">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", requestStatusClassName(item.status))}>
                          {requestStatusLabel(item.status)}
                        </Badge>
                        <span className="text-slate-600 dark:text-slate-300">
                          {item.submittedByName || "-"} · {formatAuditDateTime(item.submittedDate)}
                        </span>
                      </div>
                      {item.lastComment ? (
                        <p className="mt-0.5 wrap-break-word text-slate-500 dark:text-slate-400">{item.lastComment}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </ScrollArea>

        <DialogFooter className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
          <Button type="button" variant="outline" className={CLOSE_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>

        {prompt ? (
          <ApprovalDecisionDialog
            kind={prompt}
            subject={documentLabel}
            working={working}
            onOpenChange={(open) => !open && setPrompt(null)}
            onConfirm={run}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
