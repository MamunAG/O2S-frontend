"use client"

import { ArrowDownRight, ArrowUpRight, History, Minus, Repeat } from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

import { MODULE_LOOK, moduleKeyOf, PAGE } from "../home.links"
import { codeLabel, formatCount, formatDay, timeAgo, type HomeActivity, type HomeExchangeRate } from "../home.types"
import type { SectionLoad } from "../use-section-loads"
import { BarList, ChartOrTable, EmptyNote, HomeCard, MiniTable, OpenLink, SectionBody, oneSeries, type MiniColumn } from "./home-ui"

const ACTIVITY_CONFIG = oneSeries("count", "Changes")
const DAY_COLUMNS: MiniColumn[] = [
  { id: "day", width: 120, label: "Day" },
  { id: "count", width: 90, label: "Changes", align: "right" },
]

const ACTIONS: Record<string, string> = { CREATE: "created", UPDATE: "updated", DELETE: "deleted", RESTORE: "restored" }

/** "BuyerReceiptDetails" -> "Buyer Receipt Details", "ExportLc" -> "Export L/C". */
function subjectLabel(type: string) {
  return type
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\bLc\b/g, "L/C")
    .replace(/\bTna\b/g, "TNA")
    .replace(/\bGmt\b/g, "GMT")
}

function dayLabel(day: string) {
  const [, month, date] = day.split("-").map(Number)
  return month && date ? `${date}/${month}` : day
}

/** What changed lately: the latest saves (grouped per save), changes per day for two weeks, and where. */
export function HomeActivityCard({
  state,
  onRetry,
  canOpen,
}: {
  state: SectionLoad<HomeActivity>
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="Latest activity"
      note="সাম্প্রতিক যেসব রেকর্ড তৈরি, পরিবর্তন বা মুছে ফেলা হয়েছে, গত ১৪ দিনে প্রতিদিন কতগুলো পরিবর্তন আর কোন মডিউলে।"
      icon={History}
      action={<OpenLink href="/iam/security/audit-logs/events" label="Audit log" canOpen={canOpen} />}
      className="h-full"
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-72">
        {(a) => {
          const days = a.byDay.map((d) => ({ ...d, label: dayLabel(d.day) }))
          const total = a.byDay.reduce((sum, d) => sum + d.count, 0)
          return (
            <>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {a.scope === "organization" ? "Everyone in the organization" : "Your own changes"} ·{" "}
                <span className="font-medium text-slate-700 tabular-nums dark:text-slate-200">{formatCount(total)}</span> in 14 days
              </p>
              {total > 0 ? (
                <ChartOrTable
                  label="Changes per day"
                  chart={
                    <ChartContainer config={ACTIVITY_CONFIG} className="aspect-auto h-32 w-full">
                      <BarChart data={days} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} strokeWidth={1} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} minTickGap={12} />
                        <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
                        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                        <Bar dataKey="count" fill="var(--color-count)" maxBarSize={16} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ChartContainer>
                  }
                  table={
                    <MiniTable
                      gridId="home-activity-days"
                      columns={DAY_COLUMNS}
                      rows={[...a.byDay].reverse()}
                      rowKey={(row) => row.day}
                      className="max-h-40"
                      cell={(row, column) => (column === "day" ? formatDay(row.day) : formatCount(row.count))}
                    />
                  }
                />
              ) : null}
              {a.recent.length ? (
                <ol className="relative space-y-2 border-l border-slate-200 pl-3 dark:border-white/10">
                  {a.recent.map((event) => {
                    const moduleKey = moduleKeyOf(event.moduleName)
                    const look = moduleKey ? MODULE_LOOK[moduleKey] : null
                    const Icon = look?.icon
                    return (
                      <li key={event.id} className="relative min-w-0">
                        <span
                          className={cn(
                            "absolute top-0.5 -left-[1.2rem] flex size-4 items-center justify-center rounded-full ring-1",
                            look?.chip ?? "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15",
                          )}
                          aria-hidden
                        >
                          {Icon ? <Icon className="size-2.5" /> : null}
                        </span>
                        <p className="truncate text-xs text-slate-700 dark:text-slate-200">
                          <span className="font-semibold text-slate-900 dark:text-slate-50">{event.actorName || "Someone"}</span>{" "}
                          {ACTIONS[event.action] ?? event.action.toLowerCase()}{" "}
                          <span className="font-medium text-slate-800 dark:text-slate-100">{subjectLabel(event.subjectType)}</span>
                          {event.changeCount > 1 ? (
                            <span className="text-slate-500 dark:text-slate-400"> (+{event.changeCount - 1} more rows)</span>
                          ) : null}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400" suppressHydrationWarning>
                          {timeAgo(event.createdAt)} · {look?.label ?? codeLabel(event.moduleName)}
                        </p>
                      </li>
                    )
                  })}
                </ol>
              ) : (
                <EmptyNote text="No changes recorded yet." />
              )}
              {a.byModule.length ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Changes by module (7 days)</p>
                  <BarList
                    rows={a.byModule.slice(0, 5).map((m) => {
                      const moduleKey = moduleKeyOf(m.name)
                      return { key: m.name, label: moduleKey ? MODULE_LOOK[moduleKey].label : codeLabel(m.name), value: m.count }
                    })}
                    format={formatCount}
                  />
                </div>
              ) : null}
            </>
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}

const RATE_COLUMNS: MiniColumn[] = [
  { id: "pair", width: 100, label: "Currency" },
  { id: "rate", width: 100, label: "Rate", align: "right" },
  { id: "change", width: 110, label: "Change", align: "right" },
]

const RATE = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })

function RateChange({ rate }: { rate: HomeExchangeRate }) {
  if (rate.previousRate == null || rate.previousRate === 0) return <span className="text-slate-400">-</span>
  const change = ((rate.rate - rate.previousRate) / rate.previousRate) * 100
  const flat = Math.abs(change) < 0.005
  const Icon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className="inline-flex items-center justify-end gap-0.5 text-slate-700 dark:text-slate-200">
      <Icon className="size-3" aria-hidden />
      {flat ? "0.00%" : `${change > 0 ? "+" : ""}${change.toFixed(2)}%`}
    </span>
  )
}

/** Today's rates to BDT against the day before: what costing and L/C values are worked out in. */
export function HomeRatesCard({
  rates,
  loading,
  canOpen,
}: {
  rates: HomeExchangeRate[]
  loading: boolean
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="Exchange rates"
      note="প্রতিটি কারেন্সির সর্বশেষ রেট (BDT-তে) আর আগের দিনের তুলনায় পরিবর্তন।"
      icon={Repeat}
      action={<OpenLink href={PAGE.exchangeRates} label="All rates" canOpen={canOpen} />}
    >
      {rates.length ? (
        <div aria-busy={loading} className={cn("space-y-1.5 transition-opacity", loading && "opacity-60")}>
          <MiniTable
            gridId="home-exchange-rates"
            columns={RATE_COLUMNS}
            rows={rates}
            rowKey={(row) => row.fromCurrencyCode}
            cell={(row, column) =>
              column === "pair" ? (
                <span className="font-medium text-slate-900 dark:text-slate-50">
                  {row.fromCurrencyCode} → {row.toCurrencyCode}
                </span>
              ) : column === "rate" ? (
                RATE.format(row.rate)
              ) : (
                <RateChange rate={row} />
              )
            }
          />
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Rates of {formatDay(rates[0].currencyDate)}</p>
        </div>
      ) : (
        <EmptyNote text="No exchange rate saved yet." />
      )}
    </HomeCard>
  )
}
