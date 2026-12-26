"use client"

import { Badge } from "@/components/ui/badge"
import type { HrPaginationMeta } from "../../shared/hr.types"
import { HrRecordsSection, type HrDisplayColumn } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import { setupCompanyColumn } from "../../shared/hr-setup-company"
import type { ShiftRecord } from "../../operations/operations.types"
import { shiftTime, shiftTime12Hour, type ShiftFilters } from "../shift.types"

export function shiftColumns(): HrDisplayColumn<ShiftRecord>[] {
  return [
    {
      id: "shift",
      header: "Shift",
      render: (item) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{item.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{item.code}</p>
        </div>
      ),
    },
    setupCompanyColumn<ShiftRecord>(),
    {
      id: "hours",
      header: "Hours",
      render: (item) => (
        <div className="min-w-0">
          <p className="text-xs">
            {shiftTime(item.startTime)} – {shiftTime(item.endTime)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {shiftTime12Hour(item.startTime)} – {shiftTime12Hour(item.endTime)}
          </p>
        </div>
      ),
    },
    { id: "break", header: "Break", render: (item) => <span className="text-xs">{item.breakMinutes} min</span> },
    {
      id: "grace",
      header: "Grace",
      render: (item) => (
        <span className="text-xs">
          In {item.graceInMinutes} / Out {item.graceOutMinutes} min
        </span>
      ),
    },
  ]
}

export function ActiveShiftsSection({
  data,
  meta,
  loading,
  page,
  limit,
  filters,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
}: {
  data: ShiftRecord[]
  meta: HrPaginationMeta | null
  loading: boolean
  page: number
  limit: number
  filters: ShiftFilters
  onFilterChange: (filters: ShiftFilters) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  onEdit: (record: ShiftRecord) => void
  onDelete: (record: ShiftRecord) => void
}) {
  const columns: HrDisplayColumn<ShiftRecord>[] = [
    ...shiftColumns(),
    {
      id: "status",
      header: "Status",
      render: (item) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant={item.isActive ? "secondary" : "outline"} className="rounded-full">
            {item.isActive ? "Active" : "Inactive"}
          </Badge>
          {item.isOvernight ? <Badge variant="outline" className="rounded-full">Overnight</Badge> : null}
          {item.isFlexible ? <Badge variant="outline" className="rounded-full">Flexible</Badge> : null}
        </div>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      render: (item) => (
        <HrRowActions
          actions={[
            { label: "Edit shift", onSelect: () => onEdit(item) },
            { label: "Delete shift", onSelect: () => onDelete(item), destructive: true, separated: true },
          ]}
        />
      ),
    },
  ]
  return (
    <HrRecordsSection
      kind="active"
      data={data}
      loading={loading}
      columns={columns}
      getRowId={(item) => item.id}
      searchLabel="Name"
      searchPlaceholder="Search shift name"
      search={filters.name}
      onSearchChange={(name) => onFilterChange({ ...filters, name })}
      filterFields={[
        {
          id: "shift-code",
          label: "Code",
          kind: "text",
          value: filters.code,
          placeholder: "Search code",
          onValueChange: (code) => onFilterChange({ ...filters, code }),
        },
        {
          id: "shift-status",
          label: "Status",
          kind: "select",
          value: filters.isActive,
          placeholder: "All",
          options: [
            { value: "", label: "All" },
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ],
          onValueChange: (isActive) => onFilterChange({ ...filters, isActive }),
        },
      ]}
      onReset={() => onFilterChange({ code: "", name: "", isActive: "" })}
      page={page}
      totalPages={meta?.totalPages ?? 1}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage="No shifts match the current filters."
    />
  )
}
