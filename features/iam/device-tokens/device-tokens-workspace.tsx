"use client"

// IAM → Security → Device Tokens (global admins only): the push device tokens of the selected organization's members, each
// with the user it belongs to, so an admin can see who gets push on which browser / phone and remove a stale token.

import { useMemo, useState, useSyncExternalStore } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { Copy, MoreHorizontal, ShieldAlert, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { ModulePageHeader } from "@/components/module-page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { endSession, isGlobalAdmin, parseStoredAuthUser, type AuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"

import { browserName } from "../push-device"
import {
  deleteDeviceToken,
  fetchDeviceTokens,
  type ApiContext,
  type DeviceTokenFilters,
  type DeviceTokenRecord,
} from "./device-tokens.service"

const QUERY_KEY = "device-tokens"
const CELL = "h-8 py-1 text-xs"
const EMPTY_FILTERS: DeviceTokenFilters = { search: "", platform: "", notificationsEnabled: "" }
const PLATFORM_OPTIONS = [
  { value: "", label: "All" },
  { value: "web", label: "Web" },
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS" },
]
const NOTIFICATION_OPTIONS = [
  { value: "", label: "All" },
  { value: "true", label: "On" },
  { value: "false", label: "Off" },
]

function subscribeOrganization(onChange: () => void) {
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

function userLabel(row: DeviceTokenRecord) {
  return row.fullName || row.userName || row.email || row.userId
}

function platformLabel(platform?: string | null) {
  return platform === "android" ? "Android" : platform === "ios" ? "iOS" : "Web"
}

function isSessionError(message: string) {
  return /session expired|unauthorized/i.test(message)
}

async function copyToken(row: DeviceTokenRecord) {
  try {
    await navigator.clipboard.writeText(row.token)
    toast.success(`${userLabel(row)}'s token copied.`)
  } catch {
    toast.error("The token could not be copied.")
  }
}

function UserCell({ row }: { row: DeviceTokenRecord }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{userLabel(row)}</p>
      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
        {[row.userName, row.email].filter(Boolean).join(" · ") || "-"}
      </p>
      <div className="mt-0.5 flex flex-wrap gap-1">
        {row.memberRole === "admin" ? <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">Org admin</Badge> : null}
        {!row.isMemberActive ? <Badge variant="outline" className="h-4 px-1.5 text-[10px] text-amber-700 dark:text-amber-300">Membership inactive</Badge> : null}
        {!row.isUserActive ? <Badge variant="outline" className="h-4 px-1.5 text-[10px] text-red-700 dark:text-red-300">Login inactive</Badge> : null}
      </div>
    </div>
  )
}

function NotificationsBadge({ on }: { on: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2 text-[10px]",
        on
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-300",
      )}
    >
      {on ? "On" : "Off"}
    </Badge>
  )
}

function RowActions({ row, onRemove }: { row: DeviceTokenRecord; onRemove: (row: DeviceTokenRecord) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => void copyToken(row)}>
          <Copy className="size-3.5" />
          Copy token
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => onRemove(row)}>
          <Trash2 className="size-3.5" />
          Remove token
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeviceTokensWorkspace({ apiUrl }: { apiUrl: string }) {
  const queryClient = useQueryClient()
  const organizationId = useSyncExternalStore(subscribeOrganization, readSelectedOrganizationId, () => "")
  const user = useSyncExternalStore(subscribeOrganization, readStoredUser, () => null)
  const admin = isGlobalAdmin(user)
  const ctx = useMemo<ApiContext>(() => ({ apiUrl, organizationId }), [apiUrl, organizationId])

  const [filters, setFilters] = useState<DeviceTokenFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [removing, setRemoving] = useState<DeviceTokenRecord | null>(null)
  const [working, setWorking] = useState(false)

  const query = useQuery({
    queryKey: [QUERY_KEY, organizationId, filters, page, pageSize],
    queryFn: () => fetchDeviceTokens(ctx, filters, page, pageSize),
    enabled: admin && Boolean(organizationId),
    placeholderData: (previous) => previous,
  })
  const queryError = query.error instanceof Error ? query.error.message : ""
  if (queryError && isSessionError(queryError)) endSession()

  const rows = query.data?.items ?? []
  const meta = query.data?.meta
  const summary = query.data?.metaData ?? null
  const total = meta?.total ?? 0
  const totalPages = Math.max(meta?.totalPages ?? 1, 1)
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  function changeFilters(next: Partial<DeviceTokenFilters>) {
    setFilters((current) => ({ ...current, ...next }))
    setPage(1)
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] })
  }

  async function confirmRemove() {
    if (!removing) return
    setWorking(true)
    try {
      await deleteDeviceToken(ctx, removing.id)
      toast.success(`The device token of ${userLabel(removing)} was removed.`)
      setRemoving(null)
      refresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : "The device token could not be removed."
      if (isSessionError(message)) endSession()
      else toast.error(message)
    } finally {
      setWorking(false)
    }
  }

  const columns = useMemo<ColumnDef<DeviceTokenRecord>[]>(
    () => [
      {
        id: "user",
        header: "User",
        cell: ({ row }) => <UserCell row={row.original} />,
      },
      {
        id: "device",
        header: "Device",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate" title={row.original.userAgent ?? undefined}>{browserName(row.original.userAgent)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{platformLabel(row.original.platform)}</p>
          </div>
        ),
      },
      {
        id: "token",
        header: "Token",
        cell: ({ row }) => (
          <button
            type="button"
            className="inline-flex max-w-full items-center gap-1 rounded-md font-mono text-[11px] text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            title={`${row.original.token}\n\nClick to copy`}
            onClick={() => void copyToken(row.original)}
          >
            <span className="truncate">…{row.original.tokenEnd}</span>
            <Copy className="size-3 shrink-0" aria-hidden />
          </button>
        ),
      },
      {
        id: "notifications",
        header: "Notifications",
        cell: ({ row }) => <NotificationsBadge on={row.original.notificationsEnabled} />,
      },
      {
        id: "createdDate",
        header: "Registered",
        cell: ({ row }) => <span className="text-[11px]">{formatAuditDateTime(row.original.createdDate)}</span>,
      },
      {
        id: "lastSeenDate",
        header: "Last seen",
        cell: ({ row }) => <span className="text-[11px]">{formatAuditDateTime(row.original.lastSeenDate)}</span>,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => <RowActions row={row.original} onRemove={setRemoving} />,
      },
    ],
    [],
  )

  const badges = summary
    ? [
        { label: `Tokens ${summary.tokenCount}`, variant: "secondary" as const },
        { label: `Users ${summary.userCount}`, variant: "outline" as const },
        { label: `Web ${summary.webCount} · Android ${summary.androidCount} · iOS ${summary.iosCount}`, variant: "outline" as const },
        ...(summary.notificationsOffCount ? [{ label: `Notifications off ${summary.notificationsOffCount}`, variant: "outline" as const }] : []),
      ]
    : [{ label: "Admins only", variant: "secondary" as const }]

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className="min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4">
          <ModulePageHeader
            eyebrow="Security"
            title="Device Tokens"
            description="এই অর্গানাইজেশনের সদস্যদের কোন ব্রাউজার / ফোনে পুশ নোটিফিকেশন যায়, তাদের টোকেন ও ইউজার এখানে দেখা যায়।"
            badges={badges}
            onRefresh={admin ? refresh : undefined}
          />

          {!admin ? (
            <Alert>
              <ShieldAlert aria-hidden />
              <AlertTitle>Only an admin can see device tokens</AlertTitle>
              <AlertDescription>এই পেজটি শুধু অ্যাপের অ্যাডমিনদের জন্য।</AlertDescription>
            </Alert>
          ) : (
            <>
              {queryError && !isSessionError(queryError) ? (
                <Alert variant="destructive">
                  <AlertTitle>The device tokens could not be loaded</AlertTitle>
                  <AlertDescription>{queryError}</AlertDescription>
                </Alert>
              ) : null}
              <AppDataSection<DeviceTokenRecord>
                data={rows}
                columns={columns}
                loading={query.isPending || query.isFetching}
                getRowId={(row) => row.id}
                filters={
                  <AppDataFilterForm
                    debounceMs={FILTER_DEBOUNCE_MS}
                    fields={[
                      {
                        id: "search",
                        label: "Search",
                        kind: "text",
                        value: filters.search,
                        placeholder: "User, email or token",
                        onValueChange: (value) => changeFilters({ search: value }),
                      },
                      {
                        id: "platform",
                        label: "Platform",
                        kind: "select",
                        value: filters.platform,
                        options: PLATFORM_OPTIONS,
                        onValueChange: (value) => changeFilters({ platform: value }),
                      },
                      {
                        id: "notificationsEnabled",
                        label: "Notifications",
                        kind: "select",
                        value: filters.notificationsEnabled,
                        options: NOTIFICATION_OPTIONS,
                        onValueChange: (value) => changeFilters({ notificationsEnabled: value }),
                      },
                    ]}
                    onReset={() => changeFilters(EMPTY_FILTERS)}
                  />
                }
                emptyState="No device tokens: no member of this organization has allowed push notifications yet."
                pageSummary={`Showing ${first}–${last} of ${total}`}
                page={page}
                totalPages={totalPages}
                pageSize={pageSize}
                pageSizeOptions={[5, 10, 25, 50]}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
                columnClassNames={{
                  user: "w-56",
                  device: "w-40",
                  token: "w-32",
                  notifications: "w-28",
                  createdDate: "w-40",
                  lastSeenDate: "w-40",
                  actions: "w-10 px-0.5 sticky right-0 z-10 border-l bg-white dark:bg-slate-950",
                }}
                renderMobileItem={(row) => (
                  <div className={cn("space-y-1.5 rounded-lg border p-3", CELL)}>
                    <div className="flex items-start justify-between gap-2">
                      <UserCell row={row} />
                      <RowActions row={row} onRemove={setRemoving} />
                    </div>
                    <p>
                      {browserName(row.userAgent)} · {platformLabel(row.platform)} · <NotificationsBadge on={row.notificationsEnabled} />
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">…{row.tokenEnd}</p>
                    <p className="text-[11px] text-slate-500">
                      Registered: {formatAuditDateTime(row.createdDate)} · Last seen: {formatAuditDateTime(row.lastSeenDate)}
                    </p>
                  </div>
                )}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <AppConfirmDialog
        open={removing != null}
        title="Remove device token?"
        description={
          removing
            ? `${userLabel(removing)}-এর ${browserName(removing.userAgent)} ডিভাইসে আর পুশ যাবে না, যতক্ষণ না অ্যাপ আবার টোকেনটি রেজিস্টার করে (নোটিফিকেশন চালু রেখে পরের বার অ্যাপ খুললে)।`
            : ""
        }
        confirmLabel="Remove"
        destructive
        working={working}
        onOpenChange={(open) => {
          if (!open && !working) setRemoving(null)
        }}
        onConfirm={() => void confirmRemove()}
      />
    </div>
  )
}
