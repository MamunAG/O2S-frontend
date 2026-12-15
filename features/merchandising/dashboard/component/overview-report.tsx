"use client"

import { useCallback, useMemo } from "react"

import { Skeleton } from "@/components/ui/skeleton"

import { fetchDashboardSummary } from "../dashboard.api"
import { EMPTY_DASHBOARD_FILTERS, formatDay, type DashboardFilterValues } from "../dashboard.types"
import { useDashboardLoad } from "../use-dashboard-load"
import { DashboardFilters } from "./dashboard-filters"
import { DashboardOverview, type DashboardTab } from "./dashboard-overview"
import { ReportFrame, useReportExport, type ReportProps } from "./report-common"

/** The dashboard's first tab: tiles and charts over the open orders (filters factory, buyer, season). */
export function OverviewReport({
  ctx,
  header,
  filters,
  onFiltersChange,
  onAuthFailure,
  refreshVersion,
  onRefresh,
  loaders,
  picked,
  onPick,
  onOpenTab,
}: ReportProps & { onOpenTab: (tab: DashboardTab, patch?: Partial<DashboardFilterValues>) => void }) {
  const query = useMemo(
    () => ({
      factoryId: filters.factoryId,
      buyerId: filters.buyerId,
      merchandiserTeamId: filters.merchandiserTeamId,
      seasonId: filters.seasonId,
    }),
    [filters.buyerId, filters.factoryId, filters.merchandiserTeamId, filters.seasonId],
  )
  const requestKey = JSON.stringify([ctx.organizationId, query, refreshVersion])
  const load = useCallback(() => fetchDashboardSummary(ctx, query), [ctx, query])
  const { data, loading, error } = useDashboardLoad(true, requestKey, load, "Unable to load the dashboard.", onAuthFailure)
  const exporter = useReportExport(ctx, "summary", query, onAuthFailure)

  return (
    <ReportFrame
      header={header}
      title="Merchandising Dashboard"
      summary={loading ? "Loading..." : data ? `As of ${formatDay(data.today)}` : ""}
      disabled={loading || !data}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run("merchandising-dashboard")}
      error={error}
      onRetry={onRefresh}
      filters={
        <DashboardFilters
          idPrefix="dashboardOverview"
          fields={["factoryId", "buyerId", "merchandiserTeamId", "seasonId"]}
          filters={filters}
          loaders={loaders}
          picked={picked}
          onPick={onPick}
          onFilterChange={onFiltersChange}
          onReset={() => onFiltersChange(EMPTY_DASHBOARD_FILTERS)}
        />
      }
    >
      {data ? (
        <DashboardOverview summary={data} onOpenTab={onOpenTab} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-xl" />
          ))}
          <Skeleton className="h-64 rounded-xl sm:col-span-2 xl:col-span-4" />
        </div>
      )}
    </ReportFrame>
  )
}
