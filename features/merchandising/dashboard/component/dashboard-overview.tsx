"use client"

import type { ReactNode } from "react"
import { AlertTriangle, CheckCircle2 } from "lucide-react"
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { cn } from "@/lib/utils"

import {
  compactQty,
  DUE_BUCKET_LABELS,
  formatMoney,
  formatQty,
  monthLabel,
  type DashboardAmount,
  type DashboardFilterValues,
  type DashboardSummary,
  type DueBucket,
} from "../dashboard.types"
import type { SummarySection } from "../dashboard.api"
import type { DashboardSections, SectionState } from "../use-dashboard-sections"
import {
  BuyerProfitCard,
  CARD_CLASS,
  ChartCard,
  EmptyChart,
  LatestRecords,
  MonthTable,
  SectionBody,
  SectionError,
  TableLink,
  TnaPanels,
} from "./overview-insights"

export type DashboardTab =
  | "overview"
  | "order-book"
  | "shipment-pending"
  | "tna-delay"
  | "tna-tasks"
  | "sample-status"
  | "company-capacity"

// Two series (categorical slots 1 and 2 of the dataviz palette, validated light and dark). Orange sits below 3:1 on the
// light surface, so the charts keep their legend and each has a table view (the month table, the order book).
const QTY_CONFIG = {
  shipped: { label: "Shipped", theme: { light: "#257de0", dark: "#338ced" } },
  balance: { label: "Balance", theme: { light: "#f47230", dark: "#e76624" } },
} satisfies ChartConfig

// One hue for a ranked or ordered set of bars (magnitude, not identity).
const BALANCE_CONFIG = {
  balance: {
    label: "Balance qty",
    theme: { light: "#257de0", dark: "#338ced" },
  },
} satisfies ChartConfig

// The 2px surface gap between touching marks (stacked segments): a stroke in the card's own colour.
const GAP_CLASS =
  "[&_.recharts-bar-rectangle_path]:stroke-white dark:[&_.recharts-bar-rectangle_path]:stroke-slate-950"
const LABEL_CLASS = "text-slate-600 dark:text-slate-300"

const amounts = (values: DashboardAmount[]) =>
  values
    .map((v) => `${v.currencyCode ?? ""} ${formatMoney(v.amount)}`.trim())
    .join(" · ")

/** A headline figure of the delivery period: the number, its values per currency, a line under it, an optional bar. */
function KpiTile({
  label,
  value,
  detail,
  foot,
  alert,
  progress,
  onOpen,
}: {
  label: string
  value: string
  detail?: ReactNode
  foot?: ReactNode
  alert?: boolean
  /** 0-100: the share of the order this figure is, drawn under it. */
  progress?: number | null
  onOpen?: () => void
}) {
  const body = (
    <CardContent className="space-y-1 p-3">
      <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
        {value}
      </p>
      {detail ? (
        <div className="truncate text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
          {detail}
        </div>
      ) : null}
      {progress != null ? (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
          role="presentation"
        >
          <div
            className="h-full rounded-full bg-[#257de0] dark:bg-[#338ced]"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      ) : null}
      {foot ? (
        <div
          className={cn(
            "flex items-center gap-1 truncate text-[11px] text-slate-500 dark:text-slate-400",
            alert && "font-medium text-red-700 dark:text-red-300"
          )}
        >
          {alert ? (
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          ) : null}
          <span className="truncate">{foot}</span>
        </div>
      ) : null}
    </CardContent>
  )
  return (
    <Card className={cn(CARD_CLASS, "min-w-0")}>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="h-full w-full rounded-xl text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
        >
          {body}
        </button>
      ) : (
        body
      )}
    </Card>
  )
}

/** Something to act on: a count, a line under it, and a status note (icon + words) either way. */
function StatTile({
  label,
  value,
  detail,
  alert,
  okText,
  onOpen,
}: {
  label: string
  value: string
  detail?: ReactNode
  alert?: string | null
  okText: string
  onOpen?: () => void
}) {
  const body = (
    <CardContent className="space-y-1 p-3">
      <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
        {value}
      </p>
      {detail ? (
        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
          {detail}
        </div>
      ) : null}
      {alert ? (
        <p className="flex items-center gap-1 text-[11px] font-medium text-red-700 dark:text-red-300">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{alert}</span>
        </p>
      ) : (
        <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{okText}</span>
        </p>
      )}
    </CardContent>
  )
  return (
    <Card className={cn(CARD_CLASS, "min-w-0")}>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="h-full w-full rounded-xl text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
        >
          {body}
        </button>
      ) : (
        body
      )}
    </Card>
  )
}

const qtyTick = (value: number) => compactQty(value)

/** A tile from its own call: a skeleton until the first answer, its error with Try again, else the tile. */
function SectionTile({
  state,
  onRetry,
  children,
}: {
  state: SectionState
  onRetry: () => void
  children: (data: DashboardSummary) => ReactNode
}) {
  if (state.error) {
    return (
      <Card className={cn(CARD_CLASS, "min-w-0")}>
        <CardContent className="p-3">
          <SectionError message={state.error} onRetry={onRetry} />
        </CardContent>
      </Card>
    )
  }
  if (!state.data) return <Skeleton className="h-[7.5rem] rounded-xl" />
  return (
    <div
      className={cn(
        "min-w-0 transition-opacity [&>*]:h-full",
        state.loading && "opacity-60"
      )}
    >
      {children(state.data)}
    </div>
  )
}

const dayOf = (value?: string | null) => value?.slice(0, 10) ?? ""

/**
 * The overview: every card reads its own section (GET /summary/{section}) and shows on its own, a skeleton until its
 * answer and its own Try again on a failure.
 */
export function DashboardOverview({
  sections,
  onRetry,
  onOpenTab,
}: {
  sections: DashboardSections
  onRetry: (section: SummarySection) => void
  onOpenTab: (tab: DashboardTab, patch?: Partial<DashboardFilterValues>) => void
}) {
  const retry = (section: SummarySection) => () => onRetry(section)
  // The delivery period the answers cover (each section echoes it): carried to the report a card opens.
  const echo = Object.values(sections).find((section) => section.data)?.data
  const period = {
    fromDeliveryDate: dayOf(echo?.fromDeliveryDate),
    toDeliveryDate: dayOf(echo?.toDeliveryDate),
  }
  const ranged = Boolean(period.fromDeliveryDate || period.toDeliveryDate)

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SectionTile state={sections.orders} onRetry={retry("orders")}>
          {(s) => (
            <KpiTile
              label={
                ranged ? "Order qty (pcs, delivery period)" : "Order qty (pcs)"
              }
              value={compactQty(s.orderQty)}
              detail={amounts(s.orderValues) || "No order value"}
              foot={`${s.openJobCount} open jobs · ${s.openPoCount} open POs`}
              onOpen={() => onOpenTab("order-book", period)}
            />
          )}
        </SectionTile>
        <SectionTile state={sections.orders} onRetry={retry("orders")}>
          {(s) => {
            const shippedPercent =
              s.orderQty > 0
                ? Math.round((s.shippedQty / s.orderQty) * 100)
                : null
            return (
              <KpiTile
                label="Shipped qty (pcs)"
                value={compactQty(s.shippedQty)}
                detail={amounts(s.shippedValues) || "Nothing shipped yet"}
                progress={shippedPercent}
                foot={`${shippedPercent ?? 0}% of the order · ${formatQty(s.shippedThisMonthQty)} pcs this month`}
              />
            )
          }}
        </SectionTile>
        <SectionTile state={sections.orders} onRetry={retry("orders")}>
          {(s) => (
            <KpiTile
              label="Balance to ship (pcs)"
              value={compactQty(s.openOrderQty)}
              detail={amounts(s.openOrderValues) || "Nothing left to ship"}
              alert={s.overduePoStyles > 0}
              foot={
                s.overduePoStyles > 0
                  ? `${s.overduePoStyles} PO + styles overdue (${formatQty(s.overdueQty)} pcs)`
                  : "Nothing overdue"
              }
              onOpen={() => onOpenTab("shipment-pending", period)}
            />
          )}
        </SectionTile>
        <SectionTile state={sections.profit} onRetry={retry("profit")}>
          {(s) => {
            const main = s.profitTotals[0]
            const others = s.profitTotals.slice(1)
            return (
              <KpiTile
                label={main ? `Profit (${main.currencyCode ?? ""})` : "Profit"}
                value={main ? formatMoney(main.profit) : "-"}
                detail={
                  main
                    ? `${main.marginPercent}% margin on ${formatQty(main.placedQty)} placed pcs${others.length ? ` · ${others.map((p) => `${p.currencyCode ?? ""} ${formatMoney(p.profit)}`).join(" · ")}` : ""}`
                    : "No placement with a company FOB"
                }
                alert={Boolean(main && main.profit < 0)}
                foot={
                  main && main.unpricedQty > 0
                    ? `${formatQty(main.unpricedQty)} placed pcs without a company FOB`
                    : "Buyer FOB − company FOB"
                }
              />
            )
          }}
        </SectionTile>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SectionTile state={sections.tna} onRetry={retry("tna")}>
          {(s) => (
            <StatTile
              label="TNA tasks missed"
              value={compactQty(s.tnaCounts.overdue)}
              detail={`Today ${s.tnaCounts.today} · next ${s.tnaCounts.upcomingDays} days ${s.tnaCounts.upcoming} · ${s.tnaCounts.open} open`}
              alert={
                s.tnaCounts.overdue > 0
                  ? `${s.tnaCounts.overdue} tasks past their planned date`
                  : null
              }
              okText="Nothing missed"
              onOpen={() =>
                onOpenTab("tna-tasks", {
                  taskState: s.tnaCounts.overdue > 0 ? "OVERDUE" : "",
                })
              }
            />
          )}
        </SectionTile>
        <SectionTile state={sections.shipments} onRetry={retry("shipments")}>
          {(s) => (
            <StatTile
              label="Shipments due in 7 days"
              value={compactQty(s.shipmentsDueIn7Days)}
              detail={`Shipped this month: ${formatQty(s.shippedThisMonthQty)} pcs`}
              alert={
                s.overdueShipments > 0
                  ? `${s.overdueShipments} shipments past ex-factory`
                  : null
              }
              okText="Nothing overdue"
              onOpen={() => onOpenTab("shipment-pending")}
            />
          )}
        </SectionTile>
        <SectionTile state={sections.tna} onRetry={retry("tna")}>
          {(s) => (
            <StatTile
              label="Jobs with a late TNA task"
              value={compactQty(s.jobsWithOverdueTasks)}
              detail={`${s.overdueTaskCount} overdue tasks on the TNA heat-map`}
              alert={
                s.jobsWithOverdueTasks > 0
                  ? `${s.jobsWithOverdueTasks} jobs behind plan`
                  : null
              }
              okText="Every job on plan"
              onOpen={() => onOpenTab("tna-delay", { delayedOnly: "true" })}
            />
          )}
        </SectionTile>
        <SectionTile state={sections.samples} onRetry={retry("samples")}>
          {(s) => (
            <StatTile
              label="Awaiting the buyer"
              value={compactQty(
                s.samplesAwaitingBuyer + s.approvalsAwaitingBuyer
              )}
              detail={`${s.samplesAwaitingBuyer} samples · ${s.approvalsAwaitingBuyer} approvals`}
              alert={
                s.overdueSamples + s.overdueApprovals > 0
                  ? `${s.overdueSamples} samples, ${s.overdueApprovals} approvals overdue`
                  : null
              }
              okText="Nothing overdue"
              onOpen={() => onOpenTab("sample-status")}
            />
          )}
        </SectionTile>
      </div>

      <ChartCard
        title="Order vs shipped by delivery month"
        note="প্রতি ডেলিভারি মাসে অর্ডারের পিস: কতটা শিপ হয়েছে আর কতটা বাকি; বারের পুরো উচ্চতা = অর্ডার।"
        action={
          <TableLink
            label="Order book by month"
            onClick={() =>
              onOpenTab("order-book", { groupBy: "MONTH", ...period })
            }
          />
        }
      >
        <SectionBody
          state={sections.months}
          onRetry={retry("months")}
          skeleton="h-72"
        >
          {(s) => {
            const months = s.byMonth.map((m) => ({
              month: monthLabel(m.month),
              shipped: m.shippedQty,
              balance: m.balanceQty,
            }))
            return months.length === 0 ? (
              <EmptyChart text="No orders deliver in these months." />
            ) : (
              <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <ChartContainer
                  config={QTY_CONFIG}
                  className={cn("aspect-auto h-72 w-full", GAP_CLASS)}
                >
                  <BarChart
                    data={months}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} strokeWidth={1} />
                    <XAxis
                      dataKey="month"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      minTickGap={8}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={48}
                      tickFormatter={qtyTick}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={<ChartTooltipContent />}
                    />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar
                      dataKey="shipped"
                      stackId="qty"
                      fill="var(--color-shipped)"
                      maxBarSize={28}
                      strokeWidth={2}
                    />
                    <Bar
                      dataKey="balance"
                      stackId="qty"
                      fill="var(--color-balance)"
                      maxBarSize={28}
                      strokeWidth={2}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
                <MonthTable months={s.byMonth} today={s.today} />
              </div>
            )
          }}
        </SectionBody>
      </ChartCard>

      <div className="grid gap-3 xl:grid-cols-2">
        <ChartCard
          title="Buyers by order"
          note="যে বায়ারদের অর্ডার সবচেয়ে বেশি (পিস): শিপ হওয়া আর বাকি অংশ; পাশে প্রতিটি কারেন্সিতে অর্ডারের মূল্য।"
          action={
            <TableLink
              label="Order book by buyer"
              onClick={() =>
                onOpenTab("order-book", { groupBy: "BUYER", ...period })
              }
            />
          }
        >
          <SectionBody
            state={sections.buyers}
            onRetry={retry("buyers")}
            skeleton="h-72"
          >
            {(s) => {
              const buyers = s.buyersByOrder.map((b) => ({
                name: b.buyerName || "-",
                shipped: b.shippedQty,
                balance: Math.max(0, b.orderQty - b.shippedQty),
                order: b.orderQty,
                values: amounts(b.orderValues),
              }))
              return buyers.length === 0 ? (
                <EmptyChart text="No orders in these filters." />
              ) : (
                <>
                  <ChartContainer
                    config={QTY_CONFIG}
                    className={cn("aspect-auto w-full", GAP_CLASS, LABEL_CLASS)}
                    style={{ height: Math.max(160, buyers.length * 32 + 48) }}
                  >
                    <BarChart
                      data={buyers}
                      layout="vertical"
                      margin={{ top: 0, right: 56, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid horizontal={false} strokeWidth={1} />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        width={112}
                      />
                      <ChartTooltip
                        cursor={false}
                        content={<ChartTooltipContent />}
                      />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Bar
                        dataKey="shipped"
                        stackId="qty"
                        fill="var(--color-shipped)"
                        maxBarSize={20}
                        strokeWidth={2}
                      />
                      <Bar
                        dataKey="balance"
                        stackId="qty"
                        fill="var(--color-balance)"
                        maxBarSize={20}
                        strokeWidth={2}
                        radius={[0, 4, 4, 0]}
                      >
                        <LabelList
                          dataKey="order"
                          position="right"
                          formatter={(value: unknown) =>
                            compactQty(Number(value))
                          }
                          fill="currentColor"
                          className="text-[11px]"
                        />
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                  <ul className="grid gap-x-3 gap-y-0.5 text-[11px] sm:grid-cols-2">
                    {buyers.map((b) => (
                      <li
                        key={b.name}
                        className="flex min-w-0 justify-between gap-2"
                      >
                        <span className="truncate text-slate-600 dark:text-slate-300">
                          {b.name}
                        </span>
                        <span className="truncate text-slate-900 tabular-nums dark:text-slate-100">
                          {b.values || "-"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )
            }}
          </SectionBody>
        </ChartCard>

        <BuyerProfitCard state={sections.profit} onRetry={retry("profit")} />
      </div>

      <TnaPanels
        state={sections.tna}
        onRetry={retry("tna")}
        onOpenTasks={(taskState) => onOpenTab("tna-tasks", { taskState })}
      />

      <LatestRecords state={sections.latest} onRetry={retry("latest")} />

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard
          title="Top buyers by open balance"
          note="এখনো শিপ হয়নি এমন পিস, সবচেয়ে বেশি আগে।"
          action={
            <TableLink
              label="Order book by buyer"
              onClick={() =>
                onOpenTab("order-book", { groupBy: "BUYER", openOnly: "true" })
              }
            />
          }
        >
          <SectionBody
            state={sections.buyers}
            onRetry={retry("buyers")}
            skeleton="h-56"
          >
            {(s) => {
              const openBuyers = s.topBuyers.map((b) => ({
                name: b.buyerName || "-",
                balance: b.balanceQty,
              }))
              return openBuyers.length === 0 ? (
                <EmptyChart text="No open orders." />
              ) : (
                <ChartContainer
                  config={BALANCE_CONFIG}
                  className={cn("aspect-auto w-full", LABEL_CLASS)}
                  style={{ height: Math.max(160, openBuyers.length * 32 + 24) }}
                >
                  <BarChart
                    data={openBuyers}
                    layout="vertical"
                    margin={{ top: 0, right: 48, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid horizontal={false} strokeWidth={1} />
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      width={112}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={<ChartTooltipContent />}
                    />
                    <Bar
                      dataKey="balance"
                      fill="var(--color-balance)"
                      maxBarSize={20}
                      radius={[0, 4, 4, 0]}
                    >
                      <LabelList
                        dataKey="balance"
                        position="right"
                        formatter={(value: unknown) =>
                          compactQty(Number(value))
                        }
                        fill="currentColor"
                        className="text-[11px]"
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              )
            }}
          </SectionBody>
        </ChartCard>

        <ChartCard
          title="Open balance by due date"
          note="পুরো শিপ হয়নি এমন PO + স্টাইলের বাকি পিস, তাদের প্রথম খোলা ডেলিভারির তারিখ অনুযায়ী।"
          action={
            <TableLink
              label="Shipment pending"
              onClick={() => onOpenTab("shipment-pending")}
            />
          }
        >
          <SectionBody
            state={sections.due}
            onRetry={retry("due")}
            skeleton="h-48"
          >
            {(s) => {
              const buckets = (
                Object.keys(DUE_BUCKET_LABELS) as DueBucket[]
              ).map((bucket) => {
                const found = s.dueBuckets.find((b) => b.bucket === bucket)
                return {
                  name: DUE_BUCKET_LABELS[bucket],
                  balance: found?.balanceQty ?? 0,
                  rows: found?.rowCount ?? 0,
                }
              })
              return buckets.every((b) => b.balance === 0) ? (
                <EmptyChart text="Nothing is waiting to ship." />
              ) : (
                <ChartContainer
                  config={BALANCE_CONFIG}
                  className={cn("aspect-auto h-48 w-full", LABEL_CLASS)}
                >
                  <BarChart
                    data={buckets}
                    layout="vertical"
                    margin={{ top: 0, right: 48, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid horizontal={false} strokeWidth={1} />
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      width={112}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          formatter={(value, _name, item) => (
                            <span className="text-xs">
                              {formatQty(Number(value))} pcs ·{" "}
                              {(item.payload as { rows: number }).rows} PO +
                              styles
                            </span>
                          )}
                        />
                      }
                    />
                    <Bar
                      dataKey="balance"
                      fill="var(--color-balance)"
                      maxBarSize={20}
                      radius={[0, 4, 4, 0]}
                    >
                      <LabelList
                        dataKey="balance"
                        position="right"
                        formatter={(value: unknown) =>
                          compactQty(Number(value))
                        }
                        fill="currentColor"
                        className="text-[11px]"
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              )
            }}
          </SectionBody>
        </ChartCard>
      </div>

      <ChartCard
        title="Commission"
        note="ইস্যু করা কমার্শিয়াল ইনভয়েসে অর্জিত, পাওয়া আর বাকি কমিশন, প্রতিটি কারেন্সি আলাদা।"
      >
        <SectionBody
          state={sections.commission}
          onRetry={retry("commission")}
          skeleton="h-24"
        >
          {(s) =>
            s.commission.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No commission is due.
              </p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {s.commission.map((c) => (
                    <dl
                      key={c.currencyId}
                      className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-slate-200/70 p-2 text-xs dark:border-white/10"
                    >
                      <dt className="font-semibold text-slate-900 dark:text-slate-50">
                        {c.currencyCode || "-"}
                      </dt>
                      <dd className="text-right text-slate-500 dark:text-slate-400">
                        {c.rowCount} rows
                      </dd>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Earned
                      </dt>
                      <dd className="text-right text-slate-900 tabular-nums dark:text-slate-50">
                        {formatMoney(c.earnedAmount)}
                      </dd>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Received
                      </dt>
                      <dd className="text-right text-slate-700 tabular-nums dark:text-slate-200">
                        {formatMoney(c.receivedAmount)}
                      </dd>
                      <dt className="text-slate-500 dark:text-slate-400">
                        Balance
                      </dt>
                      <dd className="text-right font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                        {formatMoney(c.balanceAmount)}
                      </dd>
                    </dl>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 print:hidden">
                  {s.commission.some((c) => c.balanceAmount > 0)
                    ? "Every row is on the Commission Statement (Commercial → Commission Statement)."
                    : "No commission is due."}
                </p>
              </>
            )
          }
        </SectionBody>
      </ChartCard>
    </div>
  )
}
