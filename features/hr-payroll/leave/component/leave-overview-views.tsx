"use client"

import Link from "@/components/app-link"
import { CheckCircle2, Clock3, Loader2, Plus } from "lucide-react"

import { AppDataFilterForm, type AppDataFilterField } from "@/components/app-data-filter-form"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

import type { LeaveBalanceRecord, LeaveDashboard, LeaveRequestRecord } from "../../operations/operations.types"
import { day, employeeOf, quantity, statusLabel, statusVariant } from "../leave.types"

const CARD_CLASS = "gap-0 py-0"
const CARD_HEADER_CLASS = "px-4 pt-3 pb-2"
const CARD_BODY_CLASS = "px-4 pb-3"

function Loading() {
  return (
    <Card className={CARD_CLASS}>
      <CardContent className="flex min-h-48 items-center justify-center">
        <Loader2 className="size-5 animate-spin" />
      </CardContent>
    </Card>
  )
}

/** One card per leave type: what is left, used and waiting for approval. */
export function LeaveBalanceCards({ balances, detailed }: { balances: LeaveBalanceRecord[]; detailed?: boolean }) {
  if (!balances.length)
    return (
      <Card className={CARD_CLASS}>
        <CardContent className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">No leave balances yet.</CardContent>
      </Card>
    )
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {balances.map((balance) => (
        <Card key={balance.id || balance.leaveTypeId} className={CARD_CLASS}>
          <CardHeader className={CARD_HEADER_CLASS}>
            <CardTitle className="text-sm">{balance.leaveTypeName ?? "Leave"}</CardTitle>
            <CardDescription className="text-[11px]">{balance.periodYear || ""}</CardDescription>
          </CardHeader>
          <CardContent className={CARD_BODY_CLASS}>
            <p className="text-2xl font-semibold">
              {quantity(balance.available)} <span className="text-xs font-normal text-slate-500">available</span>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {detailed ? (
                <>
                  <span>Opening {quantity(balance.opening)}</span>
                  <span>Accrued {quantity(balance.accrued)}</span>
                  <span>Adjusted {quantity(balance.adjusted)}</span>
                  <span>Carried {quantity(balance.carriedForward)}</span>
                  <span>Encashed {quantity(balance.encashed)}</span>
                  <span>Expired {quantity(balance.expired)}</span>
                </>
              ) : null}
              <span>Used {quantity(balance.used)}</span>
              <span>Pending {quantity(balance.pending)}</span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function LeaveDashboardView({
  dashboard,
  loading,
  onApply,
  onOpenApplications,
  onView,
}: {
  dashboard: LeaveDashboard | null
  loading: boolean
  onApply: () => void
  onOpenApplications: () => void
  onView: (record: LeaveRequestRecord) => void
}) {
  if (loading && !dashboard) return <Loading />
  const recent = dashboard?.recentApplications ?? []
  const returned = dashboard?.returned ?? []
  const upcoming = dashboard?.upcomingLeave ?? []
  return (
    <div className="space-y-4">
      <LeaveBalanceCards balances={dashboard?.balances ?? []} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className={`${CARD_CLASS} lg:col-span-2`}>
          <CardHeader className={CARD_HEADER_CLASS}>
            <CardTitle className="text-sm">Recent applications</CardTitle>
          </CardHeader>
          <CardContent className={`${CARD_BODY_CLASS} space-y-2`}>
            {recent.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onView(item)}
                className="flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border p-2.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {item.applicationNumber ?? "Leave application"} · {item.leaveTypeName ?? ""}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {day(item.startDate)} – {day(item.endDate)} · {quantity(item.days)} day(s)
                  </p>
                </div>
                <Badge variant={statusVariant(item.status)} className="shrink-0 rounded-full text-[11px]">
                  {statusLabel(item.status)}
                </Badge>
              </button>
            ))}
            {!recent.length ? <p className="py-6 text-center text-xs text-slate-500">You have not submitted any leave applications.</p> : null}
            <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={onOpenApplications}>
              View all applications
            </Button>
          </CardContent>
        </Card>
        <Card className={CARD_CLASS}>
          <CardHeader className={CARD_HEADER_CLASS}>
            <CardTitle className="text-sm">Quick actions</CardTitle>
          </CardHeader>
          <CardContent className={`${CARD_BODY_CLASS} space-y-2.5`}>
            <Button type="button" size="sm" className="w-full rounded-xl" onClick={onApply}>
              <Plus />
              Apply leave
            </Button>
            {returned.length ? (
              <Alert>
                <Clock3 />
                <AlertDescription className="text-xs">{returned.length} returned application(s) need your changes.</AlertDescription>
              </Alert>
            ) : (
              <Alert>
                <CheckCircle2 />
                <AlertDescription className="text-xs">No applications are waiting for you.</AlertDescription>
              </Alert>
            )}
            {upcoming.length ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Next approved leave: {day(upcoming[0]?.startDate)} ({upcoming[0]?.leaveTypeName ?? ""})
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/** Approved and pending leave of a month as cards; the filters apply at once (R1a). */
export function LeaveCalendarView({
  records,
  loading,
  filterFields,
  onReset,
  onView,
}: {
  records: LeaveRequestRecord[]
  loading: boolean
  filterFields: AppDataFilterField[]
  onReset: () => void
  onView: (record: LeaveRequestRecord) => void
}) {
  return (
    <Card className={CARD_CLASS}>
      <AppDataFilterForm fields={filterFields} onReset={onReset} />
      <CardContent className="border-t px-3 py-3">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : records.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {records.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onView(item)}
                className="min-w-0 rounded-xl border p-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 font-medium break-words">{employeeOf(item)}</p>
                  <Badge variant={item.status === "APPROVED" ? "secondary" : "outline"} className="shrink-0 rounded-full text-[11px]">
                    {statusLabel(item.status)}
                  </Badge>
                </div>
                <p className="mt-1.5">
                  {day(item.startDate)} – {day(item.endDate)}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {item.leaveTypeName ?? ""} · {quantity(item.days)} day(s)
                </p>
              </button>
            ))}
          </div>
        ) : (
          <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">No leave in this month.</p>
        )}
      </CardContent>
    </Card>
  )
}

const CONFIGURATION_LINKS = [
  { title: "Leave types", description: "প্রাপ্য দিন, অর্ধদিবস, জমা রাখা, কাগজ লাগবে কি না।", href: "/hr-payroll/leave/leave-type" },
  { title: "Holiday calendar", description: "সরকারি ছুটি আর সাপ্তাহিক ছুটির দিন।", href: "/hr-payroll/core/holiday-calendar" },
  { title: "Leave policies", description: "তারিখভিত্তিক নীতি আর ছুটির ধরন অনুযায়ী নিয়ম।", href: "/hr-payroll/leave/policies" },
  { title: "Policy assignments", description: "কোন কর্মীর ওপর কোন নীতি, কবে থেকে।", href: "/hr-payroll/leave/policy-assignments" },
  { title: "Approval workflows", description: "অনুমোদনের ধাপ আর কে অনুমোদন দেবেন।", href: "/hr-payroll/leave/workflows" },
  { title: "Workflow assignments", description: "প্রতিষ্ঠান থেকে কর্মী পর্যন্ত কোন ওয়ার্কফ্লো খাটবে।", href: "/hr-payroll/leave/workflow-assignments" },
]

export function LeaveConfigurationView() {
  return (
    <div className="space-y-3">
      <p className="rounded-xl border bg-slate-50/70 px-3 py-2 text-xs text-slate-600 dark:bg-white/[0.03] dark:text-slate-300">
        ওয়ার্কফ্লো খোঁজার ক্রম: কর্মী &gt; পদবি &gt; সেকশন &gt; বিভাগ &gt; কোম্পানি &gt; প্রতিষ্ঠান।
      </p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {CONFIGURATION_LINKS.map((item) => (
          <Card key={item.title} className={CARD_CLASS}>
            <CardHeader className={CARD_HEADER_CLASS}>
              <CardTitle className="text-sm">{item.title}</CardTitle>
              <CardDescription className="text-xs">{item.description}</CardDescription>
            </CardHeader>
            <CardContent className={CARD_BODY_CLASS}>
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link href={item.href}>Open</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
