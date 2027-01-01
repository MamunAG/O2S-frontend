"use client"

// IAM → Page access requests (the organization's admins): what members asked for with "Request access" on a page they may not
// open. The ones waiting come first; the notification's link (?request=) opens its request at once.

import { useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Eye, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { ModulePageHeader } from "@/components/module-page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useRemindersContext } from "@/features/reminders/use-reminders"
import { endSession } from "@/lib/auth-session"
import { reloadForOrganization } from "@/lib/company-selection"
import { switchOrganization } from "@/lib/organization-selection"

import { PageAccessRequestDialog } from "./page-access-request-dialog"
import {
  fetchPageAccessRequest,
  fetchPageAccessRequests,
  type PageAccessRequestFilters,
  type PageAccessRequestRecord,
} from "./page-access-requests.api"
import { PAGE_ACCESS_STATUS_LABELS, PageAccessStatusBadge, requesterLabel } from "./page-access-status"

const QUERY_KEY = "page-access-requests"
const EMPTY_FILTERS: PageAccessRequestFilters = { search: "", status: "" }
const STATUS_OPTIONS = [{ value: "", label: "All" }, ...Object.entries(PAGE_ACCESS_STATUS_LABELS).map(([value, label]) => ({ value, label }))]

const isSessionError = (message: string) => /session expired|unauthorized/i.test(message)

function ReviewButton({ row, onOpen }: { row: PageAccessRequestRecord; onOpen: (row: PageAccessRequestRecord) => void }) {
  return row.status === "PENDING" ? (
    <Button type="button" size="sm" className="rounded-lg" onClick={() => onOpen(row)}>Review</Button>
  ) : (
    <Button type="button" variant="ghost" size="icon-sm" aria-label="View request" title="View request" onClick={() => onOpen(row)}>
      <Eye className="size-3.5" />
    </Button>
  )
}

export function PageAccessRequestsWorkspace({
  apiUrl,
  linkedRequestId = "",
  linkedOrganizationId = "",
}: {
  apiUrl: string
  linkedRequestId?: string
  linkedOrganizationId?: string
}) {
  const queryClient = useQueryClient()
  const { ctx, organizationId } = useRemindersContext(apiUrl)
  const [filters, setFilters] = useState<PageAccessRequestFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [opened, setOpened] = useState<PageAccessRequestRecord | null>(null)
  const [linkClosed, setLinkClosed] = useState(false)
  const [switching, setSwitching] = useState(false)

  const query = useQuery({
    queryKey: [QUERY_KEY, organizationId, filters, page, pageSize],
    queryFn: () => fetchPageAccessRequests(ctx, filters, page, pageSize),
    enabled: Boolean(organizationId),
    placeholderData: (previous) => previous,
  })
  const queryError = query.error instanceof Error ? query.error.message : ""
  if (queryError && isSessionError(queryError)) endSession()

  // The link may be of another organization than the one worked in: its admin switches first.
  const isOtherOrganization = Boolean(organizationId && linkedOrganizationId && linkedOrganizationId !== organizationId)
  const linked = useQuery({
    queryKey: [QUERY_KEY, organizationId, "linked", linkedRequestId],
    queryFn: () => fetchPageAccessRequest(ctx, linkedRequestId),
    enabled: Boolean(organizationId && linkedRequestId) && !isOtherOrganization,
  })
  const reviewing = opened ?? (linkClosed ? null : (linked.data ?? null))

  const summary = query.data?.metaData
  const total = query.data?.meta?.total ?? 0
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const refresh = () => void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] })

  function changeFilters(next: Partial<PageAccessRequestFilters>) {
    setFilters((current) => ({ ...current, ...next }))
    setPage(1)
  }

  async function openLinkedOrganization() {
    setSwitching(true)
    try {
      await switchOrganization(linkedOrganizationId)
      reloadForOrganization()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to switch organization right now.")
      setSwitching(false)
    }
  }

  const columns = useMemo<ColumnDef<PageAccessRequestRecord>[]>(
    () => [
      {
        id: "user",
        header: "User",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium wrap-break-word">{requesterLabel(row.original)}</p>
            <p className="text-[11px] wrap-anywhere text-slate-500 dark:text-slate-400">{row.original.email || row.original.userName || ""}</p>
          </div>
        ),
      },
      {
        id: "menu",
        header: "Page (menu)",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium wrap-break-word">{row.original.menuName || "-"}</p>
            <p className="text-[11px] wrap-break-word text-slate-500 dark:text-slate-400">{[row.original.moduleName, row.original.companyName].filter(Boolean).join(" · ")}</p>
          </div>
        ),
      },
      { id: "message", header: "Message", cell: ({ row }) => <p className="line-clamp-2 wrap-anywhere" title={row.original.message ?? ""}>{row.original.message || "-"}</p> },
      { id: "status", header: "Status", cell: ({ row }) => <PageAccessStatusBadge status={row.original.status} /> },
      { id: "createdDate", header: "Requested", cell: ({ row }) => <span className="text-[11px]">{formatAuditDateTime(row.original.createdDate)}</span> },
      {
        id: "reviewed",
        header: "Answered",
        cell: ({ row }) =>
          row.original.reviewedDate ? (
            <div className="min-w-0">
              <p className="font-medium wrap-break-word">{row.original.reviewedByName || "-"}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatAuditDateTime(row.original.reviewedDate)}</p>
            </div>
          ) : "-",
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => <ReviewButton row={row.original} onOpen={setOpened} />,
      },
    ],
    [],
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className="min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4">
          <ModulePageHeader
            eyebrow="Access"
            title="Page access requests"
            description="ইউজাররা যেসব পেজের অনুমতি চেয়েছেন, এখান থেকে সেগুলো অনুমোদন বা বাতিল করুন।"
            badges={
              summary
                ? [
                    { label: `Waiting ${summary.pendingCount}`, variant: "secondary" as const },
                    { label: `Approved ${summary.approvedCount}`, variant: "outline" as const },
                    { label: `Rejected ${summary.rejectedCount}`, variant: "outline" as const },
                  ]
                : []
            }
            onRefresh={refresh}
          />
          {isOtherOrganization ? (
            <Alert>
              <AlertTitle>This request is in another organization</AlertTitle>
              <AlertDescription className="space-y-2">
                <p>অনুরোধটি দেখতে আগে সেই অর্গানাইজেশনে যান।</p>
                <Button type="button" size="sm" disabled={switching} onClick={() => void openLinkedOrganization()}>
                  {switching ? <Loader2 className="size-3 animate-spin" /> : null}
                  Switch organization and open it
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}
          {linked.data === null ? (
            <Alert>
              <AlertTitle>The request of the link was not found</AlertTitle>
              <AlertDescription>অনুরোধটি আর নেই, অথবা এটি শুধু সিস্টেম অ্যাডমিন দেখতে পারেন।</AlertDescription>
            </Alert>
          ) : null}
          {queryError && !isSessionError(queryError) ? (
            <Alert variant="destructive">
              <AlertTitle>The requests could not be loaded</AlertTitle>
              <AlertDescription>{queryError}</AlertDescription>
            </Alert>
          ) : null}
          <AppDataSection<PageAccessRequestRecord>
            data={query.data?.items ?? []}
            columns={columns}
            loading={query.isPending || query.isFetching}
            getRowId={(row) => row.id}
            filters={
              <AppDataFilterForm
                debounceMs={FILTER_DEBOUNCE_MS}
                fields={[
                  { id: "search", label: "Search", kind: "text", value: filters.search, placeholder: "User, menu or message", onValueChange: (value) => changeFilters({ search: value }) },
                  { id: "status", label: "Status", kind: "select", value: filters.status, options: STATUS_OPTIONS, onValueChange: (value) => changeFilters({ status: value }) },
                ]}
                onReset={() => changeFilters(EMPTY_FILTERS)}
              />
            }
            emptyState="No page access requests found."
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
              user: "w-48",
              menu: "w-52",
              message: "w-64",
              status: "w-24",
              createdDate: "w-40",
              reviewed: "w-40",
              actions: "w-20 px-1 sticky right-0 z-10 border-l bg-white dark:bg-slate-950",
            }}
            renderMobileItem={(row) => (
              <div className="space-y-1.5 rounded-lg border p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium wrap-break-word">{requesterLabel(row)}</p>
                  <PageAccessStatusBadge status={row.status} />
                </div>
                <p className="wrap-break-word">{[row.menuName, row.companyName].filter(Boolean).join(" · ")}</p>
                {row.message ? <p className="wrap-anywhere text-slate-600 dark:text-slate-300">{row.message}</p> : null}
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Requested: {formatAuditDateTime(row.createdDate)}</p>
                {row.reviewedDate ? <p className="text-[11px] text-slate-500 dark:text-slate-400">Answered: {row.reviewedByName || "-"} · {formatAuditDateTime(row.reviewedDate)}</p> : null}
                <ReviewButton row={row} onOpen={setOpened} />
              </div>
            )}
          />
        </div>
      </ScrollArea>

      {reviewing ? (
        <PageAccessRequestDialog
          key={`${reviewing.id}:${reviewing.rowVersion}`}
          ctx={ctx}
          request={reviewing}
          onClose={() => {
            setOpened(null)
            setLinkClosed(true)
          }}
          onChanged={refresh}
        />
      ) : null}
    </div>
  )
}
