"use client"

import Link from "@/components/app-link"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  Award,
  Briefcase,
  CalendarClock,
  CalendarDays,
  Cake,
  CheckCircle2,
  Circle,
  Clock3,
  FileWarning,
  Fingerprint,
  LogIn,
  LogOut,
  PlugZap,
  UserRoundCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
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
} from "@/features/home/component/home-ui"
import { codeLabel, compactNumber, formatCount, formatDay, formatMoney, monthLabel, timeAgo } from "@/features/home/home.types"
import type { SectionLoad } from "@/features/home/use-section-loads"
import { cn } from "@/lib/utils"

import type { HrAttendance, HrEvent, HrEventType, HrLeave, HrLeaveRow, HrPayroll, HrWorkforce } from "../hr-home.api"
import { DATA_GAPS, HR_PAGE } from "../hr-home.links"

type CanOpen = (href: string) => boolean

const ICON = {
  sky: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  violet: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/20",
  amber: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  rose: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
}

const SUBTITLE = "text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"

/** "Dec 3" (a date the API sends as yyyy-MM-dd...). */
function shortDay(value?: string | null) {
  if (!value) return "-"
  const [year, month, day] = value.slice(0, 10).split("-").map(Number)
  if (!year || !month || !day) return value
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(year, month - 1, day))
}

function weekday(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number)
  return new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(new Date(year, month - 1, day))
}

function percent(value: number | null | undefined) {
  return value == null ? "-" : `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`
}

function plural(count: number, word: string) {
  return `${formatCount(count)} ${word}${count === 1 ? "" : "s"}`
}

function SubHeading({ children, action }: { children: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className={SUBTITLE}>{children}</h3>
      {action}
    </div>
  )
}

// =================================================================== workforce
const HEADCOUNT_CONFIG = twoSeries(["joined", "Joined"], ["separated", "Separated"])

/** Who works here: headcount, joins and leavers over 12 months, where they work, and what is missing on their records. */
export function HrWorkforceCard({ state, onRetry, canOpen }: { state: SectionLoad<HrWorkforce>; onRetry: () => void; canOpen: CanOpen }) {
  return (
    <HomeCard
      title="Workforce"
      note="Active employees, joins and separations, and where people work."
      icon={Users}
      iconClassName={ICON.sky}
      action={<OpenLink href={HR_PAGE.employees} label="Employees" canOpen={canOpen} />}
      className="h-full"
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-72">
        {(w) => {
          const months = w.byMonth.map((m) => ({ ...m, label: monthLabel(m.month) }))
          const firstHeadcount = months[0]?.headcount ?? 0
          const lastHeadcount = months.at(-1)?.headcount ?? 0
          const change = lastHeadcount - firstHeadcount
          const gaps = w.dataGaps.filter((gap) => gap.count > 0)
          return (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <StatTile
                  label="Active employees"
                  value={formatCount(w.activeEmployees)}
                  detail={`${formatCount(w.inactiveEmployees)} inactive or separated`}
                  href={HR_PAGE.employees}
                  canOpen={canOpen}
                />
                <StatTile label="Joined this month" value={formatCount(w.joinedThisMonth)} detail="New employees" />
                <StatTile label="Separated this month" value={formatCount(w.separatedThisMonth)} detail="Left the company" />
                <StatTile
                  label="On probation"
                  value={formatCount(w.onProbation)}
                  detail={`${percent(w.activeEmployees ? (w.withLogin * 100) / w.activeEmployees : null)} have a login`}
                />
              </div>

              <div className="grid min-w-0 gap-4 xl:grid-cols-[1.4fr_1fr]">
                <div className="min-w-0 space-y-2">
                  <SubHeading>Joins and separations, 12 months</SubHeading>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Headcount {formatCount(lastHeadcount)} now,{" "}
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {change === 0 ? "no change" : `${change > 0 ? "+" : ""}${formatCount(change)}`}
                    </span>{" "}
                    since {months[0] ? monthLabel(months[0].month) : "a year ago"}.
                  </p>
                  <ChartOrTable
                    label="Joins and separations"
                    chart={
                      <ChartContainer config={HEADCOUNT_CONFIG} className={cn("aspect-auto h-48 w-full", BAR_GAP_CLASS)}>
                        <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid vertical={false} strokeWidth={1} />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
                          <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
                          <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                          <ChartLegend content={<ChartLegendContent />} />
                          <Bar dataKey="joined" fill="var(--color-joined)" maxBarSize={14} radius={[4, 4, 0, 0]} />
                          <Bar dataKey="separated" fill="var(--color-separated)" maxBarSize={14} radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ChartContainer>
                    }
                    table={
                      <MiniTable
                        gridId="hr-home-headcount"
                        className="max-h-48"
                        columns={[
                          { id: "month", label: "Month", width: 90 },
                          { id: "joined", label: "Joined", width: 70, align: "right" },
                          { id: "separated", label: "Separated", width: 80, align: "right" },
                          { id: "headcount", label: "Headcount", width: 90, align: "right" },
                        ]}
                        rows={months}
                        rowKey={(row) => row.month}
                        cell={(row, column) =>
                          column === "month" ? row.label : formatCount(row[column as "joined" | "separated" | "headcount"])
                        }
                      />
                    }
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <SubHeading>By department</SubHeading>
                  <BarList
                    rows={w.byDepartment.map((d) => ({ key: d.name, label: d.name, value: d.count }))}
                    format={formatCount}
                    empty="No active employees yet."
                  />
                </div>
              </div>

              <div className="grid min-w-0 gap-3 sm:grid-cols-3">
                <ChipList title="Gender" rows={w.byGender} />
                <ChipList title="Employment type" rows={w.byEmploymentType} />
                <ChipList title="Top designations" rows={w.byDesignation} />
              </div>

              {gaps.length ? (
                <div className="space-y-1.5 rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 dark:border-amber-400/20 dark:bg-amber-400/5">
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    <FileWarning className="size-3.5" aria-hidden />
                    Records to complete (active employees)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {gaps.map((gap) => {
                      const meta = DATA_GAPS[gap.name] ?? { label: gap.name, href: HR_PAGE.employees }
                      const chip = (
                        <>
                          {meta.label}
                          <span className="font-semibold tabular-nums">{formatCount(gap.count)}</span>
                        </>
                      )
                      const chipClass =
                        "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 dark:border-amber-400/20 dark:bg-white/5 dark:text-slate-200"
                      return canOpen(meta.href) ? (
                        <Link key={gap.name} href={meta.href} className={cn(chipClass, "hover:border-amber-400")}>
                          {chip}
                        </Link>
                      ) : (
                        <span key={gap.name} className={chipClass}>
                          {chip}
                        </span>
                      )
                    })}
                  </div>
                </div>
              ) : null}
            </>
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}

function ChipList({ title, rows }: { title: string; rows: Array<{ name: string; count: number }> }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  return (
    <div className="min-w-0 space-y-1.5">
      <h3 className={SUBTITLE}>{title}</h3>
      {rows.length ? (
        <ul className="space-y-1">
          {rows.map((row) => (
            <li key={row.name} className="flex min-w-0 items-baseline justify-between gap-2 text-xs">
              <span className="truncate text-slate-700 dark:text-slate-200" title={row.name}>
                {row.name}
              </span>
              <span className="shrink-0 font-medium text-slate-900 tabular-nums dark:text-slate-50">
                {formatCount(row.count)}
                <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">{percent(total ? (row.count * 100) / total : null)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Nothing yet.</p>
      )}
    </div>
  )
}

// =================================================================== attendance
const ATTENDANCE_CONFIG = twoSeries(["present", "Present"], ["away", "Absent or missing punch"])

/** The latest worked-out day, the last 7 days, and the corrections, overtime and device syncs waiting. */
export function HrAttendanceCard({ state, onRetry, canOpen }: { state: SectionLoad<HrAttendance>; onRetry: () => void; canOpen: CanOpen }) {
  return (
    <HomeCard
      title="Attendance"
      note="The latest worked-out day and the week before it."
      icon={Fingerprint}
      iconClassName={ICON.emerald}
      action={<OpenLink href={HR_PAGE.attendance} label="Attendance" canOpen={canOpen} />}
      className="h-full"
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-64">
        {(a) => {
          if (!a.attendanceDate) {
            return (
              <EmptyNote text="No attendance worked out yet. Add punches (or connect a device) and run Derive on the attendance page." />
            )
          }
          const of = (status: string) => a.statuses.find((s) => s.status === status)?.count ?? 0
          const days = a.byDay.map((d) => ({ ...d, label: weekday(d.day), away: d.absent + d.missingPunch }))
          const pending = a.pendingCorrections + a.pendingOvertime
          return (
            <>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Figures for <span className="font-medium text-slate-700 dark:text-slate-200">{formatDay(a.attendanceDate)}</span> ·{" "}
                {plural(a.employeesCounted, "employee")} counted · {plural(a.punchesToday, "punch")} today
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <StatTile
                  label="Present"
                  value={percent(a.presentRate)}
                  detail={`${formatCount(of("PRESENT"))} present, ${formatCount(of("ABSENT"))} absent`}
                  href={HR_PAGE.attendanceDays}
                  canOpen={canOpen}
                />
                <StatTile label="Late" value={formatCount(a.late)} detail={`${formatCount(a.earlyExit)} left early`} />
                <StatTile
                  label="Missing punch"
                  value={formatCount(of("MISSING_PUNCH"))}
                  detail={of("MISSING_PUNCH") ? "Needs a correction" : "None"}
                  alert={of("MISSING_PUNCH") > 0}
                  href={HR_PAGE.attendanceDays}
                  canOpen={canOpen}
                />
                <StatTile
                  label="Waiting for approval"
                  value={formatCount(pending)}
                  detail={`${formatCount(a.pendingCorrections)} corrections, ${formatCount(a.pendingOvertime)} overtime`}
                  href={a.pendingCorrections ? HR_PAGE.attendanceCorrections : HR_PAGE.attendanceOvertime}
                  canOpen={canOpen}
                />
              </div>

              <div className="grid min-w-0 gap-4 lg:grid-cols-[1.4fr_1fr]">
                <div className="min-w-0 space-y-2">
                  <SubHeading>Last 7 days</SubHeading>
                  <ChartOrTable
                    label="Attendance, last 7 days"
                    chart={
                      <ChartContainer config={ATTENDANCE_CONFIG} className={cn("aspect-auto h-44 w-full", BAR_GAP_CLASS)}>
                        <BarChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid vertical={false} strokeWidth={1} />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                          <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
                          <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                          <ChartLegend content={<ChartLegendContent />} />
                          <Bar dataKey="present" fill="var(--color-present)" maxBarSize={18} radius={[4, 4, 0, 0]} />
                          <Bar dataKey="away" fill="var(--color-away)" maxBarSize={18} radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ChartContainer>
                    }
                    table={
                      <MiniTable
                        gridId="hr-home-attendance-week"
                        className="max-h-44"
                        columns={[
                          { id: "day", label: "Day", width: 90 },
                          { id: "present", label: "Present", width: 64, align: "right" },
                          { id: "absent", label: "Absent", width: 64, align: "right" },
                          { id: "missingPunch", label: "Missing", width: 64, align: "right" },
                          { id: "leave", label: "Leave", width: 56, align: "right" },
                          { id: "late", label: "Late", width: 56, align: "right" },
                        ]}
                        rows={days}
                        rowKey={(row) => row.day}
                        cell={(row, column) =>
                          column === "day"
                            ? `${row.label} ${shortDay(row.day)}`
                            : formatCount(row[column as "present" | "absent" | "missingPunch" | "leave" | "late"])
                        }
                      />
                    }
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <SubHeading>{`By status, ${shortDay(a.attendanceDate)}`}</SubHeading>
                  <BarList
                    rows={a.statuses.filter((s) => s.count > 0).map((s) => ({ key: s.status, label: codeLabel(s.status), value: s.count }))}
                    format={formatCount}
                    empty="No days counted."
                  />
                  {a.overtimeMinutes > 0 ? (
                    <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Clock3 className="size-3" aria-hidden />
                      {formatCount(Math.round(a.overtimeMinutes / 60))} h overtime worked that day
                    </p>
                  ) : null}
                </div>
              </div>

              {a.failingIntegrations.length ? (
                <div className="space-y-1.5 rounded-lg border border-red-200/80 bg-red-50/50 p-2.5 dark:border-red-400/20 dark:bg-red-500/5">
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-300">
                    <PlugZap className="size-3.5" aria-hidden />
                    Device / vendor syncs failing ({a.failingIntegrations.length} of {a.activeIntegrations})
                  </p>
                  <ul className="space-y-1">
                    {a.failingIntegrations.map((item) => (
                      <li key={item.id} className="min-w-0 text-[11px] text-slate-700 dark:text-slate-200">
                        <span className="font-medium">{item.name}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {" "}
                          · last ok {item.lastSuccessAt ? timeAgo(item.lastSuccessAt) : "never"}
                        </span>
                        {item.lastError ? (
                          <span className="block truncate text-slate-500 dark:text-slate-400" title={item.lastError}>
                            {item.lastError}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <OpenLink href={HR_PAGE.attendanceVendors} label="Vendor APIs" canOpen={canOpen} />
                </div>
              ) : null}
            </>
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}

// =================================================================== leave
function LeaveRows({ rows, empty, showStatus = false }: { rows: HrLeaveRow[]; empty: string; showStatus?: boolean }) {
  if (!rows.length) return <p className="py-2 text-[11px] text-slate-500 dark:text-slate-400">{empty}</p>
  return (
    <ul className="divide-y divide-slate-100 dark:divide-white/5">
      {rows.map((row) => (
        <li key={row.id} className="flex min-w-0 items-center gap-2 py-1.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-200">
            {(row.employeeName ?? "?").slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium text-slate-900 dark:text-slate-50" title={row.employeeName ?? ""}>
              {row.employeeName ?? row.employeeCode ?? "-"}
              {row.departmentName ? <span className="font-normal text-slate-500 dark:text-slate-400"> · {row.departmentName}</span> : null}
            </span>
            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
              {row.leaveTypeName ?? "Leave"} · {shortDay(row.startDate)}
              {row.endDate.slice(0, 10) !== row.startDate.slice(0, 10) ? ` – ${shortDay(row.endDate)}` : ""} ·{" "}
              {row.days.toLocaleString("en-US", { maximumFractionDigits: 1 })} d
              {showStatus && row.requiredApprovalLevels > 1 ? ` · level ${row.approvalLevel + 1} of ${row.requiredApprovalLevels}` : ""}
            </span>
          </span>
          {showStatus && row.appliedDate ? (
            <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">{timeAgo(row.appliedDate)}</span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

/** Leave waiting for a decision, who is away today and soon, and the user's own balance. */
export function HrLeaveCard({ state, onRetry, canOpen }: { state: SectionLoad<HrLeave>; onRetry: () => void; canOpen: CanOpen }) {
  return (
    <HomeCard
      title="Leave"
      note="Approvals waiting, who is away, and your own balance."
      icon={CalendarDays}
      iconClassName={ICON.violet}
      action={<OpenLink href={HR_PAGE.leaveCalendar} label="Team calendar" canOpen={canOpen} />}
      className="h-full"
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-64">
        {(l) => (
          <>
            <div className="grid grid-cols-2 gap-2">
              <StatTile
                label="Waiting for you"
                value={formatCount(l.waitingForMe)}
                detail={`${formatCount(l.pending)} pending in all`}
                alert={l.waitingForMe > 0}
                href={HR_PAGE.leaveApprovals}
                canOpen={canOpen}
              />
              <StatTile
                label="On leave today"
                value={formatCount(l.onLeaveToday)}
                detail={`${formatCount(l.upcoming7Days)} starting in 7 days`}
                href={HR_PAGE.leaveCalendar}
                canOpen={canOpen}
              />
            </div>

            <div className="space-y-1">
              <SubHeading action={<OpenLink href={HR_PAGE.leaveApprovals} label="Inbox" canOpen={canOpen} />}>Oldest waiting</SubHeading>
              <LeaveRows rows={l.inbox} empty="No leave waiting for your decision." showStatus />
            </div>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
              <div className="min-w-0 space-y-1">
                <SubHeading>Away today</SubHeading>
                <LeaveRows rows={l.todayList} empty="Nobody is on leave today." />
              </div>
              <div className="min-w-0 space-y-1">
                <SubHeading>Next 7 days</SubHeading>
                <LeaveRows rows={l.upcomingList} empty="No leave starting this week." />
              </div>
            </div>

            {l.byTypeThisMonth.length ? (
              <div className="space-y-1.5">
                <SubHeading>{`Approved this month · ${formatCount(l.approvedThisMonth)} applications`}</SubHeading>
                <BarList
                  rows={l.byTypeThisMonth.map((t) => ({ key: t.name, label: t.name, value: t.count, detail: "d" }))}
                  format={formatCount}
                />
              </div>
            ) : null}

            {l.myEmployeeId ? (
              <div className="space-y-1.5 rounded-lg border border-slate-200/70 p-2.5 dark:border-white/10">
                <SubHeading action={<OpenLink href={HR_PAGE.leaveApply} label="Apply" canOpen={canOpen} />}>Your balance</SubHeading>
                {l.myReturned ? (
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    {plural(l.myReturned, "application")} returned to you for changes.
                  </p>
                ) : null}
                {l.myBalances.length ? (
                  <ul className="space-y-1.5">
                    {l.myBalances.map((b) => {
                      const share = b.entitled > 0 ? Math.min(100, Math.max(0, (b.used / b.entitled) * 100)) : 0
                      return (
                        <li key={b.leaveTypeId} className="min-w-0">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="truncate text-slate-700 dark:text-slate-200">{b.leaveTypeName}</span>
                            <span className="shrink-0 font-medium text-slate-900 tabular-nums dark:text-slate-50">
                              {b.available.toLocaleString("en-US", { maximumFractionDigits: 1 })}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                {" "}
                                left of {b.entitled.toLocaleString("en-US", { maximumFractionDigits: 1 })}
                              </span>
                            </span>
                          </div>
                          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="presentation">
                            <div className="h-full rounded-full bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${share}%` }} />
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    No balance for this year yet{l.myPending ? ` · ${plural(l.myPending, "application")} pending` : ""}.
                  </p>
                )}
              </div>
            ) : null}
          </>
        )}
      </SectionBody>
    </HomeCard>
  )
}

// =================================================================== payroll
const RUN_STEPS: Array<{ status: string; label: string; hint: string }> = [
  { status: "DRAFT", label: "Draft", hint: "to calculate" },
  { status: "PREPARED", label: "Prepared", hint: "to submit" },
  { status: "UNDER_REVIEW", label: "Under review", hint: "to approve" },
  { status: "APPROVED", label: "Approved", hint: "to lock" },
  { status: "LOCKED", label: "Locked", hint: "done" },
]

/** The payroll workflow's runs per step, the latest runs, this month's run and payouts, loans and statutory rules. */
export function HrPayrollCard({ state, onRetry, canOpen }: { state: SectionLoad<HrPayroll>; onRetry: () => void; canOpen: CanOpen }) {
  return (
    <HomeCard
      title="Payroll"
      note="Runs through calculate, review, approve and lock; loans and statutory rules."
      icon={Wallet}
      iconClassName={ICON.amber}
      action={<OpenLink href={HR_PAGE.payrollRuns} label="Payroll runs" canOpen={canOpen} />}
      className="h-full"
    >
      <SectionBody state={state} onRetry={onRetry} skeleton="h-64">
        {(p) => {
          const countOf = (status: string) => p.runsByStatus?.find((s) => s.status === status)?.count ?? 0
          const failed = countOf("FAILED")
          return (
            <>
              {p.runsByStatus ? (
                <div className="space-y-2">
                  <SubHeading>Runs by step, 12 months</SubHeading>
                  <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {RUN_STEPS.map((step, index) => {
                      const count = countOf(step.status)
                      const done = step.status === "LOCKED"
                      const waiting = !done && count > 0
                      return (
                        <li
                          key={step.status}
                          className={cn(
                            "relative min-w-0 rounded-lg border p-2",
                            waiting
                              ? "border-amber-200 bg-amber-50/60 dark:border-amber-400/20 dark:bg-amber-400/5"
                              : "border-slate-200/70 bg-white/70 dark:border-white/10 dark:bg-white/[0.03]",
                          )}
                        >
                          <p className="flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            {done ? (
                              <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" aria-hidden />
                            ) : waiting ? (
                              <Clock3 className="size-3 text-amber-600 dark:text-amber-300" aria-hidden />
                            ) : (
                              <Circle className="size-3" aria-hidden />
                            )}
                            {index + 1}. {step.label}
                          </p>
                          <p className="text-lg font-semibold text-slate-950 tabular-nums dark:text-slate-50">{formatCount(count)}</p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{step.hint}</p>
                        </li>
                      )
                    })}
                  </ol>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {failed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20">
                        <FileWarning className="size-3" aria-hidden />
                        {plural(failed, "failed run")}
                      </span>
                    ) : null}
                    {p.hasRegularRunThisMonth != null ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ring-1",
                          p.hasRegularRunThisMonth
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20"
                            : "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15",
                        )}
                      >
                        {p.hasRegularRunThisMonth ? <CheckCircle2 className="size-3" aria-hidden /> : <CalendarClock className="size-3" aria-hidden />}
                        {p.hasRegularRunThisMonth ? "This month's regular run exists" : "No regular run for this month yet"}
                      </span>
                    ) : null}
                    {p.paidThisMonth?.length ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 ring-1 ring-slate-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15">
                        Paid this month: {p.paidThisMonth.map((a) => `${a.name} ${compactNumber(a.amount)}`).join(" · ")}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {p.recentRuns ? (
                p.recentRuns.length ? (
                  <div className="space-y-1.5">
                    <SubHeading>Latest runs</SubHeading>
                    <MiniTable
                      gridId="hr-home-payroll-runs"
                      columns={[
                        { id: "period", label: "Period", width: 130 },
                        { id: "type", label: "Type", width: 90 },
                        { id: "company", label: "Company", width: 130 },
                        { id: "status", label: "Status", width: 100 },
                        { id: "employees", label: "Employees", width: 80, align: "right" },
                        { id: "net", label: "Net pay", width: 120, align: "right" },
                      ]}
                      rows={p.recentRuns}
                      rowKey={(row) => row.id}
                      cell={(row, column) => {
                        switch (column) {
                          case "period":
                            return `${shortDay(row.periodStart)} – ${shortDay(row.periodEnd)}`
                          case "type":
                            return codeLabel(row.runType)
                          case "company":
                            return row.companyName ?? "-"
                          case "status":
                            return (
                              <span className={cn(row.status === "FAILED" && "font-medium text-red-700 dark:text-red-300")}>
                                {codeLabel(row.status)}
                                {row.failedCount ? ` (${row.failedCount} failed)` : ""}
                              </span>
                            )
                          case "employees":
                            return formatCount(row.employeeCount)
                          default:
                            return `${row.currency} ${formatMoney(row.netAmount)}`
                        }
                      }}
                    />
                  </div>
                ) : (
                  <EmptyNote text="No payroll run yet. Create one on the Payroll runs page." className="min-h-16" />
                )
              ) : null}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {p.activeLoans != null ? (
                  <StatTile
                    label="Active loans"
                    value={formatCount(p.activeLoans)}
                    detail={`${compactNumber(p.loanOutstanding)} outstanding`}
                    href={HR_PAGE.loans}
                    canOpen={canOpen}
                  />
                ) : null}
                {p.installmentsDueThisMonth != null ? (
                  <StatTile
                    label="Installments due"
                    value={formatCount(p.installmentsDueThisMonth)}
                    detail={`${compactNumber(p.installmentsDueAmount)} this month`}
                    href={HR_PAGE.loans}
                    canOpen={canOpen}
                  />
                ) : null}
                {p.activeSalaryAssignments != null ? (
                  <StatTile
                    label="Salaries assigned"
                    value={formatCount(p.activeSalaryAssignments)}
                    detail="In force today"
                    href={HR_PAGE.salaryAssignment}
                    canOpen={canOpen}
                  />
                ) : null}
                {p.rulePacksApproved != null ? (
                  <StatTile
                    label="Statutory rules"
                    value={formatCount(p.rulePacksApproved)}
                    detail={p.rulePacksDraft ? `${formatCount(p.rulePacksDraft)} draft to approve` : "Approved, in force"}
                    alert={(p.rulePacksDraft ?? 0) > 0}
                    href={HR_PAGE.statutoryRules}
                    canOpen={canOpen}
                  />
                ) : null}
              </div>
            </>
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}

// =================================================================== events
const EVENT_LOOK: Record<HrEventType, { label: string; icon: LucideIcon; className: string }> = {
  PROBATION_OVERDUE: { label: "Probation ended, not confirmed", icon: UserRoundCheck, className: ICON.rose },
  PROBATION_END: { label: "Probation ends", icon: UserRoundCheck, className: ICON.amber },
  CONTRACT_END: { label: "Contract ends", icon: Briefcase, className: ICON.amber },
  JOINING: { label: "Joins", icon: LogIn, className: ICON.emerald },
  SEPARATION: { label: "Leaves", icon: LogOut, className: ICON.rose },
  BIRTHDAY: { label: "Birthday", icon: Cake, className: ICON.violet },
  ANNIVERSARY: { label: "Work anniversary", icon: Award, className: ICON.sky },
}

function whenText(daysLeft: number) {
  if (daysLeft === 0) return "Today"
  if (daysLeft === 1) return "Tomorrow"
  if (daysLeft < 0) return `${formatCount(-daysLeft)} d ago`
  return `In ${formatCount(daysLeft)} d`
}

type EventFilter = "all" | "hr" | "celebrations"

/** The next 30 days: probation and contract ends, joinings and separations, plus the next 14 days' birthdays and anniversaries. */
export function HrEventsCard({
  state,
  onRetry,
  canOpen,
  filter,
  onFilter,
}: {
  state: SectionLoad<HrEvent[]>
  onRetry: () => void
  canOpen: CanOpen
  filter: EventFilter
  onFilter: (next: EventFilter) => void
}) {
  return (
    <HomeCard
      title="Coming up"
      note="Probation and contract ends, joinings, birthdays and anniversaries."
      icon={CalendarClock}
      iconClassName={ICON.violet}
      action={<OpenLink href={HR_PAGE.employees} label="Employees" canOpen={canOpen} />}
      className="h-full"
    >
      <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-white/10" role="group" aria-label="Which events">
        {(
          [
            ["all", "All"],
            ["hr", "HR actions"],
            ["celebrations", "Celebrations"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => onFilter(id)}
            className={cn(
              "inline-flex h-6 items-center rounded-md px-2 text-[11px] font-medium text-slate-600 transition dark:text-slate-300",
              filter === id && "bg-slate-900 text-white dark:bg-white dark:text-slate-900",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <SectionBody state={state} onRetry={onRetry} skeleton="h-56">
        {(events) => {
          const celebration = (type: HrEventType) => type === "BIRTHDAY" || type === "ANNIVERSARY"
          const rows = events.filter((e) => (filter === "all" ? true : filter === "celebrations" ? celebration(e.type) : !celebration(e.type)))
          if (!rows.length) return <EmptyNote text="Nothing coming up in the next 30 days." />
          return (
            <ul className="max-h-[26rem] space-y-1 overflow-auto pr-1">
              {rows.map((event, index) => {
                const look = EVENT_LOOK[event.type] ?? EVENT_LOOK.JOINING
                const Icon = look.icon
                return (
                  <li
                    key={`${event.type}-${event.employeeId}-${index}`}
                    className="flex min-w-0 items-center gap-2.5 rounded-lg border border-slate-200/70 bg-white/70 p-2 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg ring-1", look.className)}>
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-50" title={event.employeeName ?? ""}>
                        {event.employeeName ?? "-"}
                        {event.employeeCode ? <span className="font-normal text-slate-500 dark:text-slate-400"> · {event.employeeCode}</span> : null}
                      </span>
                      <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {look.label}
                        {event.type === "ANNIVERSARY" && event.years ? ` · ${plural(event.years, "year")}` : ""}
                        {event.designationName || event.departmentName
                          ? ` · ${[event.designationName, event.departmentName].filter(Boolean).join(", ")}`
                          : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span
                        className={cn(
                          "block text-[11px] font-semibold text-slate-900 dark:text-slate-50",
                          event.daysLeft < 0 && "text-red-700 dark:text-red-300",
                        )}
                      >
                        {whenText(event.daysLeft)}
                      </span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400">{shortDay(event.date)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )
        }}
      </SectionBody>
    </HomeCard>
  )
}
