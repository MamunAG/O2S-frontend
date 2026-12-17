"use client"

import { useState } from "react"
import { Landmark } from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

import { MODULE_LOOK, PAGE } from "../home.links"
import {
  amountsText,
  compactNumber,
  formatCount,
  formatDay,
  formatMoney,
  monthLabel,
  type HomeCashMonth,
  type HomeCommercial,
} from "../home.types"
import type { SectionLoad } from "../use-section-loads"
import { BAR_GAP_CLASS, ChartOrTable, EmptyNote, HomeCard, MiniTable, SectionBody, StatTile, twoSeries, type MiniColumn } from "./home-ui"

const CASH_CONFIG = twoSeries(["received", "Received"], ["paid", "Paid"])

const CASH_COLUMNS: MiniColumn[] = [
  { id: "month", width: 90, label: "Month" },
  { id: "received", width: 110, label: "Received", align: "right" },
  { id: "paid", width: 110, label: "Paid", align: "right" },
  { id: "net", width: 110, label: "Net", align: "right" },
]

const LC_COLUMNS: MiniColumn[] = [
  { id: "lc", width: 130, label: "L/C" },
  { id: "buyer", width: 130, label: "Buyer" },
  { id: "value", width: 120, label: "Value", align: "right" },
  { id: "expiry", width: 110, label: "Expires", align: "right" },
]

/** Money in and out per month in one currency: two bars per month, a legend, the numbers one click away. */
function CashFlow({ rows }: { rows: HomeCashMonth[] }) {
  // The currencies in the order of how much moved, so the busiest is shown first.
  const currencies = Object.entries(
    rows.reduce<Record<string, number>>((sum, row) => {
      sum[row.currencyCode] = (sum[row.currencyCode] ?? 0) + row.received + row.paid
      return sum
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map(([code]) => code)
  const [picked, setPicked] = useState("")
  const currency = currencies.includes(picked) ? picked : currencies[0]
  const months = rows.filter((row) => row.currencyCode === currency).map((row) => ({ ...row, label: monthLabel(row.month) }))

  if (!currency) return <EmptyNote text="No receipts or payments in the last six months." />
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Cash flow, last 6 months</p>
        {currencies.length > 1 ? (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Currency">
            {currencies.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={code === currency}
                onClick={() => setPicked(code)}
                className={cn(
                  "h-5 rounded-md border border-slate-200 px-1.5 text-[10px] font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300",
                  code === currency && "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900",
                )}
              >
                {code}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{currency}</span>
        )}
      </div>
      <ChartOrTable
        label="Cash flow"
        chart={
          <ChartContainer config={CASH_CONFIG} className={cn("aspect-auto h-56 w-full", BAR_GAP_CLASS)}>
            <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid vertical={false} strokeWidth={1} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
              <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(value: number) => compactNumber(value)} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="received" fill="var(--color-received)" maxBarSize={18} strokeWidth={2} radius={[4, 4, 0, 0]} />
              <Bar dataKey="paid" fill="var(--color-paid)" maxBarSize={18} strokeWidth={2} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        }
        table={
          <MiniTable
            gridId="home-cash-flow"
            columns={CASH_COLUMNS}
            rows={months}
            rowKey={(row) => row.month}
            className="max-h-56"
            cell={(row, column) =>
              column === "month"
                ? row.label
                : column === "received"
                  ? formatMoney(row.received)
                  : column === "paid"
                    ? formatMoney(row.paid)
                    : formatMoney(row.received - row.paid)
            }
          />
        }
      />
    </div>
  )
}

/** L/Cs, invoices, money received and paid, claims: the commercial side at a glance. */
export function HomeCommercialCard({
  state,
  onRetry,
  canOpen,
}: {
  state: SectionLoad<HomeCommercial>
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="Commercial"
      note="খোলা এক্সপোর্ট ও ব্যাক-টু-ব্যাক এল/সি, বকেয়া ইনভয়েস, এই মাসে কত টাকা এসেছে আর কত দেওয়া হয়েছে, আর ৩০ দিনের মধ্যে মেয়াদ শেষ হবে এমন এল/সি।"
      icon={MODULE_LOOK.commercial.icon}
      iconClassName={MODULE_LOOK.commercial.chip}
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-72">
        {(c) => (
          <>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {c.exportLcOpen != null ? (
                <StatTile
                  label="Export L/Cs open"
                  value={formatCount(c.exportLcOpen)}
                  detail={c.exportLcOpenValues?.length ? amountsText(c.exportLcOpenValues, true) : `${formatCount(c.exportLcDraft)} in draft`}
                  href={PAGE.exportLcs}
                  canOpen={canOpen}
                />
              ) : null}
              {c.btbOpened != null ? (
                <StatTile
                  label="Back to back L/Cs"
                  value={formatCount(c.btbOpened)}
                  detail={c.btbOpenedValues?.length ? amountsText(c.btbOpenedValues, true) : `${formatCount(c.btbDraft)} waiting for the bank`}
                  href={PAGE.backToBackLcs}
                  canOpen={canOpen}
                />
              ) : null}
              {c.invoiceOutstanding != null ? (
                <StatTile
                  label="Invoices outstanding"
                  value={c.invoiceOutstanding.length ? amountsText(c.invoiceOutstanding.slice(0, 1), true) : "None"}
                  detail={`${formatCount(c.invoiceIssued)} issued · ${formatCount(c.invoiceDraft)} draft`}
                  href={PAGE.commercialInvoices}
                  canOpen={canOpen}
                />
              ) : null}
              {c.receivedThisMonth != null ? (
                <StatTile
                  label="Received this month"
                  value={c.receivedThisMonth.length ? amountsText(c.receivedThisMonth.slice(0, 1), true) : "Nothing yet"}
                  detail={c.receivedThisMonth.length > 1 ? amountsText(c.receivedThisMonth.slice(1), true) : "Buyer receipts"}
                  href={PAGE.buyerReceipts}
                  canOpen={canOpen}
                />
              ) : null}
              {c.paidThisMonth != null ? (
                <StatTile
                  label="Paid this month"
                  value={c.paidThisMonth.length ? amountsText(c.paidThisMonth.slice(0, 1), true) : "Nothing yet"}
                  detail={c.paidThisMonth.length > 1 ? amountsText(c.paidThisMonth.slice(1), true) : "Supplier payments"}
                  href={PAGE.supplierPayments}
                  canOpen={canOpen}
                />
              ) : null}
              {c.claimOpen != null ? (
                <StatTile
                  label="Claims to decide"
                  value={formatCount(c.claimOpen)}
                  detail={c.claimOpenValues?.length ? amountsText(c.claimOpenValues, true) : `${formatCount(c.claimAgreed)} agreed`}
                  alert={(c.claimOpen ?? 0) > 0}
                  href={PAGE.claims}
                  canOpen={canOpen}
                />
              ) : null}
            </div>

            {c.cashFlow != null || c.exportLcExpiring != null ? (
              <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                {c.cashFlow != null ? <CashFlow rows={c.cashFlow} /> : null}
                {c.exportLcExpiring != null ? (
                  <div className="min-w-0 space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <Landmark className="size-3.5" aria-hidden />
                      Export L/Cs expiring in 30 days
                    </p>
                    {c.exportLcExpiring.length ? (
                      <MiniTable
                        gridId="home-expiring-lcs"
                        columns={LC_COLUMNS}
                        rows={c.exportLcExpiring}
                        rowKey={(row) => row.id}
                        className="max-h-64"
                        cell={(row, column) =>
                          column === "lc" ? (
                            <span className="block truncate" title={row.documentNo}>
                              {row.lcNo || row.documentNo}
                            </span>
                          ) : column === "buyer" ? (
                            row.partyName || "-"
                          ) : column === "value" ? (
                            `${row.currencyCode} ${compactNumber(row.value)}`
                          ) : (
                            <span title={formatDay(row.expiryDate)}>
                              {row.daysLeft != null ? (row.daysLeft === 0 ? "today" : `in ${row.daysLeft} d`) : formatDay(row.expiryDate)}
                            </span>
                          )
                        }
                      />
                    ) : (
                      <EmptyNote text="No open export L/C expires in the next 30 days." />
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </SectionBody>
    </HomeCard>
  )
}
