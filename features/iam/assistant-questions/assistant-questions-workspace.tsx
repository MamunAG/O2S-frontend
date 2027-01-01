"use client"

// IAM → Assistant Questions (the organization's admins): what the members asked the help assistant and what it answered,
// so an admin sees where people get stuck. Read only; the API removes old questions by itself.

import { useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Eye, ThumbsDown, ThumbsUp } from "lucide-react"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { ModulePageHeader } from "@/components/module-page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  fetchAssistantQuestions,
  type AssistantQuestionFilters,
  type AssistantQuestionRecord,
  type AssistantQuestionStatus,
} from "@/features/assistant/assistant.api"
import { AssistantAnswer } from "@/features/assistant/component/assistant-answer"
import { useRemindersContext } from "@/features/reminders/use-reminders"
import { endSession } from "@/lib/auth-session"

const QUERY_KEY = "assistant-questions"
const EMPTY_FILTERS: AssistantQuestionFilters = { search: "", status: "", isHelpful: "" }
const STATUS_LABELS: Record<AssistantQuestionStatus, string> = {
  ANSWERED: "Answered",
  NOT_FOUND: "No answer in the guides",
  FAILED: "AI did not answer",
  PENDING: "Waiting",
}
const STATUS_OPTIONS = [{ value: "", label: "All" }, ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))]
const FEEDBACK_OPTIONS = [
  { value: "", label: "All" },
  { value: "true", label: "Helpful" },
  { value: "false", label: "Not helpful" },
]

const userLabel = (row: AssistantQuestionRecord) => row.fullName || row.userName || "-"
const formatTokens = (count: number) => count.toLocaleString("en-US")
const formatCost = (cost: number) => `$${cost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: cost < 1 ? 5 : 2 })}`

/** "6,210 tokens · $0.0012", "" when the AI service reported nothing. */
function usageText(row: AssistantQuestionRecord) {
  if (row.inputTokens == null) return ""
  const tokens = `${formatTokens(row.inputTokens + (row.outputTokens ?? 0))} tokens`
  return row.cost == null ? tokens : `${tokens} · ${formatCost(row.cost)}`
}

function usageDetail(row: AssistantQuestionRecord) {
  if (row.inputTokens == null) return ""
  const cached = row.cachedTokens ? ` (${formatTokens(row.cachedTokens)} cached)` : ""
  const cost = row.cost == null ? "" : ` · ${formatCost(row.cost)}`
  return `AI calls: ${row.aiCalls ?? 1} · ${formatTokens(row.inputTokens)} tokens in${cached} · ${formatTokens(row.outputTokens ?? 0)} out${cost}`
}

const isSessionError = (message: string) => /session expired|unauthorized/i.test(message)

function StatusCell({ row }: { row: AssistantQuestionRecord }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={row.status === "ANSWERED" ? "secondary" : "outline"} className="h-auto px-1.5 text-[10px] whitespace-normal">
        {STATUS_LABELS[row.status] ?? row.status}
      </Badge>
      {row.isHelpful === true ? <ThumbsUp className="size-3 text-emerald-600 dark:text-emerald-400" aria-label="Helpful" /> : null}
      {row.isHelpful === false ? <ThumbsDown className="size-3 text-red-600 dark:text-red-400" aria-label="Not helpful" /> : null}
      {row.failureReason ? <p className="line-clamp-3 basis-full text-[11px] wrap-break-word text-red-700 dark:text-red-300" title={row.failureReason}>{row.failureReason}</p> : null}
    </div>
  )
}

export function AssistantQuestionsWorkspace({ apiUrl }: { apiUrl: string }) {
  const queryClient = useQueryClient()
  const { ctx, organizationId } = useRemindersContext(apiUrl)
  const [filters, setFilters] = useState<AssistantQuestionFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [viewing, setViewing] = useState<AssistantQuestionRecord | null>(null)

  const query = useQuery({
    queryKey: [QUERY_KEY, organizationId, filters, page, pageSize],
    queryFn: () => fetchAssistantQuestions(ctx, filters, page, pageSize),
    enabled: Boolean(organizationId),
    placeholderData: (previous) => previous,
  })
  const queryError = query.error instanceof Error ? query.error.message : ""
  if (queryError && isSessionError(queryError)) endSession()

  const summary = query.data?.metaData
  const total = query.data?.meta?.total ?? 0
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1

  function changeFilters(next: Partial<AssistantQuestionFilters>) {
    setFilters((current) => ({ ...current, ...next }))
    setPage(1)
  }

  const columns = useMemo<ColumnDef<AssistantQuestionRecord>[]>(
    () => [
      {
        id: "question",
        header: "Question",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="line-clamp-2 font-medium wrap-break-word">{row.original.question}</p>
            {row.original.errorText ? (
              <p className="truncate text-[11px] text-red-700 dark:text-red-300" title={row.original.errorText}>{row.original.errorText}</p>
            ) : null}
          </div>
        ),
      },
      { id: "page", header: "Page", cell: ({ row }) => <span className="text-[11px] break-all">{row.original.pagePath || "-"}</span> },
      { id: "status", header: "Answer", cell: ({ row }) => <StatusCell row={row.original} /> },
      { id: "usage", header: "Tokens", cell: ({ row }) => <span className="text-[11px] wrap-break-word" title={usageDetail(row.original)}>{usageText(row.original) || "-"}</span> },
      { id: "user", header: "User", cell: ({ row }) => <span className="wrap-break-word">{userLabel(row.original)}</span> },
      { id: "createdDate", header: "Asked", cell: ({ row }) => <span className="text-[11px]">{formatAuditDateTime(row.original.createdDate)}</span> },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <Button type="button" variant="ghost" size="icon-sm" aria-label="View answer" title="View answer" onClick={() => setViewing(row.original)}>
            <Eye className="size-3.5" />
          </Button>
        ),
      },
    ],
    [],
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className="min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4">
          <ModulePageHeader
            eyebrow="Security"
            title="Assistant Questions"
            description="ইউজাররা সহকারীকে কী জিজ্ঞেস করছে ও কোন প্রশ্নের উত্তর গাইডে নেই, তা এখানে দেখা যায়।"
            badges={
              summary
                ? [
                    { label: `Questions ${summary.questionCount}`, variant: "secondary" as const },
                    { label: `Users ${summary.userCount}`, variant: "outline" as const },
                    { label: `No answer ${summary.notFoundCount}`, variant: "outline" as const },
                    { label: `Not helpful ${summary.notHelpfulCount}`, variant: "outline" as const },
                    {
                      label: `30 days: ${formatTokens((summary.monthInputTokens ?? 0) + (summary.monthOutputTokens ?? 0))} tokens${summary.monthCost == null ? "" : `, ${formatCost(summary.monthCost)}`}`,
                      variant: "outline" as const,
                    },
                  ]
                : []
            }
            onRefresh={() => void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] })}
          />
          {queryError && !isSessionError(queryError) ? (
            <Alert variant="destructive">
              <AlertTitle>The questions could not be loaded</AlertTitle>
              <AlertDescription>{queryError}</AlertDescription>
            </Alert>
          ) : null}
          <AppDataSection<AssistantQuestionRecord>
            data={query.data?.items ?? []}
            columns={columns}
            loading={query.isPending || query.isFetching}
            getRowId={(row) => row.id}
            filters={
              <AppDataFilterForm
                debounceMs={FILTER_DEBOUNCE_MS}
                fields={[
                  { id: "search", label: "Search", kind: "text", value: filters.search, placeholder: "Question, answer or user", onValueChange: (value) => changeFilters({ search: value }) },
                  { id: "status", label: "Answer", kind: "select", value: filters.status, options: STATUS_OPTIONS, onValueChange: (value) => changeFilters({ status: value }) },
                  { id: "isHelpful", label: "Feedback", kind: "select", value: filters.isHelpful, options: FEEDBACK_OPTIONS, onValueChange: (value) => changeFilters({ isHelpful: value }) },
                ]}
                onReset={() => changeFilters(EMPTY_FILTERS)}
              />
            }
            emptyState="No questions found."
            pageSummary={`Showing ${first}–${Math.min(page * pageSize, total)} of ${total}`}
            page={page}
            totalPages={Math.max(query.data?.meta?.totalPages ?? 1, 1)}
            pageSize={pageSize}
            pageSizeOptions={[5, 10, 25, 50]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
            columnClassNames={{
              question: "w-80",
              page: "w-48",
              status: "w-56",
              usage: "w-32",
              user: "w-36",
              createdDate: "w-40",
              actions: "w-10 px-0.5 sticky right-0 z-10 border-l bg-white dark:bg-slate-950",
            }}
            renderMobileItem={(row) => (
              <div className="space-y-1.5 rounded-lg border p-3 text-xs">
                <p className="font-medium wrap-break-word">{row.question}</p>
                <StatusCell row={row} />
                <p className="text-[11px] break-all text-slate-500 dark:text-slate-400">
                  {userLabel(row)} · {formatAuditDateTime(row.createdDate)} · {row.pagePath || "-"}
                </p>
                {usageText(row) ? <p className="text-[11px] text-slate-500 dark:text-slate-400">{usageText(row)}</p> : null}
                <Button type="button" variant="outline" size="sm" onClick={() => setViewing(row)}>View answer</Button>
              </div>
            )}
          />
        </div>
      </ScrollArea>

      <Dialog open={viewing != null} onOpenChange={(open) => { if (!open) setViewing(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-hidden p-0 sm:max-w-xl">
          <div className="flex max-h-[90dvh] min-h-0 flex-col">
            <div className="border-b py-2 pr-10 pl-4">
              <DialogHeader className="gap-0.5">
                <DialogTitle className="wrap-break-word">{viewing?.question}</DialogTitle>
                <DialogDescription>
                  {viewing ? `${userLabel(viewing)} · ${formatAuditDateTime(viewing.createdDate)} · ${viewing.pagePath || "-"}` : ""}
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-[13px] leading-relaxed">
              {viewing?.errorText ? <p className="border-l-2 border-red-400 pl-2 text-xs text-red-700 dark:text-red-300">{viewing.errorText}</p> : null}
              {viewing?.answer ? <AssistantAnswer text={viewing.answer} /> : <p className="text-slate-500">{viewing ? (viewing.failureReason || STATUS_LABELS[viewing.status]) : ""}</p>}
              {viewing && usageDetail(viewing) ? <p className="border-t pt-2 text-[11px] text-slate-500 dark:text-slate-400">{usageDetail(viewing)}</p> : null}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
