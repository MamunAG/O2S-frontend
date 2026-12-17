"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import type { DashboardSummary } from "@/features/merchandising/dashboard/dashboard.types"
import { cn } from "@/lib/utils"

import { MODULE_LOOK, PAGE } from "../home.links"
import { compactNumber, formatCount, monthLabel } from "../home.types"
import type { SectionLoad } from "../use-section-loads"
import {
  BAR_GAP_CLASS,
  ChartOrTable,
  EmptyNote,
  HomeCard,
  MiniTable,
  OpenLink,
  SectionBody,
  StatTile,
  twoSeries,
  type MiniColumn,
} from "./home-ui"

const QTY_CONFIG = twoSeries(["shipped", "Shipped"], ["balance", "Balance"])
const MONTH_COLUMNS: MiniColumn[] = [
  { id: "month", width: 90, label: "Month" },
  { id: "order", width: 90, label: "Order", align: "right" },
  { id: "shipped", width: 90, label: "Shipped", align: "right" },
  { id: "balance", width: 90, label: "Balance", align: "right" },
]

const values = (summary: DashboardSummary) =>
  summary.openOrderValues
    .slice(0, 2)
    .map((v) => `${v.currencyCode ?? ""} ${compactNumber(v.amount)}`.trim())
    .join(" · ")

/**
 * The order book in brief, from the Merchandising Dashboard's own cards (shown only with its menu): what is open, what
 * shipped this month, and order against shipped per delivery month.
 */
export function HomeOrdersCard({
  orders,
  months,
  onRetry,
  canOpen,
}: {
  orders: SectionLoad<DashboardSummary>
  months: SectionLoad<DashboardSummary>
  onRetry: (section: "orders" | "months") => void
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="Orders & shipping"
      note="খোলা জব, PO আর পিস, এই মাসে কত শিপ হয়েছে, আর প্রতিটি ডেলিভারি মাসে অর্ডারের কতটা শিপ হয়েছে ও কতটা বাকি।"
      icon={MODULE_LOOK.merchandising.icon}
      iconClassName={MODULE_LOOK.merchandising.chip}
      action={<OpenLink href={PAGE.merchDashboard} label="Merchandising dashboard" canOpen={canOpen} />}
    >
      <SectionBody state={orders} onRetry={() => onRetry("orders")} skeleton="h-20">
        {(s) => (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <StatTile label="Open jobs" value={formatCount(s.openJobCount)} detail={`${formatCount(s.openPoCount)} open POs`} href={PAGE.jobs} canOpen={canOpen} />
            <StatTile label="Open order qty" value={compactNumber(s.openOrderQty)} detail={values(s) || "pieces to ship"} href={PAGE.orderStatus} canOpen={canOpen} />
            <StatTile label="Shipped this month" value={compactNumber(s.shippedThisMonthQty)} detail="pieces" href={PAGE.shipments} canOpen={canOpen} />
            <StatTile
              label="Late PO + styles"
              value={formatCount(s.overduePoStyles)}
              detail={s.overduePoStyles > 0 ? `${compactNumber(s.overdueQty)} pcs past delivery` : "all on time"}
              alert={s.overduePoStyles > 0}
              href={PAGE.orderStatus}
              canOpen={canOpen}
            />
          </div>
        )}
      </SectionBody>
      <SectionBody state={months} onRetry={() => onRetry("months")} skeleton="h-56">
        {(s) => {
          const rows = s.byMonth.map((m) => ({ ...m, label: monthLabel(m.month), shipped: m.shippedQty, balance: m.balanceQty }))
          return rows.length === 0 ? (
            <EmptyNote text="No orders deliver in these months." />
          ) : (
            <ChartOrTable
              label="Order by delivery month"
              chart={
                <ChartContainer config={QTY_CONFIG} className={cn("aspect-auto h-56 w-full", BAR_GAP_CLASS)}>
                  <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeWidth={1} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
                    <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(value: number) => compactNumber(value)} />
                    <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar dataKey="shipped" stackId="qty" fill="var(--color-shipped)" maxBarSize={28} strokeWidth={2} />
                    <Bar dataKey="balance" stackId="qty" fill="var(--color-balance)" maxBarSize={28} strokeWidth={2} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              }
              table={
                <MiniTable
                  gridId="home-order-months"
                  columns={MONTH_COLUMNS}
                  rows={rows}
                  rowKey={(row) => row.month}
                  className="max-h-56"
                  cell={(row, column) =>
                    column === "month"
                      ? row.label
                      : column === "order"
                        ? formatCount(row.orderQty)
                        : column === "shipped"
                          ? formatCount(row.shippedQty)
                          : formatCount(row.balanceQty)
                  }
                />
              }
            />
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}
