"use client"

import type { ReactNode } from "react"
import { AlertTriangle, CheckCircle2 } from "lucide-react"
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent } from "@/components/ui/card"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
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
import { BuyerProfitCard, CARD_CLASS, ChartCard, EmptyChart, LatestRecords, MonthTable, TableLink, TnaPanels } from "./overview-insights"

export type DashboardTab = "overview" | "order-book" | "shipment-pending" | "tna-delay" | "tna-tasks" | "sample-status" | "factory-capacity"

// Two series (categorical slots 1 and 2 of the dataviz palette, validated light and dark). Orange sits below 3:1 on the
// light surface, so the charts keep their legend and each has a table view (the month table, the order book).
const QTY_CONFIG = {
  shipped: { label: "Shipped", theme: { light: "#257de0", dark: "#338ced" } },
  balance: { label: "Balance", theme: { light: "#f47230", dark: "#e76624" } },
} satisfies ChartConfig

// One hue for a ranked or ordered set of bars (magnitude, not identity).
const BALANCE_CONFIG = { balance: { label: "Balance qty", theme: { light: "#257de0", dark: "#338ced" } } } satisfies ChartConfig

// The 2px surface gap between touching marks (stacked segments): a stroke in the card's own colour.
const GAP_CLASS = "[&_.recharts-bar-rectangle_path]:stroke-white dark:[&_.recharts-bar-rectangle_path]:stroke-slate-950"
const LABEL_CLASS = "text-slate-600 dark:text-slate-300"

const amounts = (values: DashboardAmount[]) => values.map((v) => `${v.currencyCode ?? ""} ${formatMoney(v.amount)}`.trim()).join(" · ")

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
      <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl font-semibold tabular-nums text-slate-950 dark:text-slate-50">{value}</p>
      {detail ? <div className="truncate text-[11px] tabular-nums text-slate-600 dark:text-slate-300">{detail}</div> : null}
      {progress != null ? (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="presentation">
          <div className="h-full rounded-full bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      ) : null}
      {foot ? (
        <div className={cn("flex items-center gap-1 truncate text-[11px] text-slate-500 dark:text-slate-400", alert && "font-medium text-red-700 dark:text-red-300")}>
          {alert ? <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> : null}
          <span className="truncate">{foot}</span>
        </div>
      ) : null}
    </CardContent>
  )
  return (
    <Card className={cn(CARD_CLASS, "min-w-0")}>
      {onOpen ? (
        <button type="button" onClick={onOpen} className="h-full w-full rounded-xl text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
          {body}
        </button>
      ) : (
        body
      )}
    </Card>
  )
}

/** Something to act on: a count, a line under it, and a status note (icon + words) either way. */
function StatTile({ label, value, detail, alert, okText, onOpen }: { label: string; value: string; detail?: ReactNode; alert?: string | null; okText: string; onOpen?: () => void }) {
  const body = (
    <CardContent className="space-y-1 p-3">
      <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl font-semibold tabular-nums text-slate-950 dark:text-slate-50">{value}</p>
      {detail ? <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{detail}</div> : null}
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
        <button type="button" onClick={onOpen} className="h-full w-full rounded-xl text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
          {body}
        </button>
      ) : (
        body
      )}
    </Card>
  )
}

const qtyTick = (value: number) => compactQty(value)

export function DashboardOverview({ summary, onOpenTab }: { summary: DashboardSummary; onOpenTab: (tab: DashboardTab, patch?: Partial<DashboardFilterValues>) => void }) {
  const months = summary.byMonth.map((m) => ({ month: monthLabel(m.month), shipped: m.shippedQty, balance: m.balanceQty }))
  const buyersByOrder = summary.buyersByOrder.map((b) => ({
    name: b.buyerName || "-",
    shipped: b.shippedQty,
    balance: Math.max(0, b.orderQty - b.shippedQty),
    order: b.orderQty,
    values: amounts(b.orderValues),
  }))
  const openBuyers = summary.topBuyers.map((b) => ({ name: b.buyerName || "-", balance: b.balanceQty }))
  const buckets = (Object.keys(DUE_BUCKET_LABELS) as DueBucket[]).map((bucket) => {
    const found = summary.dueBuckets.find((b) => b.bucket === bucket)
    return { name: DUE_BUCKET_LABELS[bucket], balance: found?.balanceQty ?? 0, rows: found?.rowCount ?? 0 }
  })
  const shippedPercent = summary.orderQty > 0 ? Math.round((summary.shippedQty / summary.orderQty) * 100) : null
  const mainProfit = summary.profitTotals[0]
  const otherProfits = summary.profitTotals.slice(1)
  const tna = summary.tnaCounts
  const commissionDue = summary.commission.filter((c) => c.balanceAmount > 0)
  const ranged = Boolean(summary.fromDeliveryDate || summary.toDeliveryDate)

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label={ranged ? "Order qty (pcs, delivery period)" : "Order qty (pcs)"}
          value={compactQty(summary.orderQty)}
          detail={amounts(summary.orderValues) || "No order value"}
          foot={`${summary.openJobCount} open jobs · ${summary.openPoCount} open POs`}
          onOpen={() => onOpenTab("order-book", { fromDeliveryDate: summary.fromDeliveryDate?.slice(0, 10) ?? "", toDeliveryDate: summary.toDeliveryDate?.slice(0, 10) ?? "" })}
        />
        <KpiTile
          label="Shipped qty (pcs)"
          value={compactQty(summary.shippedQty)}
          detail={amounts(summary.shippedValues) || "Nothing shipped yet"}
          progress={shippedPercent}
          foot={`${shippedPercent ?? 0}% of the order · ${formatQty(summary.shippedThisMonthQty)} pcs this month`}
        />
        <KpiTile
          label="Balance to ship (pcs)"
          value={compactQty(summary.openOrderQty)}
          detail={amounts(summary.openOrderValues) || "Nothing left to ship"}
          alert={summary.overduePoStyles > 0}
          foot={summary.overduePoStyles > 0 ? `${summary.overduePoStyles} PO + styles overdue (${formatQty(summary.overdueQty)} pcs)` : "Nothing overdue"}
          onOpen={() => onOpenTab("shipment-pending", { fromDeliveryDate: summary.fromDeliveryDate?.slice(0, 10) ?? "", toDeliveryDate: summary.toDeliveryDate?.slice(0, 10) ?? "" })}
        />
        <KpiTile
          label={mainProfit ? `Profit (${mainProfit.currencyCode ?? ""})` : "Profit"}
          value={mainProfit ? formatMoney(mainProfit.profit) : "-"}
          detail={
            mainProfit
              ? `${mainProfit.marginPercent}% margin on ${formatQty(mainProfit.placedQty)} placed pcs${otherProfits.length ? ` · ${otherProfits.map((p) => `${p.currencyCode ?? ""} ${formatMoney(p.profit)}`).join(" · ")}` : ""}`
              : "No placement with a factory FOB"
          }
          alert={Boolean(mainProfit && mainProfit.profit < 0)}
          foot={mainProfit && mainProfit.unpricedQty > 0 ? `${formatQty(mainProfit.unpricedQty)} placed pcs without a factory FOB` : "Buyer FOB − factory FOB"}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="TNA tasks missed"
          value={compactQty(tna.overdue)}
          detail={`Today ${tna.today} · next ${tna.upcomingDays} days ${tna.upcoming} · ${tna.open} open`}
          alert={tna.overdue > 0 ? `${tna.overdue} tasks past their planned date` : null}
          okText="Nothing missed"
          onOpen={() => onOpenTab("tna-tasks", { taskState: tna.overdue > 0 ? "OVERDUE" : "" })}
        />
        <StatTile
          label="Shipments due in 7 days"
          value={compactQty(summary.shipmentsDueIn7Days)}
          detail={`Shipped this month: ${formatQty(summary.shippedThisMonthQty)} pcs`}
          alert={summary.overdueShipments > 0 ? `${summary.overdueShipments} shipments past ex-factory` : null}
          okText="Nothing overdue"
          onOpen={() => onOpenTab("shipment-pending")}
        />
        <StatTile
          label="Jobs with a late TNA task"
          value={compactQty(summary.jobsWithOverdueTasks)}
          detail={`${summary.overdueTaskCount} overdue tasks on the TNA heat-map`}
          alert={summary.jobsWithOverdueTasks > 0 ? `${summary.jobsWithOverdueTasks} jobs behind plan` : null}
          okText="Every job on plan"
          onOpen={() => onOpenTab("tna-delay", { delayedOnly: "true" })}
        />
        <StatTile
          label="Awaiting the buyer"
          value={compactQty(summary.samplesAwaitingBuyer + summary.approvalsAwaitingBuyer)}
          detail={`${summary.samplesAwaitingBuyer} samples · ${summary.approvalsAwaitingBuyer} approvals`}
          alert={summary.overdueSamples + summary.overdueApprovals > 0 ? `${summary.overdueSamples} samples, ${summary.overdueApprovals} approvals overdue` : null}
          okText="Nothing overdue"
          onOpen={() => onOpenTab("sample-status")}
        />
      </div>

      <ChartCard
        title="Order vs shipped by delivery month"
        note="প্রতি ডেলিভারি মাসে অর্ডারের পিস: কতটা শিপ হয়েছে আর কতটা বাকি; বারের পুরো উচ্চতা = অর্ডার।"
        action={<TableLink label="Order book by month" onClick={() => onOpenTab("order-book", { groupBy: "MONTH", fromDeliveryDate: summary.fromDeliveryDate?.slice(0, 10) ?? "", toDeliveryDate: summary.toDeliveryDate?.slice(0, 10) ?? "" })} />}
      >
        {months.length === 0 ? (
          <EmptyChart text="No orders deliver in these months." />
        ) : (
          <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <ChartContainer config={QTY_CONFIG} className={cn("aspect-auto h-72 w-full", GAP_CLASS)}>
              <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeWidth={1} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
                <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={qtyTick} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="shipped" stackId="qty" fill="var(--color-shipped)" maxBarSize={28} strokeWidth={2} />
                <Bar dataKey="balance" stackId="qty" fill="var(--color-balance)" maxBarSize={28} strokeWidth={2} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
            <MonthTable months={summary.byMonth} today={summary.today} />
          </div>
        )}
      </ChartCard>

      <div className="grid gap-3 xl:grid-cols-2">
        <ChartCard
          title="Buyers by order"
          note="যে বায়ারদের অর্ডার সবচেয়ে বেশি (পিস): শিপ হওয়া আর বাকি অংশ; পাশে প্রতিটি কারেন্সিতে অর্ডারের মূল্য।"
          action={<TableLink label="Order book by buyer" onClick={() => onOpenTab("order-book", { groupBy: "BUYER", fromDeliveryDate: summary.fromDeliveryDate?.slice(0, 10) ?? "", toDeliveryDate: summary.toDeliveryDate?.slice(0, 10) ?? "" })} />}
        >
          {buyersByOrder.length === 0 ? (
            <EmptyChart text="No orders in these filters." />
          ) : (
            <>
              <ChartContainer config={QTY_CONFIG} className={cn("aspect-auto w-full", GAP_CLASS, LABEL_CLASS)} style={{ height: Math.max(160, buyersByOrder.length * 32 + 48) }}>
                <BarChart data={buyersByOrder} layout="vertical" margin={{ top: 0, right: 56, left: 0, bottom: 0 }}>
                  <CartesianGrid horizontal={false} strokeWidth={1} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={112} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="shipped" stackId="qty" fill="var(--color-shipped)" maxBarSize={20} strokeWidth={2} />
                  <Bar dataKey="balance" stackId="qty" fill="var(--color-balance)" maxBarSize={20} strokeWidth={2} radius={[0, 4, 4, 0]}>
                    <LabelList dataKey="order" position="right" formatter={(value: unknown) => compactQty(Number(value))} fill="currentColor" className="text-[11px]" />
                  </Bar>
                </BarChart>
              </ChartContainer>
              <ul className="grid gap-x-3 gap-y-0.5 text-[11px] sm:grid-cols-2">
                {buyersByOrder.map((b) => (
                  <li key={b.name} className="flex min-w-0 justify-between gap-2">
                    <span className="truncate text-slate-600 dark:text-slate-300">{b.name}</span>
                    <span className="truncate tabular-nums text-slate-900 dark:text-slate-100">{b.values || "-"}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </ChartCard>

        <BuyerProfitCard rows={summary.buyerProfit} totals={summary.profitTotals} />
      </div>

      <TnaPanels summary={summary} onOpenTasks={(taskState) => onOpenTab("tna-tasks", { taskState })} />

      <LatestRecords summary={summary} />

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard
          title="Top buyers by open balance"
          note="এখনো শিপ হয়নি এমন পিস, সবচেয়ে বেশি আগে।"
          action={<TableLink label="Order book by buyer" onClick={() => onOpenTab("order-book", { groupBy: "BUYER", openOnly: "true" })} />}
        >
          {openBuyers.length === 0 ? (
            <EmptyChart text="No open orders." />
          ) : (
            <ChartContainer config={BALANCE_CONFIG} className={cn("aspect-auto w-full", LABEL_CLASS)} style={{ height: Math.max(160, openBuyers.length * 32 + 24) }}>
              <BarChart data={openBuyers} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }}>
                <CartesianGrid horizontal={false} strokeWidth={1} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={112} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="balance" fill="var(--color-balance)" maxBarSize={20} radius={[0, 4, 4, 0]}>
                  <LabelList dataKey="balance" position="right" formatter={(value: unknown) => compactQty(Number(value))} fill="currentColor" className="text-[11px]" />
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Open balance by due date"
          note="পুরো শিপ হয়নি এমন PO + স্টাইলের বাকি পিস, তাদের প্রথম খোলা ডেলিভারির তারিখ অনুযায়ী।"
          action={<TableLink label="Shipment pending" onClick={() => onOpenTab("shipment-pending")} />}
        >
          {buckets.every((b) => b.balance === 0) ? (
            <EmptyChart text="Nothing is waiting to ship." />
          ) : (
            <ChartContainer config={BALANCE_CONFIG} className={cn("aspect-auto h-48 w-full", LABEL_CLASS)}>
              <BarChart data={buckets} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }}>
                <CartesianGrid horizontal={false} strokeWidth={1} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={112} />
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      formatter={(value, _name, item) => (
                        <span className="text-xs">
                          {formatQty(Number(value))} pcs · {(item.payload as { rows: number }).rows} PO + styles
                        </span>
                      )}
                    />
                  }
                />
                <Bar dataKey="balance" fill="var(--color-balance)" maxBarSize={20} radius={[0, 4, 4, 0]}>
                  <LabelList dataKey="balance" position="right" formatter={(value: unknown) => compactQty(Number(value))} fill="currentColor" className="text-[11px]" />
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </ChartCard>
      </div>

      {summary.commission.length ? (
        <ChartCard title="Commission" note="ইস্যু করা কমার্শিয়াল ইনভয়েসে অর্জিত, পাওয়া আর বাকি কমিশন, প্রতিটি কারেন্সি আলাদা।">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {summary.commission.map((c) => (
              <dl key={c.currencyId} className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-slate-200/70 p-2 text-xs dark:border-white/10">
                <dt className="font-semibold text-slate-900 dark:text-slate-50">{c.currencyCode || "-"}</dt>
                <dd className="text-right text-slate-500 dark:text-slate-400">{c.rowCount} rows</dd>
                <dt className="text-slate-500 dark:text-slate-400">Earned</dt>
                <dd className="text-right tabular-nums text-slate-900 dark:text-slate-50">{formatMoney(c.earnedAmount)}</dd>
                <dt className="text-slate-500 dark:text-slate-400">Received</dt>
                <dd className="text-right tabular-nums text-slate-700 dark:text-slate-200">{formatMoney(c.receivedAmount)}</dd>
                <dt className="text-slate-500 dark:text-slate-400">Balance</dt>
                <dd className="text-right font-semibold tabular-nums text-slate-900 dark:text-slate-50">{formatMoney(c.balanceAmount)}</dd>
              </dl>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 print:hidden">
            {commissionDue.length ? "Every row is on the Commission Statement (Commercial → Commission Statement)." : "No commission is due."}
          </p>
        </ChartCard>
      ) : null}
    </div>
  )
}
