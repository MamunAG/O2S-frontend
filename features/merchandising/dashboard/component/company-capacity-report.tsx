"use client"

import { useCallback, useMemo } from "react"
import { AlertTriangle, Factory as CompanyIcon } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"

import { fetchCompanyCapacity } from "../dashboard.api"
import {
  EMPTY_DASHBOARD_FILTERS,
  formatQty,
  monthLabel,
  type DashboardFilterValues,
  type CompanyCapacityMonth,
  type CompanyCapacityRow,
} from "../dashboard.types"
import { useDashboardLoad } from "../use-dashboard-load"
import { DashboardFilters } from "./dashboard-filters"
import { CELL_CLASS, FigureTile, ReportFrame, rightHeader, TwoLines, useReportExport, useReportQuery, type ReportProps } from "./report-common"

const KEYS: Array<keyof DashboardFilterValues> = ["companyId", "buyerId", "merchandiserTeamId", "supplierId", "fromDeliveryDate", "toDeliveryDate", "placedOnly"]

const APPROVAL_LABELS: Record<string, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  CONDITIONAL: "Conditional",
  SUSPENDED: "Suspended",
}

/**
 * A month's load as a meter: the fill on a lighter track of the same blue, the booked pieces and the load % beside it.
 * Over capacity the fill turns to the critical colour, with the warning icon and the word "over" (never colour alone).
 */
function LoadMeter({ month }: { month?: CompanyCapacityMonth }) {
  const booked = month?.bookedQty ?? 0
  const load = month?.loadPercent
  const over = load != null && load > 100
  return (
    <div className="min-w-0 space-y-1">
      <p className="flex items-center justify-end gap-1 text-xs tabular-nums text-slate-700 dark:text-slate-200">
        {over ? <AlertTriangle className="size-3 shrink-0 text-red-700 dark:text-red-300" aria-hidden /> : null}
        <span className="truncate">{booked ? formatQty(booked) : "–"}</span>
      </p>
      {load != null ? (
        <>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#cce3fd] dark:bg-[#1757ac]/40" aria-hidden>
            <div className={over ? "h-full rounded-full bg-[#dc3c3d]" : "h-full rounded-full bg-[#257de0] dark:bg-[#338ced]"} style={{ width: `${Math.min(100, load)}%` }} />
          </div>
          <p className={over ? "text-right text-[11px] font-semibold text-red-700 dark:text-red-300" : "text-right text-[11px] text-slate-500 dark:text-slate-400"}>
            {load}%{over ? " · over" : ""}
          </p>
        </>
      ) : null}
    </div>
  )
}

function columns(months: string[]): ColumnDef<CompanyCapacityRow>[] {
  return [
    {
      id: "company",
      header: "Company",
      cell: ({ row }) => (
        <TwoLines
          strong
          top={row.original.supplierName || "-"}
          bottom={
            row.original.hasVendorProfile
              ? `${APPROVAL_LABELS[row.original.approvalStatus ?? ""] ?? row.original.approvalStatus ?? "-"} · ${row.original.monthlyCapacity ? `${formatQty(row.original.monthlyCapacity)} pcs / month` : "no capacity"}`
              : "No vendor profile"
          }
        />
      ),
    },
    {
      id: "total",
      header: rightHeader("Booked"),
      cell: ({ row }) => (
        <TwoLines
          align="right"
          strong
          top={formatQty(row.original.totalBookedQty)}
          bottom={
            row.original.peakLoadPercent != null
              ? `peak ${row.original.peakLoadPercent}%${row.original.overbookedMonths ? ` · ${row.original.overbookedMonths} over` : ""}`
              : undefined
          }
        />
      ),
    },
    ...months.map<ColumnDef<CompanyCapacityRow>>((month) => ({
      id: `month-${month}`,
      header: rightHeader(monthLabel(month)),
      cell: ({ row }) => <LoadMeter month={row.original.months.find((m) => m.month === month)} />,
    })),
  ]
}

/** M-22 Company capacity: pieces placed with each company per delivery month against its vendor profile's monthly capacity. */
export function CompanyCapacityReport({ ctx, header, filters, onFiltersChange, onAuthFailure, refreshVersion, onRefresh, loaders, picked, onPick }: ReportProps) {
  const query = useReportQuery(filters, KEYS)
  const requestKey = JSON.stringify([ctx.organizationId, query, refreshVersion])
  const load = useCallback(() => fetchCompanyCapacity(ctx, query), [ctx, query])
  const { data, loading, error } = useDashboardLoad(true, requestKey, load, "Unable to load the company capacity.", onAuthFailure)
  const exporter = useReportExport(ctx, "company-capacity", query, onAuthFailure)
  const rows = data?.rows ?? []
  const months = useMemo(() => data?.months ?? [], [data])
  const tableColumns = useMemo(() => columns(months), [months])
  const overbooked = rows.filter((row) => row.overbookedMonths > 0).length
  const range = months.length ? `${monthLabel(months[0])} – ${monthLabel(months[months.length - 1])}` : ""

  return (
    <ReportFrame
      header={header()}
      title={`Company Capacity ${range}`.trim()}
      landscape
      summary={loading ? "Loading..." : `${rows.length} factor${rows.length === 1 ? "y" : "ies"} · ${range}`}
      disabled={loading || rows.length === 0}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run("company-capacity")}
      error={error}
      onRetry={onRefresh}
      filters={
        <DashboardFilters
          idPrefix="companyCapacity"
          fields={["capacityMonths", "supplierId", "companyId", "buyerId", "merchandiserTeamId", "placedOnly"]}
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
        <div className="grid gap-3 sm:grid-cols-3">
          <FigureTile label="Booked" value={`${formatQty(data.totalBookedQty)} pcs`} detail={range} />
          <FigureTile label="Capacity" value={`${formatQty(data.totalCapacity)} pcs`} detail="Monthly capacity × months, companies with a profile" />
          <FigureTile label="Over capacity" value={`${overbooked} factor${overbooked === 1 ? "y" : "ies"}`} detail="Booked past capacity in a month" tone={overbooked ? "alert" : undefined} />
        </div>
      ) : null}
      <AppDataSection
        data={rows}
        columns={tableColumns}
        loading={loading}
        getRowId={(row) => row.supplierId}
        pinnedLeftColumnIds={["company"]}
        columnClassNames={Object.fromEntries(tableColumns.map((column) => [column.id as string, CELL_CLASS]))}
        emptyState={
          <LcEmptyState
            icon={<CompanyIcon className="size-5" />}
            title="No company found"
            description="No order placement delivers in these months, and no vendor profile has a monthly capacity."
          />
        }
        renderMobileItem={(row) => (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.supplierName || "-"}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {row.monthlyCapacity ? `${formatQty(row.monthlyCapacity)} pcs / month` : "No capacity"} · booked {formatQty(row.totalBookedQty)}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {months.map((month) => (
                <div key={month} className="min-w-0">
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{monthLabel(month)}</p>
                  <LoadMeter month={row.months.find((m) => m.month === month)} />
                </div>
              ))}
            </div>
          </article>
        )}
      />
    </ReportFrame>
  )
}
