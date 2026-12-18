"use client"

// GmtCostingReport: a GMT costing as its approvers see it (GET /support/document-approval/{id}/document, type
// "gmt-costing", registered in approval-document-registry.tsx):
// { costing, sheet } = the costing (GmtCostingDto) and its costing sheet. The header, the price per piece, other
// costs and commission, then the sheet itself, as the costing screen's Costing sheet dialog shows it.

import { GmtCostingSheetView } from "@/features/merchandising/gmt-costing/component/gmt-costing-sheet-dialog"
import { formatDate, formatNumber } from "@/features/merchandising/gmt-costing/component/gmt-ui"
import type { GmtCosting, GmtCostingSheet } from "@/features/merchandising/gmt-costing/gmt-costing.types"

import { Info, SmallTable, type ReportColumn } from "./report-parts"

type GmtCostingView = { costing?: GmtCosting | null; sheet?: GmtCostingSheet | null }

const PRICE_COLUMNS: ReportColumn[] = [
  { id: "colorGroup", label: "Color group", width: 180 },
  { id: "sizeGroup", label: "Size group", width: 160 },
  { id: "costing", label: "Costing price / pcs", width: 140, right: true },
  { id: "confirm", label: "Confirm price / pcs", width: 140, right: true },
]
const OTHER_COST_COLUMNS: ReportColumn[] = [
  { id: "name", label: "Other cost", width: 200 },
  { id: "pcs", label: "Per pcs", width: 110, right: true },
  { id: "dzn", label: "Per dzn", width: 110, right: true },
]
const COMMISSION_COLUMNS: ReportColumn[] = [
  { id: "name", label: "Commission", width: 200 },
  { id: "percent", label: "%", width: 90, right: true },
  { id: "value", label: "Value", width: 110, right: true },
]

export default function GmtCostingReport({ view }: { view: unknown }) {
  const { costing, sheet } = (view ?? {}) as GmtCostingView
  if (!costing) return <p className="text-sm text-slate-500">The costing could not be read.</p>

  const prices = costing.lstGMTCostPerPcs ?? []
  const otherCosts = costing.lstGMTOtherCost ?? []
  const commissions = costing.lstGMTCommission ?? []

  return (
    <div className="space-y-5 text-xs">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Costing</h3>
        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Cost name" value={costing.costName} />
          <Info label="Buyer" value={costing.buyerName} />
          <Info label="Style" value={[costing.styleNo, costing.styleName].filter(Boolean).join(" · ")} />
          <Info label="Cost date" value={formatDate(costing.costDate)} />
          <Info label="Ship date" value={formatDate(costing.shipDate)} />
          <Info label="Confirm date" value={formatDate(costing.confirmDate)} />
          <Info label="Lead time" value={costing.leadTime ? `${costing.leadTime} days` : ""} />
          <Info label="FOB ($)" value={formatNumber(Number(costing.gmtTotalCostFob) || 0)} />
          <Info label="Expected qty" value={formatNumber(Number(costing.expectedOrderQty) || 0, 0)} />
          <Info label="SMV" value={formatNumber(Number(costing.smv) || 0, 2)} />
          <Info label="CPM" value={formatNumber(Number(costing.cpm) || 0, 4)} />
          <Info
            label="Operators / helpers / iron"
            value={`${costing.operators ?? 0} / ${costing.helper ?? 0} / ${costing.ironMan ?? 0}`}
          />
        </div>
      </section>

      {prices.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Price per piece</h3>
          <SmallTable
            gridId="approval-gmt-costing-prices"
            columns={PRICE_COLUMNS}
            rows={prices.map((p) => [
              p.colorGroupName || "-",
              p.sizeGroupName || "-",
              formatNumber(Number(p.costingPricePerPcs) || 0),
              formatNumber(Number(p.confirmPricePerPcs) || 0),
            ])}
          />
        </section>
      ) : null}

      {otherCosts.length || commissions.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {otherCosts.length ? (
            <section className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Other cost</h3>
              <SmallTable
                gridId="approval-gmt-costing-other-cost"
                columns={OTHER_COST_COLUMNS}
                rows={otherCosts.map((c) => [
                  c.costName || "-",
                  formatNumber(Number(c.costPerPcsGmt) || 0),
                  formatNumber(Number(c.costPerDznGmt) || 0),
                ])}
              />
            </section>
          ) : null}
          {commissions.length ? (
            <section className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Commission</h3>
              <SmallTable
                gridId="approval-gmt-costing-commission"
                columns={COMMISSION_COLUMNS}
                rows={commissions.map((c) => [
                  c.commissionName || "-",
                  formatNumber(Number(c.commissionPercentage) || 0, 2),
                  formatNumber(Number(c.commissionValue) || 0),
                ])}
              />
            </section>
          ) : null}
        </div>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Costing sheet</h3>
        {sheet ? (
          <div className="space-y-6">
            <GmtCostingSheetView sheet={sheet} />
          </div>
        ) : (
          <p className="text-sm text-slate-500">This costing has no costing sheet.</p>
        )}
      </section>
    </div>
  )
}
