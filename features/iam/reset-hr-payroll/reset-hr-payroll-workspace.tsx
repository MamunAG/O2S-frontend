"use client"

// IAM → Reset → Reset HR-Payroll (global admins only): how much data each HR & Payroll page of the selected company holds,
// and its permanent delete, a page at a time or all at once. Always the current organization and the top bar's company.

import { useMemo, useState, useSyncExternalStore } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { ShieldAlert, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { AppDataSection } from "@/components/app-data-section"
import Link from "@/components/app-link"
import { ModulePageHeader } from "@/components/module-page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { endSession, isGlobalAdmin, parseStoredAuthUser, type AuthUser } from "@/lib/auth-session"
import { readSelectedCompanyId } from "@/lib/company-selection"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ResetConfirmDialog } from "./reset-confirm-dialog"
import { fetchResetSummary, PAGE_LINKS, resetHrPayroll, type ApiContext, type ResetPage } from "./reset-hr-payroll.service"

const QUERY_KEY = "reset-hr-payroll"
const EMPLOYEE_NOTE = "যেসব Job-এ এই কর্মীদের কেউ মার্চেন্ডাইজার, সেখানে মার্চেন্ডাইজার খালি হয়ে যাবে। লগইন ইউজার মুছবে না।"

function subscribe(onChange: () => void) {
  window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

let cachedUser: { raw: string | null; user: AuthUser | null } | null = null
function readStoredUser() {
  const raw = window.localStorage.getItem("auth_user")
  if (cachedUser?.raw !== raw) cachedUser = { raw, user: parseStoredAuthUser(raw) }
  return cachedUser.user
}

const count = (value: number) => value.toLocaleString("en-US")
const isSessionError = (message: string) => /session expired|unauthorized/i.test(message)

function tablesLine(page: ResetPage) {
  return page.tables.map((table) => `${table.name} ${count(table.totalRows)}`).join(" · ")
}

function PageCell({ page }: { page: ResetPage }) {
  const href = PAGE_LINKS[page.key]
  return (
    <div className="min-w-0">
      {href ? (
        <Link href={href} className="font-medium hover:underline">{page.title}</Link>
      ) : (
        <span className="font-medium">{page.title}</span>
      )}
      <p className="text-[11px] whitespace-normal text-slate-500 dark:text-slate-400">{tablesLine(page)}</p>
    </div>
  )
}

function DeleteButton({ page, onDelete }: { page: ResetPage; onDelete: (page: ResetPage) => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-7 px-2 text-xs text-destructive hover:text-destructive"
      disabled={page.totalRows === 0}
      aria-label={`Delete ${page.title} data`}
      onClick={() => onDelete(page)}
    >
      <Trash2 className="size-3.5" />
      Delete
    </Button>
  )
}

export function ResetHrPayrollWorkspace({ apiUrl }: { apiUrl: string }) {
  const queryClient = useQueryClient()
  const organizationId = useSyncExternalStore(subscribe, readSelectedOrganizationId, () => "")
  const companyId = useSyncExternalStore(subscribe, () => readSelectedCompanyId(), () => "")
  const user = useSyncExternalStore(subscribe, readStoredUser, () => null)
  const admin = isGlobalAdmin(user)
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId, companyId }), [apiUrl, organizationId, companyId])

  /** What the dialog asks about: a page, or "all". */
  const [target, setTarget] = useState<ResetPage | "all" | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState("")

  const query = useQuery({
    queryKey: [QUERY_KEY, organizationId, companyId],
    queryFn: () => fetchResetSummary(ctx),
    enabled: admin && Boolean(organizationId && companyId),
  })
  const queryError = query.error instanceof Error ? query.error.message : ""
  if (queryError && isSessionError(queryError)) endSession()
  const summary = query.data ?? null

  function open(next: ResetPage | "all") {
    setError("")
    setTarget(next)
  }

  async function confirm(confirmText: string) {
    if (!target) return
    setWorking(true)
    setError("")
    try {
      const result = await resetHrPayroll(ctx, target === "all" ? null : target.key, confirmText)
      toast.success(`${count(result.removedRows)} records of ${target === "all" ? "HR & Payroll" : target.title} were deleted for good.`)
      setTarget(null)
      // Every HR page's cached list may hold what is gone.
      void queryClient.invalidateQueries()
    } catch (err) {
      const message = err instanceof Error ? err.message : "The data could not be deleted."
      if (isSessionError(message)) endSession()
      else setError(message)
    } finally {
      setWorking(false)
    }
  }

  const columns = useMemo<ColumnDef<ResetPage>[]>(
    () => [
      { id: "sl", header: "SL", cell: ({ row }) => row.index + 1 },
      { id: "page", header: "Page", cell: ({ row }) => <PageCell page={row.original} /> },
      {
        id: "active",
        header: () => <div className="text-right">Active</div>,
        cell: ({ row }) => <div className="text-right tabular-nums">{count(row.original.totalRows - row.original.deletedRows)}</div>,
      },
      {
        id: "deleted",
        header: () => <div className="text-right">Deleted list</div>,
        cell: ({ row }) => <div className="text-right tabular-nums">{count(row.original.deletedRows)}</div>,
      },
      {
        id: "total",
        header: () => <div className="text-right">Total</div>,
        cell: ({ row }) => <div className="text-right font-medium tabular-nums">{count(row.original.totalRows)}</div>,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => <DeleteButton page={row.original} onDelete={open} />,
      },
    ],
    [],
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className="min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4">
          <ModulePageHeader
            eyebrow="Reset"
            title="Reset HR-Payroll"
            description="HR & Payroll-এর কোন পেজে কত ডাটা আছে দেখুন, আর দরকার হলে একটি পেজের বা সব ডাটা চিরতরে মুছুন।"
            badges={summary
              ? [
                  { label: summary.companyName, variant: "secondary" },
                  { label: `Total ${count(summary.totalRows)}` },
                  { label: `Deleted list ${count(summary.deletedRows)}` },
                ]
              : [{ label: "Admins only", variant: "secondary" }]}
            onRefresh={admin && companyId ? () => void query.refetch() : undefined}
            actions={admin && summary ? (
              <Button type="button" variant="destructive" size="sm" disabled={summary.totalRows === 0} onClick={() => open("all")}>
                <Trash2 className="size-3.5" />
                Delete all HR-Payroll data
              </Button>
            ) : undefined}
          />

          {!admin ? (
            <Alert>
              <ShieldAlert aria-hidden />
              <AlertTitle>Only an admin can reset HR-Payroll</AlertTitle>
              <AlertDescription>এই পেজটি শুধু অ্যাপের অ্যাডমিনদের জন্য।</AlertDescription>
            </Alert>
          ) : !companyId ? (
            <Alert>
              <AlertTitle>Select a company</AlertTitle>
              <AlertDescription>উপরের বার থেকে একটি কোম্পানি বাছাই করুন।</AlertDescription>
            </Alert>
          ) : (
            <>
              {queryError && !isSessionError(queryError) ? (
                <Alert variant="destructive">
                  <AlertTitle>The data could not be counted</AlertTitle>
                  <AlertDescription>{queryError}</AlertDescription>
                </Alert>
              ) : null}
              {summary?.uncovered.length ? (
                <Alert variant="destructive">
                  <AlertTitle>Some HR data is not part of this reset yet</AlertTitle>
                  <AlertDescription>{summary.uncovered.join(", ")}</AlertDescription>
                </Alert>
              ) : null}
              <AppDataSection<ResetPage>
                data={summary?.pages ?? []}
                columns={columns}
                loading={query.isFetching}
                getRowId={(row) => row.key}
                emptyState="No HR & Payroll page."
                pageSummary={summary ? `${summary.pages.length} pages · ${count(summary.totalRows)} records` : ""}
                columnClassNames={{
                  sl: "w-10",
                  page: "w-96",
                  active: "w-24",
                  deleted: "w-28",
                  total: "w-24",
                  actions: "w-24 px-1 sticky right-0 z-10 border-l bg-white dark:bg-slate-950",
                }}
                renderMobileItem={(row) => (
                  <div className="space-y-1.5 rounded-lg border p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <PageCell page={row} />
                      <DeleteButton page={row} onDelete={open} />
                    </div>
                    <p className="tabular-nums">
                      Total {count(row.totalRows)} · Active {count(row.totalRows - row.deletedRows)} · Deleted list {count(row.deletedRows)}
                    </p>
                  </div>
                )}
              />
            </>
          )}
        </div>
      </ScrollArea>

      {target && summary ? (
        <ResetConfirmDialog
          title={target === "all" ? "Delete all HR-Payroll data?" : `Delete ${target.title} data?`}
          companyName={summary.companyName}
          totalRows={target === "all" ? summary.totalRows : target.totalRows}
          deletedRows={target === "all" ? summary.deletedRows : target.deletedRows}
          tables={target === "all"
            ? summary.pages.map((page) => ({ name: page.title, totalRows: page.totalRows, deletedRows: page.deletedRows }))
            : target.tables}
          note={target === "all" || target.key === "employees" ? EMPLOYEE_NOTE : undefined}
          working={working}
          error={error}
          onCancel={() => setTarget(null)}
          onConfirm={(text) => void confirm(text)}
        />
      ) : null}
    </div>
  )
}
