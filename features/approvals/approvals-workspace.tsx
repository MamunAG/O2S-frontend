"use client"

// The Approvals page: every document waiting for the caller's decision, what they submitted and what they decided,
// for every kind of document in the app (GMT costing first). A row opens the document dialog with the actions on
// top and the document's own view as the body. No menu permission: each member sees what is theirs
// (backend ApprovalScope). /approvals?id=<submission> (a notification's link) opens that submission at once.

import { useCallback, useEffect, useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCheck, Hourglass, Inbox, Layers, Send } from "lucide-react"

import { ModulePageHeader } from "@/components/module-page-header"
import { Card, CardContent } from "@/components/ui/card"
import { withSelectedCompany } from "@/lib/company-selection"
import { cn } from "@/lib/utils"

import { fetchApprovals, fetchApprovalSummary } from "./approvals.api"
import { EMPTY_APPROVAL_FILTERS, type ApprovalBox, type ApprovalFilters, type DocumentApproval } from "./approvals.types"
import { ApprovalDocumentDialog } from "./component/approval-document-dialog"
import { ApprovalsSection } from "./component/approvals-section"
import {
  APPROVALS_QUERY_KEY,
  endSessionOnAuthFailure,
  errorMessage,
  isAuthFailure,
  useApprovalDocumentTypes,
  useApprovalsContext,
} from "./use-approvals"

const BOXES: Array<{ value: ApprovalBox; label: string; icon: typeof Inbox }> = [
  { value: "WAITING", label: "Waiting for me", icon: Hourglass },
  { value: "SUBMITTED", label: "Submitted by me", icon: Send },
  { value: "ACTED", label: "Decided by me", icon: CheckCheck },
  { value: "ALL", label: "All", icon: Layers },
]

export function ApprovalsWorkspace({ apiUrl, initialId = "" }: { apiUrl: string; initialId?: string }) {
  const client = useQueryClient()
  const { ctx, organizationId, knownOrganizationId } = useApprovalsContext(apiUrl)
  const enabled = Boolean(organizationId)

  const [box, setBox] = useState<ApprovalBox>("WAITING")
  const [filters, setFilters] = useState<ApprovalFilters>(EMPTY_APPROVAL_FILTERS)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [openId, setOpenId] = useState(initialId)

  const types = useApprovalDocumentTypes(ctx)
  const summary = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "summary", organizationId],
    queryFn: () => fetchApprovalSummary(ctx),
    enabled,
  })
  const list = useQuery({
    queryKey: [APPROVALS_QUERY_KEY, "list", organizationId, box, filters, page, limit],
    queryFn: () => fetchApprovals(ctx, box, filters, page, limit),
    enabled,
    placeholderData: keepPreviousData,
  })

  const failure = list.error ?? summary.error ?? types.error
  useEffect(() => {
    if (failure) endSessionOnAuthFailure(failure)
  }, [failure])

  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: [APPROVALS_QUERY_KEY] })
  }, [client])

  const open = useCallback((approval: DocumentApproval) => setOpenId(approval.id), [])

  const closeDialog = useCallback(() => {
    setOpenId("")
    // A notification's ?id= is used once: closing leaves the plain page, so a refresh does not open it again.
    if (typeof window !== "undefined" && window.location.search.includes("id=")) window.history.replaceState(null, "", withSelectedCompany("/approvals"))
  }, [])

  const counts = summary.data
  const boxCount = (value: ApprovalBox) =>
    value === "WAITING" ? counts?.waiting : value === "SUBMITTED" ? counts?.submittedPending : undefined
  const badges = counts
    ? [
        { label: `${counts.waiting} waiting for you`, variant: counts.waiting > 0 ? ("default" as const) : ("secondary" as const) },
        { label: `${counts.submittedPending} of yours pending`, variant: "outline" as const },
        ...(counts.returnedRecently > 0 ? [{ label: `${counts.returnedRecently} returned (30 days)`, variant: "outline" as const }] : []),
      ]
    : []

  return (
    <div className="space-y-4 p-2 sm:p-3 lg:p-4">
      <ModulePageHeader
        eyebrow="My account"
        title="Approvals"
        description="আপনার সিদ্ধান্তের অপেক্ষায় থাকা ডকুমেন্ট, আর যেগুলো আপনি জমা দিয়েছেন বা সিদ্ধান্ত দিয়েছেন।"
        badges={badges}
        onRefresh={refresh}
      />

      {knownOrganizationId === "" ? (
        <Card className="border-dashed">
          <CardContent className="px-4 py-6 text-center text-sm text-slate-600 dark:text-slate-300">
            আগে একটি অর্গানাইজেশন বেছে নিন বা তৈরি করুন: অনুমোদন একটি অর্গানাইজেশনের ভেতরে হয়।
          </CardContent>
        </Card>
      ) : null}

      {failure && !isAuthFailure(failure) ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          {errorMessage(failure, "Unable to load the approvals.")}
        </div>
      ) : null}

      <div role="tablist" aria-label="Approval boxes" className="flex flex-wrap gap-1">
        {BOXES.map(({ value, label, icon: Icon }) => {
          const count = boxCount(value)
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={box === value}
              onClick={() => {
                setBox(value)
                setPage(1)
              }}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition",
                box === value
                  ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                  : "border-slate-200 bg-white/80 text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {label}
              {count != null ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[11px] tabular-nums",
                    box === value ? "bg-white/20 dark:bg-slate-900/15" : "bg-slate-100 dark:bg-white/10",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <ApprovalsSection
        box={box}
        data={list.data?.items ?? []}
        meta={list.data?.meta ?? null}
        page={page}
        limit={limit}
        loading={enabled && (list.isLoading || (list.isFetching && list.isPlaceholderData))}
        filters={filters}
        types={types.data ?? []}
        onFilterChange={(next) => {
          setFilters(next)
          setPage(1)
        }}
        onPageChange={setPage}
        onLimitChange={setLimit}
        onOpen={open}
      />

      {openId && enabled ? <ApprovalDocumentDialog key={openId} ctx={ctx} approvalId={openId} onOpenChange={(o) => !o && closeDialog()} /> : null}
    </div>
  )
}
