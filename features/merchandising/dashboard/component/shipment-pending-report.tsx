"use client"

import { useCallback, useState } from "react"
import { AlertTriangle, Ship } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { Badge } from "@/components/ui/badge"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import { cn } from "@/lib/utils"

import { fetchShipmentPending } from "../dashboard.api"
import {
  DUE_BUCKET_LABELS,
  EMPTY_DASHBOARD_FILTERS,
  formatDay,
  formatMoney,
  formatQty,
  type DashboardFilterValues,
  type DueBucket,
  type ShipmentPendingRow,
} from "../dashboard.types"
import { useDashboardLoad } from "../use-dashboard-load"
import { DashboardFilters } from "./dashboard-filters"
import { CELL_CLASS, FigureTile, pageSummaryOf, ReportFrame, rightHeader, TwoLines, useReportExport, useReportQuery, type ReportProps } from "./report-common"

const KEYS: Array<keyof DashboardFilterValues> = [
  "companyId",
  "buyerId",
  "merchandiserTeamId",
  "seasonId",
  "jobNo",
  "fromDeliveryDate",
  "toDeliveryDate",
  "dueBucket",
  "unplannedOnly",
]

/** The due badge: words always, colour only beside them (an overdue one adds the warning icon). */
function DueBadge({ bucket, daysLeft }: { bucket: DueBucket; daysLeft?: number | null }) {
  const overdue = bucket === "OVERDUE"
  const text =
    daysLeft == null ? DUE_BUCKET_LABELS[bucket] : overdue ? `${-daysLeft}d overdue` : daysLeft === 0 ? "Due today" : `${daysLeft}d left`
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 rounded-full px-2 py-0 text-[11px]",
        overdue && "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
        bucket === "DUE_7_DAYS" && "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
      )}
    >
      {overdue ? <AlertTriangle className="size-3" aria-hidden /> : null}
      {text}
    </Badge>
  )
}

const COLUMNS: ColumnDef<ShipmentPendingRow>[] = [
  {
    id: "job",
    header: "Job / PO / Style",
    cell: ({ row }) => (
      <TwoLines strong top={row.original.jobNo || "-"} bottom={[row.original.poNo, row.original.styleNo].filter(Boolean).join(" · ") || "-"} />
    ),
  },
  {
    id: "buyer",
    header: "Buyer / Company",
    cell: ({ row }) => <TwoLines top={row.original.buyerName || "-"} bottom={[row.original.companyName, row.original.seasonNames].filter(Boolean).join(" · ") || "-"} />,
  },
  {
    id: "delivery",
    header: "Delivery",
    cell: ({ row }) => (
      <div className="min-w-0 space-y-0.5">
        <p className="truncate text-xs text-slate-700 dark:text-slate-200">{formatDay(row.original.shipDate)}</p>
        <DueBadge bucket={row.original.dueBucket} daysLeft={row.original.daysLeft} />
      </div>
    ),
  },
  {
    id: "order",
    header: rightHeader("Order / Shipped"),
    cell: ({ row }) => <TwoLines align="right" top={`${formatQty(row.original.orderQty)} pcs`} bottom={`${formatQty(row.original.shippedQty)} shipped`} />,
  },
  {
    id: "balance",
    header: rightHeader("Balance"),
    cell: ({ row }) => (
      <TwoLines align="right" strong top={`${formatQty(row.original.balanceQty)} pcs`} bottom={`${row.original.currencyCode ?? ""} ${formatMoney(row.original.balanceValue)}`.trim()} />
    ),
  },
  {
    id: "plan",
    header: "Shipment plan",
    cell: ({ row }) => (
      <TwoLines
        top={
          row.original.unplannedQty > 0
            ? `${formatQty(row.original.unplannedQty)} pcs not planned`
            : `All planned (${formatQty(row.original.plannedQty)} pcs)`
        }
        bottom={
          row.original.shipmentNos
            ? `${row.original.shipmentNos}${row.original.nextExFactoryDate ? ` · ex-factory ${formatDay(row.original.nextExFactoryDate)}` : ""}`
            : "No shipment yet"
        }
      />
    ),
  },
]

/** M-22 Shipment pending: each PO + style not shipped in full, its balance, when it is due and what is planned for it. */
export function ShipmentPendingReport({ ctx, header, filters, onFiltersChange, onAuthFailure, refreshVersion, onRefresh, loaders, picked, onPick }: ReportProps) {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const query = useReportQuery(filters, KEYS)
  const requestKey = JSON.stringify([ctx.organizationId, query, page, limit, refreshVersion])
  const load = useCallback(() => fetchShipmentPending(ctx, { page, limit, filters: query }), [ctx, limit, page, query])
  const { data, loading, error } = useDashboardLoad(true, requestKey, load, "Unable to load the pending shipments.", onAuthFailure)
  const exporter = useReportExport(ctx, "shipment-pending", query, onAuthFailure)
  const rows = data?.items ?? []
  const meta = data?.meta
  const summary = data?.metaData

  function changeFilters(next: DashboardFilterValues) {
    onFiltersChange(next)
    setPage(1)
  }

  return (
    <ReportFrame
      header={header()}
      title="Shipment Pending"
      summary={loading ? "Loading..." : `${meta?.total ?? 0} PO + style${meta?.total === 1 ? "" : "s"} · Print prints this page; Export Excel has every row`}
      disabled={loading || rows.length === 0}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run("shipment-pending")}
      error={error}
      onRetry={onRefresh}
      filters={
        <DashboardFilters
          idPrefix="shipmentPending"
          fields={["companyId", "buyerId", "merchandiserTeamId", "seasonId", "jobNo", "deliveryDates", "dueBucket", "unplannedOnly"]}
          filters={filters}
          loaders={loaders}
          picked={picked}
          onPick={onPick}
          onFilterChange={changeFilters}
          onReset={() => changeFilters(EMPTY_DASHBOARD_FILTERS)}
        />
      }
    >
      {summary ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <FigureTile
            label="Balance to ship"
            value={`${formatQty(summary.balanceQty)} pcs`}
            detail={summary.balanceValues.map((v) => `${v.currencyCode ?? ""} ${formatMoney(v.amount)}`).join(" · ") || `${summary.rowCount} PO + styles`}
          />
          <FigureTile label="Not on a shipment yet" value={`${formatQty(summary.unplannedQty)} pcs`} detail="Balance no live shipment carries" />
          {summary.buckets
            .filter((b) => b.bucket === "OVERDUE" || b.bucket === "DUE_7_DAYS")
            .map((b) => (
              <FigureTile
                key={b.bucket}
                label={DUE_BUCKET_LABELS[b.bucket]}
                value={`${b.rowCount} PO + styles`}
                detail={`${formatQty(b.balanceQty)} pcs`}
                tone={b.bucket === "OVERDUE" && b.rowCount > 0 ? "alert" : undefined}
              />
            ))}
        </div>
      ) : null}
      <AppDataSection
        data={rows}
        columns={COLUMNS}
        loading={loading}
        pageSummary={pageSummaryOf(meta, "pending orders")}
        page={page}
        totalPages={meta?.totalPages ?? 1}
        pageSize={limit}
        pageSizeOptions={[10, 25, 50, 100]}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        getRowId={(row) => `${row.jobId}|${row.poId}|${row.styleId}`}
        columnClassNames={{ job: CELL_CLASS, buyer: CELL_CLASS, delivery: CELL_CLASS, order: CELL_CLASS, balance: CELL_CLASS, plan: CELL_CLASS }}
        emptyState={<LcEmptyState icon={<Ship className="size-5" />} title="Nothing pending" description="Every order these filters keep is shipped in full." />}
        renderMobileItem={(row) => (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.jobNo || "-"}</p>
              <DueBadge bucket={row.dueBucket} daysLeft={row.daysLeft} />
            </div>
            <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">{[row.poNo, row.styleNo, row.buyerName].filter(Boolean).join(" · ")}</p>
            <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <p>Delivery {formatDay(row.shipDate)} · Balance {formatQty(row.balanceQty)} of {formatQty(row.orderQty)} pcs</p>
              <p>{row.unplannedQty > 0 ? `${formatQty(row.unplannedQty)} pcs not planned` : "All planned"}{row.shipmentNos ? ` · ${row.shipmentNos}` : ""}</p>
            </div>
          </article>
        )}
      />
    </ReportFrame>
  )
}
