"use client"

import type { ReactNode } from "react"
import { AlertTriangle, CheckCircle2 } from "lucide-react"
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import { Card, CardContent } from "@/components/ui/card"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

import { compactQty, DUE_BUCKET_LABELS, formatMoney, formatQty, monthLabel, type DashboardFilterValues, type DashboardSummary, type DueBucket } from "../dashboard.types"

export type DashboardTab = "overview" | "order-book" | "shipment-pending" | "tna-delay" | "sample-status" | "factory-capacity"

const CARD_CLASS = "gap-0 border-slate-200/70 bg-white/85 py-0 shadow-sm dark:border-white/10 dark:bg-slate-950/75"

// Two series (categorical slots 1 and 2 of the dataviz palette, validated light and dark). Orange sits below 3:1 on the
// light surface, so the chart keeps its legend and the order book by delivery month is its table view.
const MONTH_CONFIG = {
  shipped: { label: "Shipped", theme: { light: "#257de0", dark: "#338ced" } },
  balance: { label: "Balance", theme: { light: "#f47230", dark: "#e76624" } },
} satisfies ChartConfig

// One hue for a ranked or ordered set of bars (magnitude, not identity).
const BALANCE_CONFIG = { balance: { label: "Balance qty", theme: { light: "#257de0", dark: "#338ced" } } } satisfies ChartConfig

// The 2px surface gap between touching marks (stacked segments): a stroke in the card's own colour.
const GAP_CLASS = "[&_.recharts-bar-rectangle_path]:stroke-white dark:[&_.recharts-bar-rectangle_path]:stroke-slate-950"
const LABEL_CLASS = "text-slate-600 dark:text-slate-300"

function StatTile({
  label,
  value,
  detail,
  alert,
  onOpen,
}: {
  label: string
  value: string
  detail?: ReactNode
  /** A status note (icon + words), shown when something needs attention. */
  alert?: string | null
  onOpen?: () => void
}) {
  const body = (
    <CardContent className="space-y-1 p-3">
      <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl font-semibold text-slate-950 dark:text-slate-50">{value}</p>
      {detail ? <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{detail}</div> : null}
      {alert ? (
        <p className="flex items-center gap-1 text-[11px] font-medium text-red-700 dark:text-red-300">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{alert}</span>
        </p>
      ) : (
        <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">Nothing overdue</span>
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

function ChartCard({ title, note, action, children }: { title: string; note: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className={cn(CARD_CLASS, "min-w-0")}>
      <CardContent className="space-y-2 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{note}</p>
          </div>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

function TableLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="shrink-0 text-[11px] font-medium text-blue-700 hover:underline print:hidden dark:text-blue-300">
      {label}
    </button>
  )
}

function EmptyChart({ text }: { text: string }) {
  return <p className="flex h-40 items-center justify-center text-xs text-slate-500 dark:text-slate-400">{text}</p>
}

const qtyTick = (value: number) => compactQty(value)

export function DashboardOverview({ summary, onOpenTab }: { summary: DashboardSummary; onOpenTab: (tab: DashboardTab, patch?: Partial<DashboardFilterValues>) => void }) {
  const months = summary.byMonth.map((m) => ({ month: monthLabel(m.month), shipped: m.shippedQty, balance: m.balanceQty }))
  const buyers = summary.topBuyers.map((b) => ({ name: b.buyerName || "-", balance: b.balanceQty }))
  const buckets = (Object.keys(DUE_BUCKET_LABELS) as DueBucket[]).map((bucket) => {
    const found = summary.dueBuckets.find((b) => b.bucket === bucket)
    return { name: DUE_BUCKET_LABELS[bucket], balance: found?.balanceQty ?? 0, rows: found?.rowCount ?? 0 }
  })
  const commissionDue = summary.commission.filter((c) => c.balanceAmount > 0)

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Open order qty (pcs)"
          value={compactQty(summary.openOrderQty)}
          detail={
            <>
              {summary.openJobCount} jobs · {summary.openPoCount} POs
              {summary.openOrderValues.length ? ` · ${summary.openOrderValues.map((v) => `${v.currencyCode ?? ""} ${formatMoney(v.amount)}`).join(", ")}` : ""}
            </>
          }
          alert={summary.overduePoStyles > 0 ? `${summary.overduePoStyles} PO + styles overdue (${formatQty(summary.overdueQty)} pcs)` : null}
          onOpen={() => onOpenTab("order-book")}
        />
        <StatTile
          label="Shipments due in 7 days"
          value={compactQty(summary.shipmentsDueIn7Days)}
          detail={`Shipped this month: ${formatQty(summary.shippedThisMonthQty)} pcs`}
          alert={summary.overdueShipments > 0 ? `${summary.overdueShipments} shipments past ex-factory` : null}
          onOpen={() => onOpenTab("shipment-pending")}
        />
        <StatTile
          label="Overdue TNA tasks"
          value={compactQty(summary.overdueTaskCount)}
          detail={`${summary.jobsWithOverdueTasks} jobs affected`}
          alert={summary.overdueTaskCount > 0 ? `${summary.overdueTaskCount} tasks past their planned date` : null}
          onOpen={() => onOpenTab("tna-delay")}
        />
        <StatTile
          label="Awaiting the buyer"
          value={compactQty(summary.samplesAwaitingBuyer + summary.approvalsAwaitingBuyer)}
          detail={`${summary.samplesAwaitingBuyer} samples · ${summary.approvalsAwaitingBuyer} approvals`}
          alert={
            summary.overdueSamples + summary.overdueApprovals > 0
              ? `${summary.overdueSamples} samples, ${summary.overdueApprovals} approvals overdue`
              : null
          }
          onOpen={() => onOpenTab("sample-status")}
        />
      </div>

      <ChartCard
        title="Orders by delivery month"
        note="Pieces per delivery month: shipped and still to ship."
        action={<TableLink label="Order book by month" onClick={() => onOpenTab("order-book", { groupBy: "MONTH" })} />}
      >
        {months.length === 0 ? (
          <EmptyChart text="No orders deliver in these months." />
        ) : (
          <ChartContainer config={MONTH_CONFIG} className={cn("aspect-auto h-64 w-full", GAP_CLASS)}>
            <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeWidth={1} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
              <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={qtyTick} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="shipped" stackId="qty" fill="var(--color-shipped)" maxBarSize={24} strokeWidth={2} />
              <Bar dataKey="balance" stackId="qty" fill="var(--color-balance)" maxBarSize={24} strokeWidth={2} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        )}
      </ChartCard>

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard
          title="Top buyers by open balance"
          note="Pieces still to ship, largest first."
          action={<TableLink label="Order book by buyer" onClick={() => onOpenTab("order-book", { groupBy: "BUYER" })} />}
        >
          {buyers.length === 0 ? (
            <EmptyChart text="No open orders." />
          ) : (
            <ChartContainer config={BALANCE_CONFIG} className={cn("aspect-auto w-full", LABEL_CLASS)} style={{ height: Math.max(160, buyers.length * 32 + 24) }}>
              <BarChart data={buyers} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }}>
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
          note="Pieces of PO + styles not shipped in full, by their earliest open delivery date."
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
        <ChartCard title="Commission" note="Earned on issued commercial invoices, received and still due, per currency.">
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
