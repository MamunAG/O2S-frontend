"use client"

import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"

import { APPROVAL_STATUSES, AUDIT_TYPES, COMPLIANCE_STATUSES, type VendorProfileFilterValues } from "../vendor-profile.types"

type SelectKey = "approvalStatus" | "auditType" | "complianceStatus"

// A select needs a non-empty value for "all".
const ALL = "__all__"

/**
 * The Vendor Profiles' filter row (active and deleted): every filter is a `VendorProfileParams` property. Text applies once
 * typing pauses, a select at once; Reset clears them all.
 */
export function VendorProfileFilters({
  idPrefix,
  filters,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: VendorProfileFilterValues
  onFilterChange: (next: VendorProfileFilterValues) => void
  onReset: () => void
}) {
  function select(key: SelectKey, label: string, allLabel: string, options: { value: string; label: string }[]) {
    return {
      id: `${idPrefix}${key}`,
      label,
      kind: "select" as const,
      value: filters[key] || ALL,
      placeholder: allLabel,
      options: [{ value: ALL, label: allLabel }, ...options],
      onValueChange: (value: string) => onFilterChange({ ...filters, [key]: value === ALL ? "" : value }),
    }
  }

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}supplierName`,
          label: "Vendor",
          kind: "text" as const,
          value: filters.supplierName,
          placeholder: "Supplier name or code",
          onValueChange: (value: string) => onFilterChange({ ...filters, supplierName: value }),
        },
        {
          id: `${idPrefix}productCategory`,
          label: "Product Category",
          kind: "text" as const,
          value: filters.productCategory,
          placeholder: "Knit, Denim ...",
          onValueChange: (value: string) => onFilterChange({ ...filters, productCategory: value }),
        },
        select("approvalStatus", "Approval", "All approvals", APPROVAL_STATUSES),
        select("auditType", "Audit", "Any audit", AUDIT_TYPES),
        select("complianceStatus", "Compliance", "Any compliance", COMPLIANCE_STATUSES),
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
