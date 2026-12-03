"use client"

import { useState } from "react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"

import type { EmployeeFilterValues } from "../employee.types"

export type EmployeeOptionLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

type LookupKey = "factoryId" | "designationId" | "departmentId"

const ALL_VALUE = "__all__"
const COMBOBOX_INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"

/**
 * The Employee lists' filter row (active and deleted): every filter is an `EmployeeParams` property. Text applies once
 * typing pauses, a select or a picker at once; Reset clears them all.
 */
export function EmployeeFilters({
  idPrefix,
  filters,
  loadFactoryOptions,
  loadDesignationOptions,
  loadDepartmentOptions,
  onFilterChange,
  onReset,
}: {
  idPrefix: string
  filters: EmployeeFilterValues
  loadFactoryOptions: EmployeeOptionLoader
  loadDesignationOptions: EmployeeOptionLoader
  loadDepartmentOptions: EmployeeOptionLoader
  onFilterChange: (next: EmployeeFilterValues) => void
  onReset: () => void
}) {
  const [picked, setPicked] = useState<Record<LookupKey, AppComboboxOption | null>>({
    factoryId: null,
    designationId: null,
    departmentId: null,
  })

  // A picked option shows only while it is the one filtered by, so Reset and an organization switch clear it too.
  function lookup(key: LookupKey, label: string, placeholder: string, loadItems: EmployeeOptionLoader, noun: string) {
    const id = `${idPrefix}${key}`
    const value = picked[key]?.value === filters[key] ? picked[key] : null
    return {
      id,
      label,
      kind: "custom" as const,
      control: (
        <AppCombobox
          value={value}
          onValueChange={(option) => {
            setPicked((current) => ({ ...current, [key]: option }))
            onFilterChange({ ...filters, [key]: option?.value ?? "" })
          }}
          loadItems={loadItems}
          initialLimit={10}
          searchLimit={10}
          inputProps={{ id }}
          placeholder={placeholder}
          loadingMessage={`Loading ${noun}...`}
          emptyMessage={`No ${noun} match your search.`}
          showClear={Boolean(filters[key])}
          inputClassName={COMBOBOX_INPUT_CLASS}
          contentClassName="rounded-lg"
        />
      ),
    }
  }

  return (
    <AppDataFilterForm
      fields={[
        {
          id: `${idPrefix}employeeCode`,
          label: "Employee code",
          kind: "text",
          value: filters.employeeCode,
          placeholder: "Input employee code",
          onValueChange: (employeeCode) => onFilterChange({ ...filters, employeeCode }),
        },
        {
          id: `${idPrefix}employeeName`,
          label: "Employee name",
          kind: "text",
          value: filters.employeeName,
          placeholder: "Input employee name",
          onValueChange: (employeeName) => onFilterChange({ ...filters, employeeName }),
        },
        lookup("factoryId", "Factory", "All factories", loadFactoryOptions, "factories"),
        lookup("designationId", "Designation", "All designations", loadDesignationOptions, "designations"),
        lookup("departmentId", "Department", "All departments", loadDepartmentOptions, "departments"),
        {
          id: `${idPrefix}gender`,
          label: "Gender",
          kind: "select",
          value: filters.gender || ALL_VALUE,
          placeholder: "All genders",
          options: [
            { value: ALL_VALUE, label: "All genders" },
            { value: "Male", label: "Male" },
            { value: "Female", label: "Female" },
            { value: "Others", label: "Others" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, gender: value === ALL_VALUE ? "" : value }),
        },
        {
          id: `${idPrefix}isActive`,
          label: "Status",
          kind: "select",
          value: filters.isActive || ALL_VALUE,
          placeholder: "All statuses",
          options: [
            { value: ALL_VALUE, label: "All statuses" },
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ],
          onValueChange: (value) => onFilterChange({ ...filters, isActive: value === ALL_VALUE ? "" : value }),
        },
      ]}
      debounceMs={FILTER_DEBOUNCE_MS}
      onReset={onReset}
    />
  )
}
