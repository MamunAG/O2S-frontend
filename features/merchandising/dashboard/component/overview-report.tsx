"use client"

import { useMemo } from "react"

import {
  EMPTY_DASHBOARD_FILTERS,
  formatDay,
  type DashboardFilterValues,
} from "../dashboard.types"
import { useDashboardSections } from "../use-dashboard-sections"
import { DashboardFilters } from "./dashboard-filters"
import { DashboardOverview, type DashboardTab } from "./dashboard-overview"
import { ReportFrame, useReportExport, type ReportProps } from "./report-common"

function periodOf(from?: string | null, to?: string | null) {
  if (!from && !to) return "every delivery date"
  if (from && to) return `delivery ${formatDay(from)} – ${formatDay(to)}`
  return from
    ? `delivery from ${formatDay(from)}`
    : `delivery until ${formatDay(to)}`
}

/**
 * The dashboard's first tab: tiles, charts and lists (filters factory, buyer, team, season and the delivery period).
 * Every card loads from its own call (GET /summary/{section}), so each shows as soon as it is ready.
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
      factoryId: filters.factoryId,
      buyerId: filters.buyerId,
      merchandiserTeamId: filters.merchandiserTeamId,
      seasonId: filters.seasonId,
      fromDeliveryDate: filters.fromDeliveryDate,
      toDeliveryDate: filters.toDeliveryDate,
    }),
    [
      filters.buyerId,
      filters.factoryId,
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
  const exporter = useReportExport(ctx, "summary", query, onAuthFailure)

  const loadingCount = Object.values(sections).filter(
    (section) => section.loading
  ).length
  const first = Object.values(sections).find((section) => section.data)?.data

  return (
    <ReportFrame
      header={header}
      title="Merchandising Dashboard"
      summary={
        first
          ? `As of ${formatDay(first.today)} · ${periodOf(query.fromDeliveryDate, query.toDeliveryDate)}${loadingCount ? ` · loading ${loadingCount} more…` : ""}`
          : "Loading..."
      }
      disabled={!first}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run("merchandising-dashboard")}
      onRetry={() => undefined}
      filters={
        <DashboardFilters
          idPrefix="dashboardOverview"
          fields={[
            "period",
            "deliveryDates",
            "factoryId",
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
