"use client"

import type { HrDisplayColumn } from "../shared/hr-records-section"
import { HrMasterDataPage, identityColumn, isRecordActive, settingText, StatusBadge } from "../shared/hr-master-data-page"
import { setupCompanyColumn } from "../shared/hr-setup-company"
import { useHrWorkspace } from "../shared/use-hr-workspace"
import { MasterDataForm, WEEKDAYS } from "./master-data-form"
import type { HolidayRow, MasterDataConfig, MasterDataField, MasterDataFormValues, MasterDataRecord } from "./master-data.types"

// One page per HR core master (employment types, grades, pay groups, work locations, holiday calendars, separation
// reasons), built on the shared HR master-data page (R1–R34): the config gives the columns and the form fields.

function cellText(field: MasterDataField, record: MasterDataRecord) {
  const value = record.settings[field.key]
  switch (field.kind) {
    case "boolean":
      return value ? "Yes" : "No"
    case "select":
      return field.options?.find((option) => option.value === value)?.label ?? settingText(value)
    case "company":
      return settingText(record.settings.companyName) || (value ? "Company set" : "")
    case "weekday-multi":
      return Array.isArray(value) ? value.map((day) => WEEKDAYS[Number(day)] ?? day).join(", ") : ""
    case "holidays":
      return `${Array.isArray(value) ? value.length : 0} day(s)`
    default:
      return settingText(value)
  }
}

function columnsFor(config: MasterDataConfig): HrDisplayColumn<MasterDataRecord>[] {
  const settingColumns = config.columns.flatMap((key) => {
    const field = config.fields.find((item) => item.key === key)
    if (!field) return []
    return [{ id: key, header: field.label, render: (row: MasterDataRecord) => <span className="text-xs">{cellText(field, row) || "-"}</span> }]
  })
  return [
    identityColumn(config.singular.replace(/^./, (first) => first.toUpperCase())),
    ...(config.companyOwned ? [setupCompanyColumn<MasterDataRecord>()] : []),
    ...(config.showNameBn ? [{ id: "nameBn", header: "Name (Bangla)", render: (row: MasterDataRecord) => <span className="text-xs">{row.nameBn || "-"}</span> }] : []),
    ...(config.hasSortOrder ? [{ id: "sortOrder", header: "Sorting No.", render: (row: MasterDataRecord) => <span className="text-xs tabular-nums">{row.sortOrder ?? 0}</span> }] : []),
    ...settingColumns,
    { id: "status", header: "Status", render: (row) => <StatusBadge active={isRecordActive(row)} /> },
  ]
}

function emptyValuesFor(config: MasterDataConfig): MasterDataFormValues {
  const settings: Record<string, unknown> = {}
  for (const field of config.fields) {
    if (field.defaultValue !== undefined) settings[field.key] = field.defaultValue
  }
  return { code: "", name: "", nameBn: "", isActive: true, sortOrder: 0, settings }
}

function validateFor(config: MasterDataConfig) {
  return (values: MasterDataFormValues) => {
    if (config.codeIsVariable && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(values.code.trim())) {
      return "Code can have only letters, digits and _, and cannot start with a digit."
    }
    const sortOrder = values.sortOrder ?? 0
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) return "Sorting number must be a whole number between 0 and 9999."
    for (const field of config.fields) {
      const value = values.settings[field.key]
      if (field.required && (value == null || value === "")) return `${field.label} is required.`
      if (field.kind === "number" && value != null && value !== "") {
        const number = Number(value)
        if (Number.isNaN(number)) return `${field.label} must be a number.`
        if (field.min != null && number < field.min) return `${field.label} must be at least ${field.min}.`
        if (field.max != null && number > field.max) return `${field.label} must be at most ${field.max}.`
      }
      if (field.kind === "holidays" && Array.isArray(value)) {
        const rows = value as HolidayRow[]
        const year = Number(values.settings.year)
        const seen = new Set<string>()
        for (const [index, row] of rows.entries()) {
          if (!row.date || !row.name?.trim()) return `Holiday ${index + 1} needs a date and a name.`
          if (year && !row.date.startsWith(`${year}-`)) return `Holiday ${index + 1} (${row.date}) is not in ${year}.`
          if (seen.has(row.date)) return `${row.date} is listed twice.`
          seen.add(row.date)
        }
      }
    }
    return null
  }
}

export function MasterDataWorkspace({ apiUrl, config }: { apiUrl: string; config: MasterDataConfig }) {
  const { organizationId } = useHrWorkspace(apiUrl)
  const label = config.singular
  return (
    <HrMasterDataPage
      apiUrl={apiUrl}
      eyebrow="HR & Payroll · Core"
      apiPath={config.apiPath}
      label={label}
      plural={config.plural}
      title={config.title}
      description={config.description}
      createLabel={`New ${label}`}
      emptyValues={emptyValuesFor(config)}
      columns={columnsFor(config)}
      nameLabel={label.replace(/^./, (first) => first.toUpperCase())}
      deletedNote={config.deletedNote}
      validate={validateFor(config)}
      companyOwned={config.companyOwned}
      hasFile
      renderForm={(form) => <MasterDataForm form={form} config={config} apiUrl={apiUrl} organizationId={organizationId} />}
    />
  )
}
