"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { cn } from "@/lib/utils"

import { MODULE_LOOK, PAGE } from "../home.links"
import {
  amountsText,
  codeLabel,
  formatCount,
  formatDay,
  monthLabel,
  type HomeHr,
  type HomeQuality,
  type HomeSourcing,
  type HomeStatusCount,
} from "../home.types"
import type { SectionLoad } from "../use-section-loads"
import {
  BAR_GAP_CLASS,
  BarList,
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

const SUBTITLE_CLASS = "text-xs font-semibold text-slate-800 dark:text-slate-100"

const statusRows = (rows: HomeStatusCount[] | null | undefined, labels?: Record<string, string>) =>
  (rows ?? []).map((row) => ({ key: row.status, label: labels?.[row.status] ?? codeLabel(row.status), value: row.count }))

// ---------- quality ----------

const QUALITY_CONFIG = twoSeries(["passed", "Passed"], ["failed", "Failed"])
const QUALITY_COLUMNS: MiniColumn[] = [
  { id: "month", width: 90, label: "Month" },
  { id: "passed", width: 80, label: "Passed", align: "right" },
  { id: "failed", width: 80, label: "Failed", align: "right" },
  { id: "rate", width: 80, label: "Pass %", align: "right" },
]
const INSPECTION_TYPES: Record<string, string> = { INLINE: "Inline", MID: "Mid (DUPRO)", FINAL: "Final" }

/** Inspections: the pass rate, six months of results, the defects found most. */
export function HomeQualityCard({
  state,
  onRetry,
  canOpen,
}: {
  state: SectionLoad<HomeQuality | null>
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="Quality"
      note="গত ৯০ দিনের ইন্সপেকশনে পাস-ফেলের হার, ছয় মাসের ফলাফল আর সবচেয়ে বেশি পাওয়া ডিফেক্ট।"
      icon={MODULE_LOOK.quality.icon}
      iconClassName={MODULE_LOOK.quality.chip}
      action={<OpenLink href={PAGE.inspections} label="Inspections" canOpen={canOpen} />}
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-64">
        {(q) =>
          q == null ? null : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <StatTile
                  label="Pass rate (90 d)"
                  value={q.passRate != null ? `${q.passRate}%` : "-"}
                  detail={`${formatCount(q.completed)} completed`}
                />
                <StatTile
                  label="Failed (90 d)"
                  value={formatCount(q.failed)}
                  detail={q.failed > 0 ? "re-check before shipping" : `${formatCount(q.passed)} passed`}
                  alert={q.failed > 0}
                />
                <StatTile label="In draft" value={formatCount(q.drafts)} detail="not completed" href={PAGE.inspections} canOpen={canOpen} />
              </div>
              {q.byMonth.some((m) => m.passed + m.failed > 0) ? (
                <ChartOrTable
                  label="Inspections by month"
                  chart={
                    <ChartContainer config={QUALITY_CONFIG} className={cn("aspect-auto h-44 w-full", BAR_GAP_CLASS)}>
                      <BarChart data={q.byMonth.map((m) => ({ ...m, label: monthLabel(m.month) }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} strokeWidth={1} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
                        <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
                        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Bar dataKey="passed" stackId="result" fill="var(--color-passed)" maxBarSize={24} strokeWidth={2} />
                        <Bar dataKey="failed" stackId="result" fill="var(--color-failed)" maxBarSize={24} strokeWidth={2} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ChartContainer>
                  }
                  table={
                    <MiniTable
                      gridId="home-quality-months"
                      columns={QUALITY_COLUMNS}
                      rows={q.byMonth}
                      rowKey={(row) => row.month}
                      cell={(row, column) =>
                        column === "month"
                          ? monthLabel(row.month)
                          : column === "passed"
                            ? formatCount(row.passed)
                            : column === "failed"
                              ? formatCount(row.failed)
                              : row.passed + row.failed > 0
                                ? `${Math.round((row.passed / (row.passed + row.failed)) * 100)}%`
                                : "-"
                      }
                    />
                  }
                />
              ) : (
                <EmptyNote text="No inspection completed in the last six months." />
              )}
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <p className={SUBTITLE_CLASS}>By type (90 days)</p>
                  <BarList
                    rows={q.byType.map((t) => ({
                      key: t.inspectionType,
                      label: INSPECTION_TYPES[t.inspectionType] ?? codeLabel(t.inspectionType),
                      value: t.passed + t.failed,
                      detail: t.failed ? `${t.failed} failed` : undefined,
                    }))}
                    format={formatCount}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <p className={SUBTITLE_CLASS}>Top defects (90 days)</p>
                  <BarList
                    rows={q.topDefects.map((d) => ({
                      key: `${d.defectName}-${d.severity}`,
                      label: `${d.defectName} · ${codeLabel(d.severity)}`,
                      value: d.quantity,
                    }))}
                    format={formatCount}
                    empty="No defects recorded."
                  />
                </div>
              </div>
            </>
          )
        }
      </SectionBody>
    </HomeCard>
  )
}

// ---------- sourcing ----------

const WORK_ORDER_TYPES: Record<string, string> = {
  ACCESSORIES: "Accessories",
  FABRIC_PURCHASE: "Fabric purchase",
  YARN: "Yarn",
  EMBELLISHMENT: "Embellishment",
}

/** Work orders, proforma invoices, vendors and their certificates, company quotations. */
export function HomeSourcingCard({
  state,
  onRetry,
  canOpen,
}: {
  state: SectionLoad<HomeSourcing>
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="Sourcing & suppliers"
      note="সাপ্লায়ারকে দেওয়া ওয়ার্ক অর্ডার, এই মাসের প্রোফর্মা ইনভয়েস, ভেন্ডরের অনুমোদন ও সার্টিফিকেটের মেয়াদ, আর কোম্পানি কোটেশন।"
      icon={MODULE_LOOK.merchandising.icon}
      iconClassName={MODULE_LOOK.merchandising.chip}
      action={<OpenLink href={PAGE.workOrders} label="Work orders" canOpen={canOpen} />}
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-64">
        {(s) => {
          const hasAny =
            s.workOrdersByStatus != null || s.proformaThisMonth != null || s.vendorsByApproval != null || s.companyQuotationOpen != null
          if (!hasAny) return <EmptyNote text="The sourcing screens are not in your menus." />
          return (
            <>
              <div className="grid grid-cols-2 gap-2">
                {s.workOrderValueThisMonth != null ? (
                  <StatTile
                    label="Work orders this month"
                    value={s.workOrderValueThisMonth.length ? amountsText(s.workOrderValueThisMonth.slice(0, 1), true) : "None yet"}
                    detail={s.workOrderValueThisMonth.length > 1 ? amountsText(s.workOrderValueThisMonth.slice(1), true) : "value ordered"}
                    href={PAGE.workOrders}
                    canOpen={canOpen}
                  />
                ) : null}
                {s.proformaThisMonth != null ? (
                  <StatTile
                    label="Proforma invoices this month"
                    value={formatCount(s.proformaThisMonth)}
                    detail={amountsText(s.proformaValueThisMonth, true)}
                    href={PAGE.proformaInvoices}
                    canOpen={canOpen}
                  />
                ) : null}
                {s.certificatesExpired != null ? (
                  <StatTile
                    label="Vendor certificates"
                    value={`${formatCount(s.certificatesExpired)} expired`}
                    detail={`${formatCount(s.certificatesExpiring)} expiring in 60 days`}
                    alert={(s.certificatesExpired ?? 0) > 0}
                    href={PAGE.vendors}
                    canOpen={canOpen}
                  />
                ) : null}
                {s.companyQuotationOpen != null ? (
                  <StatTile
                    label="Company quotations open"
                    value={formatCount(s.companyQuotationOpen)}
                    detail={
                      (s.companyQuotationOverdue ?? 0) > 0
                        ? `${formatCount(s.companyQuotationOverdue)} past the response date`
                        : `${formatCount(s.companyQuotationSelected)} offers chosen`
                    }
                    alert={(s.companyQuotationOverdue ?? 0) > 0}
                    href={PAGE.companyQuotations}
                    canOpen={canOpen}
                  />
                ) : null}
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {s.workOrdersByStatus != null ? (
                  <div className="min-w-0 space-y-2">
                    <p className={SUBTITLE_CLASS}>Work orders by status</p>
                    <BarList rows={statusRows(s.workOrdersByStatus)} format={formatCount} />
                  </div>
                ) : null}
                {s.workOrdersByType != null ? (
                  <div className="min-w-0 space-y-2">
                    <p className={SUBTITLE_CLASS}>By type</p>
                    <BarList rows={statusRows(s.workOrdersByType, WORK_ORDER_TYPES)} format={formatCount} />
                  </div>
                ) : null}
                {s.vendorsByApproval != null ? (
                  <div className="min-w-0 space-y-2">
                    <p className={SUBTITLE_CLASS}>Vendors by approval</p>
                    <BarList rows={statusRows(s.vendorsByApproval)} format={formatCount} empty="No vendor profile yet." />
                  </div>
                ) : null}
              </div>
            </>
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}

// ---------- HR & payroll ----------

const ATTENDANCE_LABELS: Record<string, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LEAVE: "On leave",
  HOLIDAY: "Holiday",
  WEEKLY_OFF: "Weekly off",
  MISSING_PUNCH: "Missing punch",
}

/** People: headcount, the latest attendance day, leave, the latest payroll run. */
export function HomeHrCard({
  state,
  onRetry,
  canOpen,
}: {
  state: SectionLoad<HomeHr>
  onRetry: () => void
  canOpen: (href: string) => boolean
}) {
  return (
    <HomeCard
      title="HR & payroll"
      note="কর্মী সংখ্যা, শেষ হাজিরার দিনের হিসাব, ছুটির আবেদন আর সাম্প্রতিক পে-রোল রান; আপনার কোম্পানিগুলোর কর্মী।"
      icon={MODULE_LOOK["hr-payroll"].icon}
      iconClassName={MODULE_LOOK["hr-payroll"].chip}
      action={<OpenLink href={PAGE.employees} label="Employees" canOpen={canOpen} />}
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-64">
        {(h) => {
          const hasAny = h.activeEmployees != null || h.attendance != null || h.leavePending != null || h.payrollRunsByStatus != null
          if (!hasAny) return <EmptyNote text="The HR & payroll screens are not in your menus." />
          const run = h.latestPayrollRun
          return (
            <>
              <div className="grid grid-cols-2 gap-2">
                {h.activeEmployees != null ? (
                  <StatTile
                    label="Active employees"
                    value={formatCount(h.activeEmployees)}
                    detail={`+${formatCount(h.joinedThisMonth)} joined · ${formatCount(h.separatedThisMonth)} left this month`}
                    href={PAGE.employees}
                    canOpen={canOpen}
                  />
                ) : null}
                {h.leavePending != null ? (
                  <StatTile
                    label="Leave to approve"
                    value={formatCount(h.leavePending)}
                    detail={`${formatCount(h.onLeaveToday)} on leave today · ${formatCount(h.leaveNext7Days)} next 7 days`}
                    alert={(h.leavePending ?? 0) > 0}
                    href={PAGE.leaveApprovals}
                    canOpen={canOpen}
                  />
                ) : null}
                {h.attendance != null ? (
                  <StatTile
                    label={h.attendanceDate ? `Attendance, ${formatDay(h.attendanceDate)}` : "Attendance"}
                    value={formatCount(h.attendance.find((a) => a.status === "PRESENT")?.count)}
                    detail={h.attendanceDate ? `present · ${formatCount(h.lateToday)} late` : "no day worked out yet"}
                    href={PAGE.attendance}
                    canOpen={canOpen}
                  />
                ) : null}
                {h.payrollRunsByStatus != null ? (
                  <StatTile
                    label="Latest payroll run"
                    value={run ? codeLabel(run.status) : "None yet"}
                    detail={run ? `${formatDay(run.periodStart)} – ${formatDay(run.periodEnd)}${run.companyName ? ` · ${run.companyName}` : ""}` : "no run in 12 months"}
                    alert={run?.status === "FAILED"}
                    href={PAGE.payrollRuns}
                    canOpen={canOpen}
                  />
                ) : null}
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {h.attendance != null && h.attendance.some((a) => a.count > 0) ? (
                  <div className="min-w-0 space-y-2">
                    <p className={SUBTITLE_CLASS}>Attendance by status</p>
                    <BarList rows={statusRows(h.attendance, ATTENDANCE_LABELS)} format={formatCount} />
                  </div>
                ) : null}
                {h.byDepartment != null ? (
                  <div className="min-w-0 space-y-2">
                    <p className={SUBTITLE_CLASS}>Largest departments</p>
                    <BarList
                      rows={h.byDepartment.map((d) => ({ key: d.name, label: d.name, value: d.count }))}
                      format={formatCount}
                      empty="No active employee yet."
                    />
                  </div>
                ) : null}
                {h.byGender != null && h.byGender.length ? (
                  <div className="min-w-0 space-y-2">
                    <p className={SUBTITLE_CLASS}>By gender</p>
                    <BarList rows={h.byGender.map((g) => ({ key: g.name, label: g.name, value: g.count }))} format={formatCount} />
                  </div>
                ) : null}
                {h.payrollRunsByStatus != null && h.payrollRunsByStatus.some((r) => r.count > 0) ? (
                  <div className="min-w-0 space-y-2">
                    <p className={SUBTITLE_CLASS}>Payroll runs (12 months)</p>
                    <BarList rows={statusRows(h.payrollRunsByStatus).filter((r) => r.value > 0)} format={formatCount} />
                  </div>
                ) : null}
              </div>
            </>
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}
