"use client"

import { useCallback, useState } from "react"
import { BookOpen } from "lucide-react"
import type { ColumnDef } from "@tanstack/react-table"

import { AppDataSection } from "@/components/app-data-section"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"

import { fetchOrderBook } from "../dashboard.api"
import {
  EMPTY_DASHBOARD_FILTERS,
  formatDay,
  formatMoney,
  formatQty,
  GROUP_BY_LABELS,
  type DashboardFilterValues,
  type GroupBy,
  type OrderBookRow,
} from "../dashboard.types"
import { useDashboardLoad } from "../use-dashboard-load"
import { DashboardFilters } from "./dashboard-filters"
import { CELL_CLASS, FigureTile, pageSummaryOf, ReportFrame, rightHeader, TwoLines, useReportExport, useReportQuery, type ReportProps } from "./report-common"

const KEYS: Array<keyof DashboardFilterValues> = ["companyId", "buyerId", "merchandiserTeamId", "seasonId", "fromDeliveryDate", "toDeliveryDate", "groupBy", "openOnly"]

function columns(groupBy: GroupBy): ColumnDef<OrderBookRow>[] {
  return [
    {
      id: "group",
      header: GROUP_BY_LABELS[groupBy],
      cell: ({ row }) => <TwoLines top={row.original.label || "-"} bottom={row.original.currencyCode || "-"} strong />,
    },
    {
      id: "counts",
      header: "Jobs / POs / Styles",
      cell: ({ row }) => <TwoLines top={`${row.original.jobCount} / ${row.original.poCount} / ${row.original.styleCount}`} />,
    },
    {
      id: "delivery",
      header: "Delivery",
      cell: ({ row }) => <TwoLines top={formatDay(row.original.firstDeliveryDate)} bottom={row.original.lastDeliveryDate ? `to ${formatDay(row.original.lastDeliveryDate)}` : undefined} />,
    },
    {
      id: "order",
      header: rightHeader("Order"),
      cell: ({ row }) => <TwoLines align="right" top={`${formatQty(row.original.orderQty)} pcs`} bottom={formatMoney(row.original.orderValue)} />,
    },
    {
      id: "shipped",
      header: rightHeader("Shipped"),
      cell: ({ row }) => <TwoLines align="right" top={`${formatQty(row.original.shippedQty)} pcs`} bottom={formatMoney(row.original.shippedValue)} />,
    },
    {
      id: "balance",
      header: rightHeader("Balance"),
      cell: ({ row }) => <TwoLines align="right" strong top={`${formatQty(row.original.balanceQty)} pcs`} bottom={formatMoney(row.original.balanceValue)} />,
    },
  ]
}

/** M-22 Order book: the job lines' pieces and value by buyer / season / company / delivery month / style, per currency. */
export function OrderBookReport({ ctx, header, filters, onFiltersChange, onAuthFailure, refreshVersion, onRefresh, loaders, picked, onPick }: ReportProps) {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const query = useReportQuery(filters, KEYS)
  const groupBy: GroupBy = filters.groupBy in GROUP_BY_LABELS ? (filters.groupBy as GroupBy) : "BUYER"
  const requestKey = JSON.stringify([ctx.organizationId, query, page, limit, refreshVersion])
  const load = useCallback(() => fetchOrderBook(ctx, { page, limit, filters: query }), [ctx, limit, page, query])
  const { data, loading, error } = useDashboardLoad(true, requestKey, load, "Unable to load the order book.", onAuthFailure)
  const exporter = useReportExport(ctx, "order-book", query, onAuthFailure)
  const rows = data?.items ?? []
  const meta = data?.meta
  const totals = data?.metaData ?? []

  function changeFilters(next: DashboardFilterValues) {
    onFiltersChange(next)
    setPage(1)
  }

  return (
    <ReportFrame
      header={header()}
      title={`Order Book by ${GROUP_BY_LABELS[groupBy]}`}
      summary={loading ? "Loading..." : `${meta?.total ?? 0} row${meta?.total === 1 ? "" : "s"} · Print prints this page; Export Excel has every row`}
      disabled={loading || rows.length === 0}
      exporting={exporter.exporting}
      onExportExcel={() => void exporter.run(`order-book-by-${groupBy.toLowerCase()}`)}
      error={error}
      onRetry={onRefresh}
      filters={
        <DashboardFilters
          idPrefix="orderBook"
          fields={["groupBy", "companyId", "buyerId", "merchandiserTeamId", "seasonId", "deliveryDates", "openOnly"]}
          filters={filters}
          loaders={loaders}
          picked={picked}
          onPick={onPick}
          onFilterChange={changeFilters}
          onReset={() => changeFilters(EMPTY_DASHBOARD_FILTERS)}
        />
      }
    >
      {totals.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {totals.map((total) => (
            <FigureTile
              key={total.currencyId}
              label={`${total.currencyCode || "-"} · ${total.rowCount} rows`}
              value={`${formatQty(total.balanceQty)} pcs open`}
              detail={`Order ${formatQty(total.orderQty)} pcs (${formatMoney(total.orderValue)}) · Shipped ${formatQty(total.shippedQty)} · Open ${formatMoney(total.balanceValue)}`}
            />
          ))}
        </div>
      ) : null}
      <AppDataSection
        data={rows}
        columns={columns(groupBy)}
        loading={loading}
        pageSummary={pageSummaryOf(meta, "rows")}
        page={page}
        totalPages={meta?.totalPages ?? 1}
        pageSize={limit}
        pageSizeOptions={[10, 25, 50, 100]}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        getRowId={(row) => `${row.key}|${row.currencyId}`}
        columnResizeStorageKey={`merchandising-dashboard-order-book-${groupBy}`}
        columnClassNames={{ group: CELL_CLASS, counts: CELL_CLASS, delivery: CELL_CLASS, order: CELL_CLASS, shipped: CELL_CLASS, balance: CELL_CLASS }}
        emptyState={<LcEmptyState icon={<BookOpen className="size-5" />} title="No orders found" description="No job lines match these filters." />}
        renderMobileItem={(row) => (
          <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
            <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">{row.label || "-"}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {row.currencyCode || "-"} · {row.jobCount} jobs · {row.poCount} POs · {row.styleCount} styles
            </p>
            <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <p>Order {formatQty(row.orderQty)} pcs · {formatMoney(row.orderValue)}</p>
              <p>Shipped {formatQty(row.shippedQty)} pcs · Balance {formatQty(row.balanceQty)} pcs ({formatMoney(row.balanceValue)})</p>
              <p>Delivery {formatDay(row.firstDeliveryDate)} – {formatDay(row.lastDeliveryDate)}</p>
            </div>
          </article>
        )}
      />
    </ReportFrame>
  )
}
