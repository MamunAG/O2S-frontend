"use client"

import { Badge } from "@/components/ui/badge"
import { HrRecordsSection, type HrDisplayColumn, type HrSectionKind } from "../../shared/hr-records-section"
import { HrRowActions } from "../../shared/hr-row-actions"
import type { StatutoryRuleRecord } from "../../operations/operations.types"

export type StatutoryRuleFilters = { search: string; reviewStatus: string }

function day(value?: string | null) {
  return value ? value.slice(0, 10) : ""
}

function columns(
  onView: (item: StatutoryRuleRecord) => void,
  onNewVersion: (item: StatutoryRuleRecord) => void,
  onApprove: (item: StatutoryRuleRecord) => void,
): HrDisplayColumn<StatutoryRuleRecord>[] {
  return [
    {
      id: "rule",
      header: "Rule pack",
      render: (item) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{item.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {item.code} · v{item.version}
          </p>
        </div>
      ),
    },
    { id: "jurisdiction", header: "Jurisdiction", render: (item) => <Badge variant="outline" className="rounded-full">{item.jurisdiction}</Badge> },
    {
      id: "period",
      header: "Effective period",
      render: (item) => (
        <span className="text-xs">
          {day(item.effectiveFrom)} – {day(item.effectiveTo) || "open ended"}
        </span>
      ),
    },
    {
      id: "source",
      header: "Source",
      render: (item) =>
        item.sourceUrl ? (
          <a className="text-xs text-blue-700 underline dark:text-blue-300" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
            Open legal source
          </a>
        ) : (
          <span className="text-xs">-</span>
        ),
    },
    {
      id: "status",
      header: "Review",
      render: (item) => (
        <Badge variant={item.reviewStatus === "APPROVED" ? "secondary" : "outline"} className="rounded-full">
          {item.reviewStatus}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      render: (item) => (
        <HrRowActions
          actions={[
            { label: "View rule pack", onSelect: () => onView(item) },
            { label: "New version from this", onSelect: () => onNewVersion(item) },
            item.reviewStatus !== "APPROVED" && { label: "Approve and lock", onSelect: () => onApprove(item), separated: true },
          ]}
        />
      ),
    },
  ]
}

export function StatutoryRulesSection({
  kind,
  data,
  loading,
  filters,
  onFilterChange,
  page,
  totalPages,
  limit,
  onPageChange,
  onLimitChange,
  onView,
  onNewVersion,
  onApprove,
}: {
  kind: HrSectionKind
  data: StatutoryRuleRecord[]
  loading: boolean
  filters?: StatutoryRuleFilters
  onFilterChange?: (filters: StatutoryRuleFilters) => void
  page: number
  totalPages: number
  limit?: number
  onPageChange: (page: number) => void
  onLimitChange?: (limit: number) => void
  onView: (item: StatutoryRuleRecord) => void
  onNewVersion: (item: StatutoryRuleRecord) => void
  onApprove: (item: StatutoryRuleRecord) => void
}) {
  const active = kind === "active" && filters && onFilterChange
  return (
    <HrRecordsSection
      kind={kind}
      title={kind === "active" ? undefined : "Awaiting review"}
      description={kind === "active" ? undefined : "খসড়া নিয়ম-প্যাক লেখক ছাড়া অন্য কেউ অনুমোদন করলে লক হয়; নিয়ম-প্যাক মোছা যায় না।"}
      countLabel="drafts"
      data={data}
      loading={loading}
      columns={columns(onView, onNewVersion, onApprove)}
      getRowId={(item) => item.id}
      searchLabel="Search"
      searchPlaceholder="Code, name or jurisdiction"
      search={active ? filters.search : undefined}
      onSearchChange={active ? (search) => onFilterChange({ ...filters, search }) : undefined}
      filterFields={
        active
          ? [
              {
                id: "rule-review",
                label: "Review",
                kind: "select",
                value: filters.reviewStatus,
                placeholder: "All",
                options: [
                  { value: "", label: "All" },
                  { value: "DRAFT", label: "Draft" },
                  { value: "APPROVED", label: "Approved" },
                ],
                onValueChange: (reviewStatus) => onFilterChange({ ...filters, reviewStatus }),
              },
            ]
          : []
      }
      onReset={active ? () => onFilterChange({ search: "", reviewStatus: "" }) : undefined}
      page={page}
      totalPages={totalPages}
      pageSize={limit}
      onPageChange={onPageChange}
      onPageSizeChange={onLimitChange}
      emptyMessage={kind === "active" ? "No statutory rule packs match the filters." : "No rule packs are awaiting review."}
    />
  )
}
