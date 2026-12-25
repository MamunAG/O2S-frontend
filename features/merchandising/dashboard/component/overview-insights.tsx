"use client"

import Link from "@/components/app-link"
import { useState, type ReactNode } from "react"
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  RotateCw,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from "recharts"

import {
  AppGridTable,
  AppGridTh,
  type AppGridColumn,
} from "@/components/app-grid-column-resize"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { cn } from "@/lib/utils"

import {
  compactQty,
  formatDay,
  formatMoney,
  formatQty,
  monthLabel,
  type DashboardBuyerProfit,
  type DashboardMonth,
  type DashboardProfitTotal,
  type DashboardSummary,
  type DashboardTnaTask,
  type TnaTaskState,
} from "../dashboard.types"
import type { SectionState } from "../use-dashboard-sections"

export const CARD_CLASS =
  "gap-0 border-slate-200/70 bg-white/85 py-0 shadow-sm dark:border-white/10 dark:bg-slate-950/75"
const TH_CLASS =
  "h-7 px-2 text-left text-[11px] font-medium text-slate-500 dark:text-slate-400"
const TD_CLASS =
  "h-7 px-2 text-xs tabular-nums text-slate-700 dark:text-slate-200"

// A ranked set of bars: one hue for magnitude (slot 1 of the dataviz palette); a loss keeps the hue at half strength
// and says "loss" in its label, so the colour is never the only cue.
const PROFIT_CONFIG = {
  profit: { label: "Profit", theme: { light: "#257de0", dark: "#338ced" } },
} satisfies ChartConfig

/** A dashboard card: a title, a one-line note, an action on the right, the body. */
export function ChartCard({
  title,
  note,
  action,
  className,
  children,
}: {
  title: string
  note: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={cn(CARD_CLASS, "min-w-0", className)}>
      <CardContent className="space-y-2 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {title}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {note}
            </p>
          </div>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

export function TableLink({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="shrink-0 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-300 print:hidden"
    >
      {label}
    </button>
  )
}

function PageLink({ label, href }: { label: string; href: string }) {
  return (
    <Link
      href={href}
      className="shrink-0 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-300 print:hidden"
    >
      {label}
    </Link>
  )
}

export function EmptyChart({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  return (
    <p
      className={cn(
        "flex h-40 items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400",
        className
      )}
    >
      {text}
    </p>
  )
}

/** A card's own failure: the message and Try again (only this card loads again). */
export function SectionError({
  message,
  onRetry,
  className,
}: {
  message: string
  onRetry: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex min-h-20 flex-col items-center justify-center gap-2 text-center",
        className
      )}
    >
      <p className="flex items-center gap-1 text-xs text-red-700 dark:text-red-300">
        <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
        <span>{message}</span>
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-6 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5 print:hidden"
      >
        <RotateCw className="size-3" aria-hidden />
        Try again
      </button>
    </div>
  )
}

/**
 * A card's body from its own call: a skeleton until the first answer, its error with Try again, else the content
 * (dimmed while the next answer loads, so the last one stays readable).
 */
export function SectionBody({
  state,
  onRetry,
  skeleton = "h-48",
  children,
}: {
  state: SectionState
  onRetry: () => void
  skeleton?: string
  children: (data: DashboardSummary) => ReactNode
}) {
  if (state.error)
    return <SectionError message={state.error} onRetry={onRetry} />
  if (!state.data)
    return <Skeleton className={cn("w-full rounded-lg", skeleton)} />
  return (
    <div
      aria-busy={state.loading}
      className={cn(
        "min-w-0 space-y-2 transition-opacity",
        state.loading && "opacity-60"
      )}
    >
      {children(state.data)}
    </div>
  )
}

const MONTH_COLUMNS: AppGridColumn[] = [
  { id: "month", width: 96 },
  { id: "order", width: 84 },
  { id: "shipped", width: 84 },
  { id: "balance", width: 84 },
  { id: "percent", width: 64 },
]

/** The months of the chart as a table: order, shipped, balance and the shipped share, this month marked. */
export function MonthTable({
  months,
  today,
}: {
  months: DashboardMonth[]
  today: string
}) {
  const thisMonth = today.slice(0, 7)
  const total = months.reduce(
    (sum, m) => ({
      order: sum.order + m.orderQty,
      shipped: sum.shipped + m.shippedQty,
      balance: sum.balance + m.balanceQty,
    }),
    { order: 0, shipped: 0, balance: 0 }
  )
  const percent = (shipped: number, order: number) =>
    order > 0 ? `${Math.round((shipped / order) * 100)}%` : "-"
  return (
    <div className="max-h-72 min-w-0 overflow-auto rounded-lg border border-slate-200/70 dark:border-white/10">
      <AppGridTable
        gridId="merchandising-dashboard-months"
        columns={MONTH_COLUMNS}
        className="w-full"
      >
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900">
          <tr>
            <AppGridTh column="month" className={TH_CLASS}>
              Month
            </AppGridTh>
            <AppGridTh column="order" className={cn(TH_CLASS, "text-right")}>
              Order
            </AppGridTh>
            <AppGridTh column="shipped" className={cn(TH_CLASS, "text-right")}>
              Shipped
            </AppGridTh>
            <AppGridTh column="balance" className={cn(TH_CLASS, "text-right")}>
              Balance
            </AppGridTh>
            <AppGridTh column="percent" className={cn(TH_CLASS, "text-right")}>
              Shipped %
            </AppGridTh>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr
              key={m.month}
              className={cn(
                "border-t border-slate-100 dark:border-white/5",
                m.month === thisMonth && "bg-blue-50/70 dark:bg-blue-500/10"
              )}
            >
              <td className={TD_CLASS}>
                {monthLabel(m.month)}
                {m.month === thisMonth ? (
                  <span className="ml-1 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                    (this month)
                  </span>
                ) : null}
              </td>
              <td className={cn(TD_CLASS, "text-right")}>
                {formatQty(m.orderQty)}
              </td>
              <td className={cn(TD_CLASS, "text-right")}>
                {formatQty(m.shippedQty)}
              </td>
              <td className={cn(TD_CLASS, "text-right")}>
                {formatQty(m.balanceQty)}
              </td>
              <td className={cn(TD_CLASS, "text-right")}>
                {percent(m.shippedQty, m.orderQty)}
              </td>
            </tr>
          ))}
          <tr className="border-t border-slate-200 font-semibold dark:border-white/10">
            <td
              className={cn(
                TD_CLASS,
                "font-semibold text-slate-950 dark:text-slate-50"
              )}
            >
              Total
            </td>
            <td className={cn(TD_CLASS, "text-right font-semibold")}>
              {formatQty(total.order)}
            </td>
            <td className={cn(TD_CLASS, "text-right font-semibold")}>
              {formatQty(total.shipped)}
            </td>
            <td className={cn(TD_CLASS, "text-right font-semibold")}>
              {formatQty(total.balance)}
            </td>
            <td className={cn(TD_CLASS, "text-right font-semibold")}>
              {percent(total.shipped, total.order)}
            </td>
          </tr>
        </tbody>
      </AppGridTable>
    </div>
  )
}

const PROFIT_COLUMNS: AppGridColumn[] = [
  { id: "buyer", width: 104 },
  { id: "qty", width: 72 },
  { id: "buyerValue", width: 92 },
  { id: "companyValue", width: 92 },
  { id: "profit", width: 88 },
  { id: "margin", width: 60 },
]

/**
 * Buyer profit (buyer FOB - company FOB on the order placement lines): a currency at a time (values are never
 * converted), a bar per buyer and the same rows as a table, with the currency's totals and what has no company price.
 */
export function BuyerProfitCard({
  state,
  onRetry,
}: {
  state: SectionState
  onRetry: () => void
}) {
  const rows: DashboardBuyerProfit[] = state.data?.buyerProfit ?? []
  const totals: DashboardProfitTotal[] = state.data?.profitTotals ?? []
  const [picked, setPicked] = useState("")
  const currencyId = totals.some((t) => t.currencyId === picked)
    ? picked
    : (totals[0]?.currencyId ?? "")
  const total = totals.find((t) => t.currencyId === currencyId)
  const shown = rows.filter((r) => r.currencyId === currencyId)
  const chart = shown.map((r) => ({
    name: r.buyerName || "-",
    profit: r.profit,
    margin: r.marginPercent,
  }))

  return (
    <ChartCard
      title="Buyer profit"
      note="অর্ডার প্লেসমেন্ট অনুযায়ী (বায়ার FOB − কোম্পানি FOB) × প্লেস করা পিস; সবচেয়ে বেশি প্রফিট আগে।"
      action={
        totals.length > 1 ? (
          <div
            className="flex flex-wrap gap-1 print:hidden"
            role="group"
            aria-label="Currency"
          >
            {totals.map((t) => (
              <button
                key={t.currencyId}
                type="button"
                aria-pressed={t.currencyId === currencyId}
                onClick={() => setPicked(t.currencyId)}
                className={cn(
                  "h-6 rounded-lg border px-2 text-[11px] font-medium",
                  t.currencyId === currencyId
                    ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                )}
              >
                {t.currencyCode || "-"}
              </button>
            ))}
          </div>
        ) : null
      }
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-80">
        {() =>
          !total ? (
            <EmptyChart text="No order placement with a company FOB in these filters, so no profit can be worked out yet." />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  {
                    label: `Buyer value (${total.currencyCode ?? ""})`,
                    value: formatMoney(total.buyerValue),
                  },
                  {
                    label: "Company value",
                    value: formatMoney(total.companyValue),
                  },
                  {
                    label: "Profit",
                    value: formatMoney(total.profit),
                    strong: true,
                  },
                  {
                    label: "Margin",
                    value: `${total.marginPercent}%`,
                    strong: true,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="min-w-0 rounded-lg border border-slate-200/70 px-2 py-1.5 dark:border-white/10"
                  >
                    <dt className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {item.label}
                    </dt>
                    <dd
                      className={cn(
                        "truncate text-sm text-slate-800 tabular-nums dark:text-slate-100",
                        item.strong &&
                          "font-semibold text-slate-950 dark:text-slate-50",
                        item.strong &&
                          total.profit < 0 &&
                          "text-red-700 dark:text-red-300"
                      )}
                    >
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {total.unpricedQty > 0 ? (
                <p className="flex items-center gap-1 text-[11px] text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                  {formatQty(total.unpricedQty)} placed pcs have no company FOB
                  yet and are left out.
                </p>
              ) : null}
              {chart.length ? (
                <ChartContainer
                  config={PROFIT_CONFIG}
                  className="aspect-auto w-full text-slate-600 dark:text-slate-300"
                  style={{ height: Math.max(140, chart.length * 30 + 16) }}
                >
                  <BarChart
                    data={chart}
                    layout="vertical"
                    margin={{ top: 0, right: 72, left: 0, bottom: 0 }}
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
                              {total.currencyCode} {formatMoney(Number(value))}{" "}
                              · {(item.payload as { margin: number }).margin}%
                              margin
                            </span>
                          )}
                        />
                      }
                    />
                    <Bar
                      dataKey="profit"
                      fill="var(--color-profit)"
                      maxBarSize={18}
                      radius={[0, 4, 4, 0]}
                    >
                      {chart.map((row) => (
                        <Cell
                          key={row.name}
                          fillOpacity={row.profit < 0 ? 0.45 : 1}
                        />
                      ))}
                      <LabelList
                        dataKey="profit"
                        position="right"
                        formatter={(value: unknown) =>
                          Number(value) < 0
                            ? `loss ${compactQty(-Number(value))}`
                            : compactQty(Number(value))
                        }
                        fill="currentColor"
                        className="text-[11px]"
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              ) : null}
              <div className="min-w-0 overflow-auto rounded-lg border border-slate-200/70 dark:border-white/10">
                <AppGridTable
                  gridId="merchandising-dashboard-buyer-profit"
                  columns={PROFIT_COLUMNS}
                  className="w-full"
                >
                  <thead className="bg-slate-50 dark:bg-slate-900">
                    <tr>
                      <AppGridTh column="buyer" className={TH_CLASS}>
                        Buyer
                      </AppGridTh>
                      <AppGridTh
                        column="qty"
                        className={cn(TH_CLASS, "text-right")}
                      >
                        Placed pcs
                      </AppGridTh>
                      <AppGridTh
                        column="buyerValue"
                        className={cn(TH_CLASS, "text-right")}
                      >
                        Buyer value
                      </AppGridTh>
                      <AppGridTh
                        column="companyValue"
                        className={cn(TH_CLASS, "text-right")}
                      >
                        Company value
                      </AppGridTh>
                      <AppGridTh
                        column="profit"
                        className={cn(TH_CLASS, "text-right")}
                      >
                        Profit
                      </AppGridTh>
                      <AppGridTh
                        column="margin"
                        className={cn(TH_CLASS, "text-right")}
                      >
                        Margin
                      </AppGridTh>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr
                        key={`${r.buyerId}-${r.currencyId}`}
                        className="border-t border-slate-100 dark:border-white/5"
                      >
                        <td
                          className={cn(
                            TD_CLASS,
                            "font-medium text-slate-900 dark:text-slate-50"
                          )}
                        >
                          {r.buyerName || "-"}
                        </td>
                        <td className={cn(TD_CLASS, "text-right")}>
                          {formatQty(r.placedQty)}
                        </td>
                        <td className={cn(TD_CLASS, "text-right")}>
                          {formatMoney(r.buyerValue)}
                        </td>
                        <td className={cn(TD_CLASS, "text-right")}>
                          {formatMoney(r.companyValue)}
                        </td>
                        <td
                          className={cn(
                            TD_CLASS,
                            "text-right font-semibold",
                            r.profit < 0 && "text-red-700 dark:text-red-300"
                          )}
                        >
                          {formatMoney(r.profit)}
                        </td>
                        <td className={cn(TD_CLASS, "text-right")}>
                          {r.marginPercent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </AppGridTable>
              </div>
            </>
          )
        }
      </SectionBody>
    </ChartCard>
  )
}

const TNA_PANELS: Array<{
  state: Exclude<TnaTaskState, "LATER">
  title: string
  icon: typeof AlertTriangle
  empty: string
  tone: string
}> = [
  {
    state: "OVERDUE",
    title: "Missed",
    icon: AlertTriangle,
    empty: "No TNA task is past its planned date.",
    tone: "text-red-700 dark:text-red-300",
  },
  {
    state: "TODAY",
    title: "Today",
    icon: CalendarCheck,
    empty: "No TNA task is planned for today.",
    tone: "text-blue-700 dark:text-blue-300",
  },
  {
    state: "UPCOMING",
    title: "Upcoming",
    icon: CalendarClock,
    empty: "No TNA task is planned in the coming days.",
    tone: "text-slate-700 dark:text-slate-200",
  },
]

function TaskLine({ task }: { task: DashboardTnaTask }) {
  const when =
    task.state === "OVERDUE"
      ? `${task.daysLate}d late`
      : task.state === "TODAY"
        ? "Today"
        : task.daysLeft === 1
          ? "Tomorrow"
          : `in ${task.daysLeft}d`
  return (
    <li className="flex min-w-0 items-start justify-between gap-2 border-t border-slate-100 py-1.5 first:border-t-0 dark:border-white/5">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-50">
          {task.taskName || "-"}
        </p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
          {[task.jobNo, task.buyerName, task.styleNos]
            .filter(Boolean)
            .join(" · ") || "-"}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            "text-[11px] font-semibold",
            task.state === "OVERDUE"
              ? "text-red-700 dark:text-red-300"
              : "text-slate-700 dark:text-slate-200"
          )}
        >
          {when}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {formatDay(task.plannedDate)}
        </p>
      </div>
    </li>
  )
}

/** The TNA tasks not done: missed, today's and the coming days', each with its count and a link to the full list. */
export function TnaPanels({
  state,
  onRetry,
  onOpenTasks,
}: {
  state: SectionState
  onRetry: () => void
  onOpenTasks: (state: TnaTaskState) => void
}) {
  const summary = state.data
  const counts = summary?.tnaCounts
  const lists: Record<
    Exclude<TnaTaskState, "LATER">,
    { rows: DashboardTnaTask[]; count: number | null }
  > = {
    OVERDUE: {
      rows: summary?.tnaOverdue ?? [],
      count: counts?.overdue ?? null,
    },
    TODAY: { rows: summary?.tnaToday ?? [], count: counts?.today ?? null },
    UPCOMING: {
      rows: summary?.tnaUpcoming ?? [],
      count: counts?.upcoming ?? null,
    },
  }
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      {TNA_PANELS.map((panel) => {
        const list = lists[panel.state]
        const Icon = panel.icon
        const note =
          panel.state === "OVERDUE"
            ? "প্ল্যান করা তারিখ পার হয়ে গেছে কিন্তু শেষ হয়নি; সবচেয়ে বেশি দেরি আগে।"
            : panel.state === "TODAY"
              ? "আজকের জন্য প্ল্যান করা।"
              : `সামনের ${counts?.upcomingDays ?? 7} দিনে প্ল্যান করা।`
        return (
          <ChartCard
            key={panel.state}
            title={`TNA ${panel.title.toLowerCase()}${list.count != null ? ` (${formatQty(list.count)})` : ""}`}
            note={note}
            action={
              list.count ? (
                <TableLink
                  label={`View all ${list.count}`}
                  onClick={() => onOpenTasks(panel.state)}
                />
              ) : null
            }
          >
            <div
              className={cn(
                "flex items-center gap-1.5 text-xs font-semibold",
                panel.tone
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {panel.title}
            </div>
            <SectionBody state={state} onRetry={onRetry} skeleton="h-40">
              {() =>
                list.rows.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    {panel.empty}
                  </p>
                ) : (
                  <ul className="min-w-0">
                    {list.rows.map((task) => (
                      <TaskLine key={task.tnaDetailId} task={task} />
                    ))}
                  </ul>
                )
              }
            </SectionBody>
          </ChartCard>
        )
      })}
    </div>
  )
}

function RecentLine({
  title,
  sub,
  day,
  by,
}: {
  title: string
  sub: string
  day?: string | null
  by?: string | null
}) {
  return (
    <li className="flex min-w-0 items-start justify-between gap-2 border-t border-slate-100 py-1.5 first:border-t-0 dark:border-white/5">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-50">
          {title}
        </p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
          {sub || "-"}
        </p>
      </div>
      <div className="max-w-[45%] shrink-0 text-right">
        <p className="truncate text-[11px] text-slate-700 dark:text-slate-200">
          {formatDay(day)}
        </p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
          {by || "-"}
        </p>
      </div>
    </li>
  )
}

/** The newest jobs, POs and styles the filters pick (by the day they were entered). */
export function LatestRecords({
  state,
  onRetry,
}: {
  state: SectionState
  onRetry: () => void
}) {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <ChartCard
        title="Latest jobs"
        note="সবশেষে এন্ট্রি করা জব আর তাদের পিস।"
        action={
          <PageLink
            label="Job Entry"
            href="/merchandising/production/orders/purchase-order"
          />
        }
      >
        <SectionBody state={state} onRetry={onRetry} skeleton="h-56">
          {(summary) =>
            summary.latestJobs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No job yet.
              </p>
            ) : (
              <ul className="min-w-0">
                {summary.latestJobs.map((job) => (
                  <RecentLine
                    key={job.jobId}
                    title={`${job.jobNo || "-"} · ${formatQty(job.quantity)} pcs`}
                    sub={[job.buyerName, job.styleNos, job.companyName]
                      .filter(Boolean)
                      .join(" · ")}
                    day={job.createdDate}
                    by={job.createdByName}
                  />
                ))}
              </ul>
            )
          }
        </SectionBody>
      </ChartCard>
      <ChartCard
        title="Latest POs"
        note="সবশেষে আসা PO, কোন জবে এসেছে আর প্রথম ডেলিভারি।"
        action={
          <PageLink
            label="Job Entry"
            href="/merchandising/production/orders/purchase-order"
          />
        }
      >
        <SectionBody state={state} onRetry={onRetry} skeleton="h-56">
          {(summary) =>
            summary.latestPos.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No PO yet.
              </p>
            ) : (
              <ul className="min-w-0">
                {summary.latestPos.map((po) => (
                  <RecentLine
                    key={`${po.poId}-${po.jobId}`}
                    title={`${po.poNo || "-"} · ${formatQty(po.quantity)} pcs`}
                    sub={[
                      po.jobNo,
                      po.buyerName,
                      po.deliveryDate
                        ? `delivery ${formatDay(po.deliveryDate)}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    day={po.createdDate}
                    by={po.createdByName}
                  />
                ))}
              </ul>
            )
          }
        </SectionBody>
      </ChartCard>
      <ChartCard
        title="Latest styles"
        note="সবশেষে সেটআপ করা স্টাইল।"
        action={
          <PageLink label="Styles" href="/merchandising/masters/styles" />
        }
      >
        <SectionBody state={state} onRetry={onRetry} skeleton="h-56">
          {(summary) =>
            summary.latestStyles.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No style yet.
              </p>
            ) : (
              <ul className="min-w-0">
                {summary.latestStyles.map((style) => (
                  <RecentLine
                    key={style.styleId}
                    title={style.styleNo || "-"}
                    sub={[style.styleName, style.buyerName]
                      .filter(Boolean)
                      .join(" · ")}
                    day={style.createdDate}
                    by={style.createdByName}
                  />
                ))}
              </ul>
            )
          }
        </SectionBody>
      </ChartCard>
    </div>
  )
}
