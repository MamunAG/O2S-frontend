"use client"

// One submission opened from the Approvals page (or a notification's /approvals?id=): on top its title, status and
// the actions the caller may take (Approve, Return, Reject for the current level's approvers; Withdraw for the
// submitter), then the document itself — the report its kind registers (views/approval-document-registry.tsx, e.g. a
// GMT costing's costing sheet) — and beside it the levels and the history.

import { useState } from "react"
import Link from "@/components/app-link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCircle2, ExternalLink, Printer, Undo2, XCircle } from "lucide-react"
import { toast } from "sonner"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { decideApproval, fetchApproval, fetchApprovalDocument, type ApiContext } from "../approvals.api"
import type { ApprovalDecision } from "../approvals.types"
import { levelText, requestStatusClassName, requestStatusLabel } from "../approvals.utils"
import { APPROVALS_QUERY_KEY, endSessionOnAuthFailure, errorMessage } from "../use-approvals"
import { ApprovalDocumentReport } from "../views/approval-document-registry"
import { ApprovalDecisionDialog } from "./approval-decision-dialog"
import { ApprovalHistory, ApprovalLevels } from "./approval-flow"

const ACTION_BUTTON_CLASS = "h-8 rounded-xl px-2.5 text-xs sm:h-7"

export function ApprovalDocumentDialog({
  ctx,
  approvalId,
  onOpenChange,
}: {
  ctx: ApiContext
  approvalId: string
  onOpenChange: (open: boolean) => void
}) {
  const client = useQueryClient()
  const [decision, setDecision] = useState<ApprovalDecision | null>(null)
  const [working, setWorking] = useState(false)

  const approval = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "detail", ctx.organizationId, approvalId],
    queryFn: () => fetchApproval(ctx, approvalId),
    enabled: Boolean(ctx.organizationId),
  })
  const doc = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "document", ctx.organizationId, approvalId],
    queryFn: () => fetchApprovalDocument(ctx, approvalId),
    enabled: Boolean(ctx.organizationId),
  })

  const data = approval.data
  const title = data ? `${data.documentTypeTitle || data.documentType} · ${data.documentNo}` : "Approval"
  const level = data ? levelText(data.currentLevel, data.levelCount, data.status) : ""

  async function decide(comment: string) {
    if (!decision || !data) return
    setWorking(true)
    try {
      await decideApproval(ctx, data.id, decision, comment, data.currentLevel)
      const done: Record<ApprovalDecision, string> = {
        approve: "Approved.",
        return: "Returned for correction.",
        reject: "Rejected.",
        cancel: "Submission withdrawn.",
      }
      toast.success(done[decision])
      setDecision(null)
      await client.invalidateQueries({ queryKey: [APPROVALS_QUERY_KEY] })
      onOpenChange(false)
    } catch (error) {
      if (!endSessionOnAuthFailure(error)) {
        toast.error(errorMessage(error, "Unable to finish this."))
        setDecision(null)
        void client.invalidateQueries({ queryKey: [APPROVALS_QUERY_KEY, "detail", ctx.organizationId, approvalId] })
      }
    } finally {
      setWorking(false)
    }
  }

  const failure = approval.error ?? doc.error

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90dvh] max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:max-w-[min(1400px,calc(100vw-2rem))]">
        <div className="border-b border-slate-200/70 py-1.5 pr-10 pl-4 sm:pl-6 dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DialogHeader className="min-w-0 flex-1 gap-0.5">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <DialogTitle className="truncate" title={title}>
                  {title}
                </DialogTitle>
                {data ? (
                  <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", requestStatusClassName(data.status))}>
                    {requestStatusLabel(data.status)}
                  </Badge>
                ) : null}
                {level ? (
                  <Badge variant="outline" className="rounded-full px-2 py-0 text-[11px]">
                    {level}
                  </Badge>
                ) : null}
              </div>
              <DialogDescription className="truncate" title={data?.description ?? undefined}>
                {data
                  ? [data.description, `submitted by ${data.submittedByName || "-"} · ${formatAuditDateTime(data.submittedDate)}`]
                      .filter(Boolean)
                      .join(" · ")
                  : "Loading…"}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap items-center gap-1.5">
              {data?.canApprove ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className={cn(ACTION_BUTTON_CLASS, "bg-emerald-600 text-white hover:bg-emerald-700")}
                    onClick={() => setDecision("approve")}
                  >
                    <CheckCircle2 className="size-3.5" /> Approve
                  </Button>
                  <Button type="button" size="sm" variant="outline" className={ACTION_BUTTON_CLASS} onClick={() => setDecision("return")}>
                    <Undo2 className="size-3.5" /> Return
                  </Button>
                  <Button type="button" size="sm" variant="destructive" className={ACTION_BUTTON_CLASS} onClick={() => setDecision("reject")}>
                    <XCircle className="size-3.5" /> Reject
                  </Button>
                </>
              ) : null}
              {data?.canCancel ? (
                <Button type="button" size="sm" variant="outline" className={ACTION_BUTTON_CLASS} onClick={() => setDecision("cancel")}>
                  <Undo2 className="size-3.5" /> Withdraw
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={ACTION_BUTTON_CLASS}
                disabled={!doc.data}
                onClick={() => window.print()}
              >
                <Printer className="size-3.5" /> Print
              </Button>
              {data?.link ? (
                <Button asChild type="button" size="sm" variant="ghost" className={ACTION_BUTTON_CLASS}>
                  <Link href={data.link} target="_blank" rel="noopener noreferrer" title="Open the document's screen in a new tab">
                    <ExternalLink className="size-3.5" /> Open screen
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
          {failure ? (
            <p className="mt-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              {errorMessage(failure, "Unable to load the document.")}
            </p>
          ) : null}
        </div>

        <ScrollArea
          className="min-h-0 w-full min-w-0 max-w-full flex-1"
          viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
        >
          <div className="grid gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="app-print-area min-w-0 space-y-3">
              <h2 className="hidden text-base font-semibold print:block">{title}</h2>
              {data?.submitComment ? (
                <p className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs wrap-break-word whitespace-pre-line text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-100">
                  <span className="font-semibold">Submitter&apos;s note: </span>
                  {data.submitComment}
                </p>
              ) : null}
              {doc.isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} className="h-8 rounded-lg" />
                  ))}
                </div>
              ) : doc.data ? (
                <ApprovalDocumentReport documentType={doc.data.documentType} view={doc.data.view} />
              ) : null}
            </div>

            <aside className="min-w-0 space-y-4 print:hidden">
              <section className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Approval levels</h3>
                {data ? <ApprovalLevels approval={data} /> : <Skeleton className="h-24 rounded-lg" />}
              </section>
              <section className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">History</h3>
                {data ? <ApprovalHistory approval={data} /> : <Skeleton className="h-24 rounded-lg" />}
              </section>
            </aside>
          </div>
        </ScrollArea>

        {decision && data ? (
          <ApprovalDecisionDialog
            kind={decision}
            subject={title}
            working={working}
            onOpenChange={(open) => !open && setDecision(null)}
            onConfirm={decide}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
