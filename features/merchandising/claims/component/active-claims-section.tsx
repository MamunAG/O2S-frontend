"use client"

import { useMemo } from "react"
import { MessageSquareWarning, MoreHorizontal } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { APP_AUDIT_COLUMN_CLASS_NAMES, appAuditColumns, AppAuditLines } from "@/components/app-audit-columns"
import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { moneyIn, PINNED_ACTIONS_CLASS } from "@/features/merchandising/payments/component/payment-common"
import type { PaymentAccessRules } from "@/features/merchandising/payments/use-payment-documents"
import { cn } from "@/lib/utils"

import {
  claimStatusLabel,
  claimTypeLabel,
  EMPTY_FILTERS,
  formatDay,
  type ClaimFilterValues,
  type ClaimRecord,
  type PaginationMeta,
} from "../claim.types"
import { ClaimFilters, type ClaimFilterLoaders } from "./claim-filters"

export type ClaimRowAction = "open" | "agree" | "reject" | "factoryShare" | "recovery" | "reopen" | "delete"

type ClaimState = Pick<ClaimRecord, "status" | "settledAmount" | "recoveredAmount" | "factoryShareAmount" | "recoveryBalanceAmount">

/**
 * What may be done with a claim now: an open one is edited, agreed, rejected or deleted; an agreed one gets the factory's
 * share and its recoveries, and is reopened only while nothing settled or recovered it (the API's 409); a rejected one is
 * reopened or deleted.
 */
export function claimSteps(claim: ClaimState | null | undefined, access: PaymentAccessRules) {
  const status = claim?.status ?? "OPEN"
  const open = status === "OPEN"
  const agreed = status === "AGREED"
  const untouched = !(claim?.settledAmount ?? 0) && !(claim?.recoveredAmount ?? 0)
  return {
    edit: open && access.canUpdate,
    agree: open && access.canUpdate,
    reject: open && access.canUpdate,
    factoryShare: agreed && access.canUpdate,
    recovery: agreed && access.canUpdate && (claim?.recoveryBalanceAmount ?? 0) > 0,
    reopen: !open && access.canUpdate && untouched,
    delete: !agreed && access.canDelete,
  }
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  OPEN: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200",
  AGREED: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  REJECTED: "border-slate-300 bg-slate-50 text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200",
}

export function ClaimStatusBadge({ status, className }: { status?: string | null; className?: string }) {
  return (
    <Badge variant="outline" className={cn("rounded-full px-2 py-0 text-[11px]", STATUS_BADGE_CLASS[status ?? "OPEN"], className)}>
      {claimStatusLabel(status ?? "OPEN")}
    </Badge>
  )
}

/** "Settled USD 1,200.00 · Balance USD 300.00": the buyer side of an agreed claim. */
export const buyerSideText = (record: Pick<ClaimRecord, "status" | "currencyCode" | "settledAmount" | "balanceAmount">) =>
  record.status === "AGREED" ? `Settled ${moneyIn(record.currencyCode, record.settledAmount)} · Balance ${moneyIn(record.currencyCode, record.balanceAmount)}` : "-"

type RowActionHandlers = {
  access: PaymentAccessRules
  onAction: (record: ClaimRecord, action: ClaimRowAction) => void
}

function RowActions({ record, access, onAction }: RowActionHandlers & { record: ClaimRecord }) {
  const steps = claimSteps(record, access)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
          <MoreHorizontal className="size-3.5" />
          <span className="sr-only">Open actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => onAction(record, "open")}>{steps.edit ? "Edit claim" : "View claim"}</DropdownMenuItem>
        {steps.agree ? <DropdownMenuItem onSelect={() => onAction(record, "agree")}>Agree claim</DropdownMenuItem> : null}
        {steps.reject ? <DropdownMenuItem onSelect={() => onAction(record, "reject")}>Reject claim</DropdownMenuItem> : null}
        {steps.factoryShare ? <DropdownMenuItem onSelect={() => onAction(record, "factoryShare")}>Change factory share</DropdownMenuItem> : null}
        {steps.recovery ? <DropdownMenuItem onSelect={() => onAction(record, "recovery")}>Record recovery</DropdownMenuItem> : null}
        {steps.reopen ? <DropdownMenuItem onSelect={() => onAction(record, "reopen")}>Reopen claim</DropdownMenuItem> : null}
        {steps.delete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onAction(record, "delete")}>
              Delete claim
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveClaimsSection({
  data,
  meta,
  page,
  limit,
  loading,
  filters,
  loaders,
  access,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onAction,
}: RowActionHandlers & {
  data: ClaimRecord[]
  meta: PaginationMeta | null
  page: number
  limit: number
  loading: boolean
  filters: ClaimFilterValues
  loaders: ClaimFilterLoaders
  onFilterChange: (next: ClaimFilterValues) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextPageSize: number) => void
}) {
  const filtersActive = Object.values(filters).some((value) => value.trim())

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No claims found"
    const start = (meta.page - 1) * meta.limit + 1
    const end = Math.min(meta.page * meta.limit, meta.total)
    return `Showing ${start}-${end} of ${meta.total}`
  }, [meta])

  const columns = useMemo<ColumnDef<ClaimRecord>[]>(() => [
    {
      id: "claimNo",
      header: "Claim No",
      cell: ({ row }) => (
        <div className="max-w-44 pl-4">
          <p className="truncate text-xs font-semibold text-slate-950 dark:text-slate-50">{row.original.claimNo || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {claimTypeLabel(row.original.claimType)} · {formatDay(row.original.claimDate)}
          </p>
        </div>
      ),
    },
    {
      id: "buyer",
      header: "Buyer / Against",
      cell: ({ row }) => {
        const links = [row.original.invoiceNo, row.original.shipmentNo, row.original.inspectionNo].filter(Boolean).join(" · ")
        return (
          <div className="max-w-56">
            <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.buyerName ?? undefined}>{row.original.buyerName || "-"}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={links}>{links || "-"}</p>
          </div>
        )
      },
    },
    {
      id: "description",
      header: "Description",
      cell: ({ row }) => (
        <div className="max-w-60">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.description}>{row.original.description || "-"}</p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.buyerReference || "-"}</p>
        </div>
      ),
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Claimed / Agreed</span>,
      cell: ({ row }) => (
        <div className="text-right">
          <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{moneyIn(row.original.currencyCode, row.original.claimedAmount)}</p>
          <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {row.original.status === "AGREED" ? moneyIn(row.original.currencyCode, row.original.agreedAmount) : "-"}
          </p>
        </div>
      ),
    },
    {
      id: "settled",
      header: () => <span className="block text-right">Buyer Settled / Balance</span>,
      cell: ({ row }) =>
        row.original.status === "AGREED" ? (
          <div className="text-right">
            <p className="whitespace-nowrap text-xs tabular-nums text-slate-700 dark:text-slate-200">{moneyIn(row.original.currencyCode, row.original.settledAmount)}</p>
            <p
              className={cn(
                "whitespace-nowrap text-[11px] tabular-nums",
                row.original.balanceAmount > 0 ? "text-amber-700 dark:text-amber-300" : "text-slate-500 dark:text-slate-400",
              )}
            >
              {moneyIn(row.original.currencyCode, row.original.balanceAmount)}
            </p>
          </div>
        ) : (
          <p className="text-right text-xs text-slate-400">-</p>
        ),
    },
    {
      id: "factory",
      header: "Factory Share / Recovered",
      cell: ({ row }) => (
        <div className="max-w-52">
          <p className="truncate text-xs text-slate-700 dark:text-slate-200" title={row.original.supplierName ?? undefined}>{row.original.supplierName || "-"}</p>
          <p className="truncate text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {row.original.status === "AGREED" && row.original.factoryShareAmount > 0
              ? `${moneyIn(row.original.currencyCode, row.original.factoryShareAmount)} · recovered ${moneyIn(row.original.currencyCode, row.original.recoveredAmount)}`
              : "-"}
          </p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <ClaimStatusBadge status={row.original.status} />,
    },
    ...appAuditColumns<ClaimRecord>(),
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-center">
          <RowActions record={row.original} access={access} onAction={onAction} />
        </div>
      ),
    },
  ], [access, onAction])

  const clearFilters = () => {
    onFilterChange(EMPTY_FILTERS)
    onPageChange(1)
  }

  return (
    // No title: the active section has no header bar (R15).
    <AppDataSection
      data={data}
      columns={columns}
      loading={loading}
      pageSummary={pageSummary}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      pageSizeOptions={[5, 10, 25, 50]}
      onPageChange={onPageChange}
      onPageSizeChange={(nextPageSize) => {
        onLimitChange(nextPageSize)
        onPageChange(1)
      }}
      getRowId={(record) => record.id}
      emptyState={
        <LcEmptyState
          icon={<MessageSquareWarning className="size-5" />}
          title="No claims found"
          description={
            filtersActive
              ? "Try clearing or relaxing the current filters."
              : access.canCreate
                ? "Record a buyer's claim, chargeback or discount with the New button."
                : "No claims are available."
          }
          actionLabel="Reset"
          onAction={filtersActive ? clearFilters : undefined}
        />
      }
      leadingColumnIds={["claimNo"]}
      columnClassNames={{
        ...APP_AUDIT_COLUMN_CLASS_NAMES,
        claimNo: "h-8 py-1",
        buyer: "h-8 py-1",
        description: "h-8 py-1",
        amount: "h-8 py-1",
        settled: "h-8 py-1",
        factory: "h-8 py-1",
        status: "h-8 py-1",
        actions: PINNED_ACTIONS_CLASS,
      }}
      filters={<ClaimFilters idPrefix="filterClaim-" filters={filters} loaders={loaders} onFilterChange={onFilterChange} onReset={clearFilters} />}
      renderMobileItem={(record) => (
        <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{record.claimNo || "-"}</p>
              <p className="mt-1 truncate text-xs font-medium text-slate-600 dark:text-slate-300">{record.buyerName || "-"}</p>
            </div>
            <RowActions record={record} access={access} onAction={onAction} />
          </div>
          <div className="mt-3">
            <ClaimStatusBadge status={record.status} className="px-3 py-1" />
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <p>
              {claimTypeLabel(record.claimType)} · {formatDay(record.claimDate)}
            </p>
            <p className="truncate">{record.description || "-"}</p>
            <p>
              Claimed {moneyIn(record.currencyCode, record.claimedAmount)}
              {record.status === "AGREED" ? ` · Agreed ${moneyIn(record.currencyCode, record.agreedAmount)}` : ""}
            </p>
            {record.status === "AGREED" ? <p>{buyerSideText(record)}</p> : null}
            {record.supplierName ? (
              <p>
                Factory: {record.supplierName}
                {record.factoryShareAmount > 0 ? ` · ${moneyIn(record.currencyCode, record.recoveredAmount)} of ${moneyIn(record.currencyCode, record.factoryShareAmount)} recovered` : ""}
              </p>
            ) : null}
            <AppAuditLines record={record} />
          </div>
        </article>
      )}
    />
  )
}
