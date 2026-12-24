"use client"

import { useMemo } from "react"

import type { ModuleHeroHeadline } from "@/components/module-hero"

import {
  EMPTY_DASHBOARD_FILTERS,
  formatQty,
  type DashboardFilterValues,
} from "../dashboard.types"
import { useDashboardSections } from "../use-dashboard-sections"
import { DashboardFilters } from "./dashboard-filters"
import { DashboardOverview, type DashboardTab } from "./dashboard-overview"
import { ReportFrame, type ReportProps } from "./report-common"

/**
 * The dashboard's first tab: tiles, charts and lists (filters company, buyer, team, season and the delivery period).
 * Every card loads from its own call (GET /summary/{section}), so each shows as soon as it is ready.
 * The module's home page, so no Export / Print bar (the user's request, 2026-12-24); the report tabs have it.
 */
export function OverviewReport({
  ctx,
  header,
  filters,
  onFiltersChange,
  onAuthFailure,
  refreshVersion,
  loaders,
  picked,
  onPick,
  onOpenTab,
}: ReportProps & {
  onOpenTab: (tab: DashboardTab, patch?: Partial<DashboardFilterValues>) => void
}) {
  const query = useMemo(
    () => ({
      companyId: filters.companyId,
      buyerId: filters.buyerId,
      merchandiserTeamId: filters.merchandiserTeamId,
      seasonId: filters.seasonId,
      fromDeliveryDate: filters.fromDeliveryDate,
      toDeliveryDate: filters.toDeliveryDate,
    }),
    [
      filters.buyerId,
      filters.companyId,
      filters.fromDeliveryDate,
      filters.merchandiserTeamId,
      filters.seasonId,
      filters.toDeliveryDate,
    ]
  )
  const requestKey = JSON.stringify([ctx.organizationId, query, refreshVersion])
  const { sections, retry } = useDashboardSections(
    ctx,
    query,
    requestKey,
    onAuthFailure
  )

  const orders = sections.orders.data
  const tna = sections.tna.data
  const headlines: ModuleHeroHeadline[] = [
    {
      key: "open-jobs",
      label: "Open jobs",
      value: sections.orders.error ? "-" : (orders?.openJobCount ?? null),
      detail: orders ? `${formatQty(orders.openPoCount)} open POs · ${formatQty(orders.openOrderQty)} pcs to ship` : undefined,
      onOpen: () => onOpenTab("order-book", { openOnly: "true" }),
    },
    {
      key: "shipped-month",
      label: "Shipped this month",
      value: sections.orders.error ? "-" : orders ? `${formatQty(orders.shippedThisMonthQty)} pcs` : null,
      detail: orders ? `${formatQty(orders.shippedQty)} pcs shipped in all` : undefined,
      onOpen: () => onOpenTab("shipment-pending"),
    },
    {
      key: "overdue",
      label: "Overdue PO + styles",
      value: sections.orders.error ? "-" : (orders?.overduePoStyles ?? null),
      detail: orders ? (orders.overduePoStyles ? `${formatQty(orders.overdueQty)} pcs past delivery` : "Nothing overdue") : undefined,
      tone: orders?.overduePoStyles ? "red" : undefined,
      onOpen: () => onOpenTab("shipment-pending", { dueBucket: "OVERDUE" }),
    },
    {
      key: "tna-today",
      label: "TNA tasks today",
      value: sections.tna.error ? "-" : (tna?.tnaCounts.today ?? null),
      detail: tna ? `${tna.tnaCounts.overdue} missed · ${tna.tnaCounts.upcoming} in ${tna.tnaCounts.upcomingDays} days` : undefined,
      tone: tna?.tnaCounts.overdue ? "amber" : undefined,
      onOpen: () => onOpenTab("tna-tasks", { taskState: "TODAY" }),
    },
  ]

  return (
    <ReportFrame
      header={header(headlines)}
      title="Merchandising Dashboard"
      onRetry={() => undefined}
      filters={
        <DashboardFilters
          idPrefix="dashboardOverview"
          fields={[
            "period",
            "deliveryDates",
            "companyId",
            "buyerId",
            "merchandiserTeamId",
            "seasonId",
          ]}
          filters={filters}
          loaders={loaders}
          picked={picked}
          onPick={onPick}
          onFilterChange={onFiltersChange}
          onReset={() => onFiltersChange(EMPTY_DASHBOARD_FILTERS)}
        />
      }
    >
      <DashboardOverview
        sections={sections}
        onRetry={retry}
        onOpenTab={onOpenTab}
      />
    </ReportFrame>
  )
}
