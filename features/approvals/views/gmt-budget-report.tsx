"use client"

// GmtBudgetReport: a GMT budget as its approvers see it (GET /support/document-approval/{id}/document, type
// "gmt-budget", registered in approval-document-registry.tsx): { budget } = the budget as GET gmt-budget/{id} answers
// it, read through the budget screen's own budgetFromDto. The header, then the fabric details with costing vs budget,
// other costs, commissions, the price per colour / size group, and the revisions — costing and budget side by side.

import { formatDate, formatNumber } from "@/features/merchandising/gmt-costing/component/gmt-ui"
import { budgetFromDto } from "@/features/merchandising/gmt-budget/gmt-budget.calc"

import { Info, ReportSection, SmallTable, type ReportColumn } from "./report-parts"

const DETAIL_COLUMNS: ReportColumn[] = [
  { id: "fabric", label: "Fabric / item", width: 200 },
  { id: "part", label: "GMT part", width: 120 },
  { id: "color", label: "Fabric colour", width: 130 },
  { id: "groups", label: "Colour / size group", width: 170 },
  { id: "gsm", label: "GSM / dia", width: 100 },
  { id: "poQty", label: "PO qty", width: 90, right: true },
  { id: "reqQty", label: "Total req. qty", width: 110, right: true },
  { id: "uom", label: "UOM", width: 70 },
  { id: "priceCosting", label: "Price / unit (costing)", width: 130, right: true },
  { id: "priceBudget", label: "Price / unit (budget)", width: 130, right: true },
  { id: "pcsCosting", label: "Cost / pcs (costing)", width: 130, right: true },
  { id: "pcsBudget", label: "Cost / pcs (budget)", width: 130, right: true },
]
const OTHER_COST_COLUMNS: ReportColumn[] = [
  { id: "name", label: "Other cost", width: 200 },
  { id: "costing", label: "Per pcs (costing)", width: 120, right: true },
  { id: "budget", label: "Per pcs (budget)", width: 120, right: true },
]
const COMMISSION_COLUMNS: ReportColumn[] = [
  { id: "name", label: "Commission", width: 200 },
  { id: "pc", label: "% (costing)", width: 90, right: true },
  { id: "pb", label: "% (budget)", width: 90, right: true },
  { id: "vc", label: "Value (costing)", width: 110, right: true },
  { id: "vb", label: "Value (budget)", width: 110, right: true },
]
const PRICE_COLUMNS: ReportColumn[] = [
  { id: "colorGroup", label: "Colour group", width: 180 },
  { id: "sizeGroup", label: "Size group", width: 160 },
  { id: "costing", label: "Costing price / pcs", width: 140, right: true },
  { id: "confirm", label: "Confirm price / pcs", width: 140, right: true },
]
const REVISION_COLUMNS: ReportColumn[] = [
  { id: "no", label: "No.", width: 60, right: true },
  { id: "date", label: "Date", width: 110 },
  { id: "reason", label: "Reason", width: 320 },
  { id: "by", label: "By", width: 140 },
]

const money = (value: number) => formatNumber(Number(value) || 0)
const sum = (values: number[]) => values.reduce((total, value) => total + (Number(value) || 0), 0)

export default function GmtBudgetReport({ view }: { view: unknown }) {
  const raw = (view ?? {}) as { budget?: unknown }
  if (!raw.budget) return <p className="text-sm text-slate-500">The budget could not be read.</p>
  const budget = budgetFromDto(raw.budget)

  const details = budget.details
  const fabricCosting = sum(details.map((d) => d.totalFabricPricePerPcsGmt))
  const fabricBudget = sum(details.map((d) => d.totalFabricPricePerPcsGmtBudget))
  const otherCosting = sum(budget.otherCosts.map((c) => c.costPerPcsGmt))
  const otherBudget = sum(budget.otherCosts.map((c) => c.costPerPcsGmtBudget))

  return (
    <div className="space-y-5 text-xs">
      <ReportSection title="Budget">
        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Budget" value={budget.budgetName} />
          <Info label="Budget date" value={formatDate(budget.budgetDate)} />
          <Info label="Buyer" value={budget.buyer} />
          <Info label="Style" value={[budget.style, budget.styleName].filter(Boolean).join(" · ")} />
          <Info label="PO" value={budget.po} />
          <Info label="GMT costing" value={budget.costingNo} />
          <Info label="Fabric source" value={budget.fabricSource} />
          <Info label="Commercial company" value={budget.commercialCompany} />
          <Info label="Total FOB ($)" value={money(budget.totalFob)} />
          <Info label="Buying commission %" value={formatNumber(Number(budget.buyingCommission) || 0, 2)} />
          <Info label="Balance ($)" value={money(budget.balanceValue)} />
          <Info label="Fabric cost / pcs (costing → budget)" value={`${money(fabricCosting)} → ${money(fabricBudget)}`} />
          <Info label="Other cost / pcs (costing → budget)" value={`${money(otherCosting)} → ${money(otherBudget)}`} />
        </div>
      </ReportSection>

      {details.length ? (
        <ReportSection title="Fabric details">
          <SmallTable
            gridId="approval-gmt-budget-details"
            columns={DETAIL_COLUMNS}
            rows={details.map((d) => [
              d.fabricItemName || "-",
              d.gmtPartsName || "-",
              d.fabricColorName || "-",
              [d.colorGroupName, d.sizeGroupName].filter(Boolean).join(" / ") || "-",
              [d.fabricGsm, d.finishDia].filter(Boolean).join(" / ") || "-",
              formatNumber(Number(d.poQty) || 0, 0),
              formatNumber(Number(d.totalRequiredQty) || 0, 2),
              d.uomName || "-",
              money(d.fabricItemPricePerUnitKg),
              money(d.fabricItemPricePerUnitKgBudget),
              money(d.totalFabricPricePerPcsGmt),
              money(d.totalFabricPricePerPcsGmtBudget),
            ])}
            footer={["Total", "", "", "", "", "", "", "", "", "", money(fabricCosting), money(fabricBudget)]}
          />
        </ReportSection>
      ) : null}

      {budget.otherCosts.length || budget.commissions.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {budget.otherCosts.length ? (
            <ReportSection title="Other cost">
              <SmallTable
                gridId="approval-gmt-budget-other-cost"
                columns={OTHER_COST_COLUMNS}
                rows={budget.otherCosts.map((c) => [c.costName || "-", money(c.costPerPcsGmt), money(c.costPerPcsGmtBudget)])}
                footer={["Total", money(otherCosting), money(otherBudget)]}
              />
            </ReportSection>
          ) : null}
          {budget.commissions.length ? (
            <ReportSection title="Commission">
              <SmallTable
                gridId="approval-gmt-budget-commission"
                columns={COMMISSION_COLUMNS}
                rows={budget.commissions.map((c) => [
                  c.commissionName || "-",
                  formatNumber(Number(c.commissionPercentage) || 0, 2),
                  formatNumber(Number(c.commissionPercentageBudget) || 0, 2),
                  money(c.commissionValue),
                  money(c.commissionValueBudget),
                ])}
              />
            </ReportSection>
          ) : null}
        </div>
      ) : null}

      {budget.costPerPcs.length ? (
        <ReportSection title="Price per colour & size group">
          <SmallTable
            gridId="approval-gmt-budget-prices"
            columns={PRICE_COLUMNS}
            rows={budget.costPerPcs.map((p) => [
              p.colorGroupName || "-",
              p.sizeGroupName || "-",
              money(p.costingPricePerPcs),
              money(p.confirmPricePerPcs),
            ])}
          />
        </ReportSection>
      ) : null}

      {budget.revises.length ? (
        <ReportSection title="Revisions">
          <SmallTable
            gridId="approval-gmt-budget-revisions"
            columns={REVISION_COLUMNS}
            rows={[...budget.revises]
              .sort((a, b) => b.reviceNo - a.reviceNo)
              .map((r) => [String(r.reviceNo), formatDate(r.reviceDate), r.reviceReason || "-", r.revisedByName || "-"])}
          />
        </ReportSection>
      ) : null}

      {budget.budgetComments.length ? (
        <ReportSection title="Budget comments">
          <ul className="list-disc space-y-0.5 pl-4">
            {budget.budgetComments.map((c) => (
              <li key={c.clientId}>{c.comments}</li>
            ))}
          </ul>
        </ReportSection>
      ) : null}
    </div>
  )
}
