"use client"

import { useMemo } from "react"

import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import type { AppDataFilterField } from "@/components/app-data-filter-form"
import { AppDatePicker } from "@/components/app-date-picker"
import { Badge } from "@/components/ui/badge"

import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import {
  APPROVAL_STATUSES,
  DAY_STATUSES,
  EMPTY_ATTENDANCE_FILTERS,
  correctionSummary,
  canRequestOvertime,
  day,
  employeeOf,
  label,
  minutes,
  statusVariant,
  time,
  type AttendanceCorrectionRecord,
  type AttendanceDayRecord,
  type AttendanceFilters,
  type AttendancePunchRecord,
  type AttendanceView,
  type DeviceKeyRecord,
  type OvertimeRecord,
} from "../attendance.types"

type ListProps = {
  loading: boolean
  page: number
  totalPages: number
  limit: number
  onPageChange: (page: number) => void
  onLimitChange: (size: number) => void
}

type FilterProps = {
  filters: AttendanceFilters
  employeeFilter: AppComboboxOption | null
  loadEmployees: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  /** A changed filter; `employee` only when the employee combobox changed. */
  onFilterChange: (next: AttendanceFilters, employee?: AppComboboxOption | null) => void
}

const small = (text: string) => <span className="text-xs">{text}</span>

function StatusBadge({ status }: { status?: string | null }) {
  return (
    <Badge variant={statusVariant(status)} className="rounded-full text-[11px]">
      {label(status)}
    </Badge>
  )
}

/** The filters a view reads (R3: only AttendanceParams), in one place for every list. */
function filterFieldsFor(view: AttendanceView, { filters, employeeFilter, loadEmployees, onFilterChange }: FilterProps) {
  const set = (patch: Partial<AttendanceFilters>) => onFilterChange({ ...filters, ...patch })
  const fields: AppDataFilterField[] = [
    {
      id: "attendance-employee",
      label: "Employee",
      kind: "custom",
      control: (
        <AppCombobox
          value={employeeFilter}
          onValueChange={(employee) => onFilterChange({ ...filters, employeeId: employee?.value ?? "" }, employee)}
          loadItems={loadEmployees}
          placeholder="All employees"
          showClear
          inputClassName="h-7 text-xs"
        />
      ),
    },
  ]
  if (view !== "corrections") {
    fields.push(
      {
        id: "attendance-from",
        label: "From",
        kind: "custom",
        control: (
          <AppDatePicker
            value={filters.fromDate}
            max={filters.toDate || undefined}
            onValueChange={(value) => set({ fromDate: value })}
            className="h-7 w-full text-xs"
          />
        ),
      },
      {
        id: "attendance-to",
        label: "To",
        kind: "custom",
        control: (
          <AppDatePicker
            value={filters.toDate}
            min={filters.fromDate || undefined}
            onValueChange={(value) => set({ toDate: value })}
            className="h-7 w-full text-xs"
          />
        ),
      },
    )
  }
  if (view !== "punches") {
    const statuses = view === "days" ? DAY_STATUSES : APPROVAL_STATUSES
    fields.push({
      id: "attendance-status",
      label: "Status",
      kind: "select",
      value: filters.status || "ALL",
      options: [{ value: "ALL", label: "All statuses" }, ...statuses.map((value) => ({ value, label: label(value) }))],
      onValueChange: (value) => set({ status: value === "ALL" ? "" : value }),
    })
  }
  if (view === "days") {
    fields.push({
      id: "attendance-finalized",
      label: "Finalized",
      kind: "select",
      value: filters.isFinalized || "ALL",
      options: [
        { value: "ALL", label: "All days" },
        { value: "true", label: "Finalized" },
        { value: "false", label: "Open" },
      ],
      onValueChange: (value) => set({ isFinalized: value === "ALL" ? "" : value }),
    })
  }
  return fields
}

/** Attendance days: the page's main list (R15). */
export function AttendanceDaysSection({
  data,
  onCorrection,
  onOvertime,
  ...props
}: ListProps &
  FilterProps & {
    data: AttendanceDayRecord[]
    onCorrection: (record: AttendanceDayRecord) => void
    onOvertime: (record: AttendanceDayRecord) => void
  }) {
  const columns = useMemo<HrDisplayColumn<AttendanceDayRecord>[]>(
    () => [
      { id: "employee", header: "Employee", render: (item) => <span className="text-xs font-medium">{employeeOf(item)}</span> },
      {
        id: "date",
        header: "Work date",
        render: (item) => (
          <div className="text-xs">
            <p>{day(item.workDate)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.shiftCode ? `Shift ${item.shiftCode}` : "No shift"}</p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        render: (item) => (
          <div className="space-y-0.5">
            <StatusBadge status={item.status} />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {item.isFinalized ? "Finalized" : "Open"}
              {item.leaveDays > 0 && item.leaveDays < 1 ? ` · ${Number(item.leaveDays.toFixed(2))} day on leave` : ""}
            </p>
          </div>
        ),
      },
      {
        id: "times",
        header: "In / out",
        render: (item) => (
          <div className="text-xs">
            <p>{time(item.firstIn)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{time(item.lastOut)}</p>
          </div>
        ),
      },
      {
        id: "minutes",
        header: "Worked",
        render: (item) => (
          <div className="text-xs">
            <p>{minutes(item.workedMinutes)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Late {minutes(item.lateMinutes)} · early {minutes(item.earlyExitMinutes)}
            </p>
          </div>
        ),
      },
      {
        id: "overtime",
        header: "Overtime",
        render: (item) => (
          <div className="text-xs">
            <p>{minutes(item.overtimeMinutes)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Approved {minutes(item.approvedOvertimeMinutes)}</p>
          </div>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        render: (item) => (
          <HrRowActions
            actions={[
              item.isFinalized && { label: "Request correction", onSelect: () => onCorrection(item) },
              canRequestOvertime(item) && { label: "Request overtime", onSelect: () => onOvertime(item) },
            ]}
          />
        ),
      },
    ],
    [onCorrection, onOvertime],
  )
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={props.loading}
      columns={columns}
      getRowId={(item) => item.id}
      filterFields={filterFieldsFor("days", props)}
      onReset={() => props.onFilterChange(EMPTY_ATTENDANCE_FILTERS, null)}
      page={props.page}
      totalPages={props.totalPages}
      pageSize={props.limit}
      onPageChange={props.onPageChange}
      onPageSizeChange={props.onLimitChange}
      emptyMessage="No attendance days match these filters. Derive attendance to work days out from the punches."
    />
  )
}

/** Punches: typed in by hand, pushed by a device or pulled from a vendor API. */
export function AttendancePunchesSection({ data, ...props }: ListProps & FilterProps & { data: AttendancePunchRecord[] }) {
  const columns = useMemo<HrDisplayColumn<AttendancePunchRecord>[]>(
    () => [
      { id: "employee", header: "Employee", render: (item) => <span className="text-xs font-medium">{employeeOf(item)}</span> },
      { id: "punchedAt", header: "Punched at", render: (item) => small(time(item.punchedAt)) },
      { id: "direction", header: "Direction", render: (item) => <StatusBadge status={item.direction} /> },
      {
        id: "source",
        header: "Source",
        render: (item) => (
          <div className="text-xs">
            <p className="break-all">{item.source}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.deviceIdentifier || "No device"}</p>
          </div>
        ),
      },
      { id: "event", header: "Event ID", render: (item) => <code className="text-[11px] break-all">{item.externalEventId}</code> },
    ],
    [],
  )
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={props.loading}
      columns={columns}
      getRowId={(item) => item.id}
      search={props.filters.source}
      searchLabel="Source"
      searchPlaceholder="Exact source, e.g. GATE_1"
      onSearchChange={(source) => props.onFilterChange({ ...props.filters, source })}
      filterFields={filterFieldsFor("punches", props)}
      onReset={() => props.onFilterChange(EMPTY_ATTENDANCE_FILTERS, null)}
      page={props.page}
      totalPages={props.totalPages}
      pageSize={props.limit}
      onPageChange={props.onPageChange}
      onPageSizeChange={props.onLimitChange}
      emptyMessage="No punches match these filters."
    />
  )
}

/** Corrections of finalized days, decided by someone other than the requester. */
export function AttendanceCorrectionsSection({
  data,
  onDecide,
  ...props
}: ListProps & FilterProps & { data: AttendanceCorrectionRecord[]; onDecide: (record: AttendanceCorrectionRecord) => void }) {
  const columns = useMemo<HrDisplayColumn<AttendanceCorrectionRecord>[]>(
    () => [
      {
        id: "employee",
        header: "Employee",
        render: (item) => (
          <div className="text-xs">
            <p className="font-medium">{item.employeeName || "-"}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{day(item.workDate)}</p>
          </div>
        ),
      },
      { id: "values", header: "Requested change", render: (item) => <span className="text-xs break-words">{correctionSummary(item.requestedValues)}</span> },
      { id: "reason", header: "Reason", render: (item) => <span className="text-xs break-words">{item.reason}</span> },
      { id: "status", header: "Status", render: (item) => <Decision status={item.status} by={item.decidedByName} comment={item.decisionComment} /> },
      {
        id: "actions",
        header: "Actions",
        render: (item) => (
          <HrRowActions actions={[item.status === "PENDING" && { label: "Approve or reject", onSelect: () => onDecide(item) }]} />
        ),
      },
    ],
    [onDecide],
  )
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={props.loading}
      columns={columns}
      getRowId={(item) => item.id}
      filterFields={filterFieldsFor("corrections", props)}
      onReset={() => props.onFilterChange(EMPTY_ATTENDANCE_FILTERS, null)}
      page={props.page}
      totalPages={props.totalPages}
      pageSize={props.limit}
      onPageChange={props.onPageChange}
      onPageSizeChange={props.onLimitChange}
      emptyMessage="No corrections match these filters. Request one from a finalized attendance day."
    />
  )
}

/** Overtime requests: payroll pays the approved minutes only. */
export function AttendanceOvertimeSection({
  data,
  onDecide,
  ...props
}: ListProps & FilterProps & { data: OvertimeRecord[]; onDecide: (record: OvertimeRecord) => void }) {
  const columns = useMemo<HrDisplayColumn<OvertimeRecord>[]>(
    () => [
      {
        id: "employee",
        header: "Employee",
        render: (item) => (
          <div className="text-xs">
            <p className="font-medium">{employeeOf(item)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{day(item.workDate)}</p>
          </div>
        ),
      },
      {
        id: "minutes",
        header: "Requested / approved",
        render: (item) => (
          <div className="text-xs">
            <p>{minutes(item.requestedMinutes)}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {item.approvedMinutes != null ? `Approved ${minutes(item.approvedMinutes)}` : "Not approved yet"}
            </p>
          </div>
        ),
      },
      { id: "reason", header: "Reason", render: (item) => <span className="text-xs break-words">{item.reason || "-"}</span> },
      { id: "status", header: "Status", render: (item) => <Decision status={item.status} by={item.decidedByName} comment={item.decisionComment} /> },
      {
        id: "actions",
        header: "Actions",
        render: (item) => (
          <HrRowActions actions={[item.status === "PENDING" && { label: "Approve or reject", onSelect: () => onDecide(item) }]} />
        ),
      },
    ],
    [onDecide],
  )
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={props.loading}
      columns={columns}
      getRowId={(item) => item.id}
      filterFields={filterFieldsFor("overtime", props)}
      onReset={() => props.onFilterChange(EMPTY_ATTENDANCE_FILTERS, null)}
      page={props.page}
      totalPages={props.totalPages}
      pageSize={props.limit}
      onPageChange={props.onPageChange}
      onPageSizeChange={props.onLimitChange}
      emptyMessage="No overtime requests match these filters. Request the worked-out overtime to have it approved and paid."
    />
  )
}

/** The keys devices push punches with (only the prefix is stored readable; a revoked key stays listed). */
export function DeviceKeysSection({ data, onRevoke, ...props }: ListProps & { data: DeviceKeyRecord[]; onRevoke: (record: DeviceKeyRecord) => void }) {
  const columns = useMemo<HrDisplayColumn<DeviceKeyRecord>[]>(
    () => [
      {
        id: "source",
        header: "Source",
        render: (item) => (
          <div className="text-xs">
            <p className="font-medium break-all">{item.source}</p>
            <code className="text-[11px] text-slate-500 dark:text-slate-400">{item.keyPrefix}…</code>
          </div>
        ),
      },
      { id: "company", header: "Company", render: (item) => small(item.companyName || "Any company") },
      { id: "ips", header: "Allowed IPs", render: (item) => small(item.allowedIps.length ? item.allowedIps.join(", ") : "Any address") },
      { id: "lastUsed", header: "Last used", render: (item) => small(item.lastUsedDate ? time(item.lastUsedDate) : "Never") },
      {
        id: "status",
        header: "Status",
        render: (item) => (
          <div className="space-y-0.5">
            <Badge variant={item.revokedDate ? "destructive" : "secondary"} className="rounded-full text-[11px]">
              {item.revokedDate ? "Revoked" : "Active"}
            </Badge>
            {item.revokedDate ? <p className="text-[11px] text-slate-500 dark:text-slate-400">{time(item.revokedDate)}</p> : null}
          </div>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        render: (item) => (
          <HrRowActions actions={[!item.revokedDate && { label: "Revoke key", onSelect: () => onRevoke(item), destructive: true }]} />
        ),
      },
    ],
    [onRevoke],
  )
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={props.loading}
      columns={columns}
      getRowId={(item) => item.id}
      page={props.page}
      totalPages={props.totalPages}
      pageSize={props.limit}
      onPageChange={props.onPageChange}
      onPageSizeChange={props.onLimitChange}
      emptyMessage="No device keys yet. Create one for each attendance device or middleware."
    />
  )
}

function Decision({ status, by, comment }: { status?: string | null; by?: string | null; comment?: string | null }) {
  return (
    <div className="space-y-0.5 text-xs">
      <StatusBadge status={status} />
      {by ? <p className="text-[11px] text-slate-500 dark:text-slate-400">by {by}</p> : null}
      {comment ? <p className="text-[11px] break-words text-slate-500 dark:text-slate-400">{comment}</p> : null}
    </div>
  )
}
