"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxLoadResult, type AppComboboxOption } from "@/components/app-combobox"
import { AppDatePicker } from "@/components/app-date-picker"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Input } from "@/components/ui/input"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import { PAY_GROUP_LIST_PAGE } from "../../shared/hr-options"
import type { EmployeeFormValues, EmployeeProfileData } from "../employee.types"

type Props = {
  value: EmployeeFormValues
  setupOptions: {
    employmentTypes: Array<{ value: string; label: string }>
    grades: Array<{ value: string; label: string }>
    workLocations: Array<{ value: string; label: string }>
  }
  supervisor: AppComboboxOption | null
  onSupervisorChange: (supervisor: AppComboboxOption | null) => void
  loadSupervisorOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  payGroup: AppComboboxOption | null
  onPayGroupChange: (payGroup: AppComboboxOption | null) => void
  loadPayGroupOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  disabled: boolean
  onChange: (value: EmployeeFormValues) => void
}

type Field = {
  key: string
  label: string
  type?: "text" | "date" | "number" | "email" | "textarea" | "boolean"
  placeholder?: string
  /** Shows the red * after the label (the workspace checks the value on save). */
  required?: boolean
}

const TAX_STATUSES = [
  { value: "", label: "General" },
  { value: "DISABLED", label: "Disabled" },
  { value: "THIRD_GENDER", label: "Third gender" },
  { value: "WAR_WOUNDED", label: "War-wounded" },
  { value: "GUARDIAN_OF_DISABLED", label: "Guardian of a disabled person" },
]

/** The statuses payroll knows, plus an older typed-in one the record still holds (payroll takes it as General). */
function taxStatusOptions(value: string) {
  return !value || TAX_STATUSES.some((item) => item.value === value) ? TAX_STATUSES : [...TAX_STATUSES, { value, label: `${value} (not used by payroll)` }]
}

type CollectionKey =
  | "emergencyContacts"
  | "educationRecords"
  | "professionalQualifications"
  | "previousEmployment"
  | "languages"
  | "nominees"
  | "familyMembers"

const TABS = [
  ["personal", "Personal"],
  ["official", "Official"],
  ["rules", "Rules & bank"],
  ["custom", "Custom"],
  ["emergencyContacts", "Emergency"],
  ["educationRecords", "Education"],
  ["professionalQualifications", "Qualifications"],
  ["previousEmployment", "Employment history"],
  ["languages", "Languages"],
  ["nominees", "Nominees"],
  ["familyMembers", "Family"],
] as const

const COLLECTIONS: Record<CollectionKey, { title: string; fields: Field[] }> = {
  emergencyContacts: {
    title: "Emergency contact",
    fields: [
      { key: "name", label: "Contact name" },
      { key: "relationship", label: "Relationship" },
      { key: "phone", label: "Phone" },
      { key: "email", label: "Email", type: "email" },
      { key: "address", label: "Address", type: "textarea" },
    ],
  },
  educationRecords: {
    title: "Education record",
    fields: [
      { key: "instituteName", label: "Institute name" },
      { key: "examName", label: "Exam / degree" },
      { key: "board", label: "Board / university" },
      { key: "examYear", label: "Passing year", type: "number" },
      { key: "group", label: "Group / major" },
      { key: "certificateNo", label: "Certificate number" },
      { key: "result", label: "Result / CGPA" },
      { key: "division", label: "Division" },
    ],
  },
  professionalQualifications: {
    title: "Professional qualification",
    fields: [
      { key: "qualification", label: "Qualification" },
      { key: "institute", label: "Institute" },
      { key: "country", label: "Country" },
      { key: "startDate", label: "Start date", type: "date" },
      { key: "endDate", label: "End date", type: "date" },
      { key: "certificateNo", label: "Certificate number" },
    ],
  },
  previousEmployment: {
    title: "Previous employment",
    fields: [
      { key: "companyName", label: "Company name" },
      { key: "designation", label: "Designation" },
      { key: "country", label: "Country" },
      { key: "city", label: "City" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "phone", label: "Phone" },
      { key: "startDate", label: "Start date", type: "date" },
      { key: "endDate", label: "End date", type: "date" },
      { key: "startSalary", label: "Starting salary", type: "number" },
      { key: "endSalary", label: "Ending salary", type: "number" },
      { key: "currency", label: "Currency" },
      { key: "resignCause", label: "Reason for leaving" },
      { key: "responsibilities", label: "Responsibilities", type: "textarea" },
    ],
  },
  languages: {
    title: "Language proficiency",
    fields: [
      { key: "language", label: "Language" },
      { key: "writing", label: "Writing level" },
      { key: "reading", label: "Reading level" },
      { key: "spoken", label: "Spoken level" },
      { key: "motherLanguage", label: "Mother language", type: "boolean" },
    ],
  },
  nominees: {
    title: "Nominee",
    fields: [
      { key: "nomineeType", label: "Nominee type", placeholder: "PF, insurance, medical or gratuity" },
      { key: "name", label: "Nominee name" },
      { key: "relationship", label: "Relationship" },
      { key: "dateOfBirth", label: "Date of birth", type: "date" },
      { key: "fatherName", label: "Father name" },
      { key: "motherName", label: "Mother name" },
      { key: "nidNo", label: "NID number" },
      { key: "phone", label: "Mobile number" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "distribution", label: "Distribution %", type: "number" },
    ],
  },
  familyMembers: {
    title: "Family member",
    fields: [
      { key: "name", label: "Member name" },
      { key: "relationship", label: "Relationship" },
      { key: "dateOfBirth", label: "Date of birth", type: "date" },
      { key: "occupation", label: "Occupation" },
      { key: "workStation", label: "Work station" },
      { key: "monthlyIncome", label: "Monthly income", type: "number" },
    ],
  },
}

function FormField({
  field,
  value,
  disabled,
  onChange,
}: {
  field: Field
  value: unknown
  disabled: boolean
  onChange: (value: unknown) => void
}) {
  if (field.type === "boolean") {
    return (
      <label className="flex min-h-10 min-w-0 items-center justify-between gap-3 rounded-xl border px-3">
        <span className="min-w-0 text-sm font-medium">{field.label}</span>
        <Switch checked={value === true} onCheckedChange={onChange} disabled={disabled} />
      </label>
    )
  }

  // R1: dates use the shared picker, never <Input type="date">; a div, not a label, around its button
  if (field.type === "date") {
    return (
      <div className="min-w-0 space-y-0.5">
        <span className="block text-sm font-medium">{field.label}</span>
        <AppDatePicker
          value={typeof value === "string" ? value : ""}
          onValueChange={onChange}
          disabled={disabled}
          aria-label={field.label}
          className="w-full"
        />
      </div>
    )
  }

  return (
    <label className={cn("block min-w-0 space-y-0.5", field.type === "textarea" && "sm:col-span-2")}>
      <span className="block text-sm font-medium">
        {field.label}
        {field.required ? <span className="text-destructive"> *</span> : null}
      </span>
      {field.type === "textarea" ? (
        <Textarea
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          rows={2}
        />
      ) : (
        <Input
          type={field.type ?? "text"}
          value={String(value ?? "")}
          placeholder={field.placeholder}
          onChange={(event) =>
            onChange(field.type === "number" ? Number(event.target.value) : event.target.value)
          }
          disabled={disabled}
        />
      )}
    </label>
  )
}

function CollectionEditor({
  collectionKey,
  records,
  disabled,
  onChange,
}: {
  collectionKey: CollectionKey
  records: Array<Record<string, unknown>>
  disabled: boolean
  onChange: (records: Array<Record<string, unknown>>) => void
}) {
  const config = COLLECTIONS[collectionKey]
  return (
    <div className="min-w-0 max-w-full space-y-3 overflow-hidden">
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="font-semibold">{config.title}</h4>
          <p className="text-xs text-muted-foreground">যত দরকার তত রেকর্ড যোগ করুন।</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => onChange([...records, {}])}
        >
          <Plus /> Add record
        </Button>
      </div>
      {records.length ? (
        records.map((record, index) => (
          <div key={index} className="min-w-0 space-y-3 rounded-xl border bg-muted/20 p-3 sm:p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {config.title} {index + 1}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                aria-label={`Remove ${config.title} ${index + 1}`}
                onClick={() => onChange(records.filter((_, itemIndex) => itemIndex !== index))}
              >
                <Trash2 />
              </Button>
            </div>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              {config.fields.map((field) => (
                <FormField
                  key={field.key}
                  field={field}
                  value={record[field.key]}
                  disabled={disabled}
                  onChange={(nextValue) =>
                    onChange(
                      records.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, [field.key]: nextValue } : item,
                      ),
                    )
                  }
                />
              ))}
            </div>
          </div>
        ))
      ) : (
        <div className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No {config.title.toLowerCase()} records added.
        </div>
      )}
    </div>
  )
}

export function EmployeeExtendedProfileSections({
  value,
  setupOptions,
  supervisor,
  onSupervisorChange,
  loadSupervisorOptions,
  payGroup,
  onPayGroupChange,
  loadPayGroupOptions,
  disabled,
  onChange,
}: Props) {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number][0]>("personal")
  const profile: EmployeeProfileData = value.profile ?? {}

  const updateProfile = (nextProfile: EmployeeProfileData) =>
    onChange({ ...value, profile: nextProfile })
  const updateSection = (
    section: "general" | "official" | "rules" | "custom",
    key: string,
    nextValue: unknown,
  ) => {
    const nextSection = { ...(profile[section] ?? {}), [key]: nextValue }
    const nextProfile = {
      ...profile,
      [section]: nextSection,
    }

    if (section === "general" && ["firstName", "middleName", "lastName"].includes(key)) {
      const employeeName = ["firstName", "middleName", "lastName"]
        .map((nameKey) => String(nextSection[nameKey] ?? "").trim())
        .filter(Boolean)
        .join(" ")

      onChange({ ...value, employeeName, profile: nextProfile })
      return
    }

    updateProfile(nextProfile)
  }

  const personalFields: Field[] = [
    { key: "salutation", label: "Salutation" },
    { key: "firstName", label: "First name", required: true },
    { key: "middleName", label: "Middle name" },
    { key: "lastName", label: "Last name", required: true },
    { key: "nickName", label: "Nick name" },
    { key: "displayCode", label: "Display code" },
    { key: "punchCardNo", label: "Punch card number" },
    { key: "employeeOrigin", label: "Employee origin", placeholder: "Local or expatriate" },
    { key: "religion", label: "Religion" },
    { key: "nationality", label: "Nationality" },
    { key: "bloodGroup", label: "Blood group" },
    { key: "alternatePhone", label: "Alternate phone" },
    { key: "presentPoliceStation", label: "Present address: police station" },
    { key: "presentPostalCode", label: "Present address: postal code" },
    { key: "presentCountry", label: "Present address: country" },
    { key: "presentDistrict", label: "Present address: district" },
    { key: "permanentAddress", label: "Permanent address", type: "textarea" },
    { key: "permanentPoliceStation", label: "Permanent address: police station" },
    { key: "permanentPostalCode", label: "Permanent address: postal code" },
    { key: "permanentCountry", label: "Permanent address: country" },
    { key: "permanentDistrict", label: "Permanent address: district" },
    { key: "permanentAddressSameAsPresent", label: "Permanent address same as present", type: "boolean" },
    { key: "spouseName", label: "Spouse name" },
    { key: "spouseOccupation", label: "Spouse occupation" },
    { key: "numberOfChildren", label: "Number of children", type: "number" },
    { key: "referenceAddress", label: "Reference address", type: "textarea" },
  ]
  const officialFields: Field[] = [
    { key: "positionName", label: "Position name" },
    { key: "unit", label: "Unit" },
    { key: "division", label: "Division" },
    { key: "section", label: "Section" },
    { key: "subSection", label: "Sub-section" },
    { key: "staffCategory", label: "Staff category" },
    { key: "jobLocation", label: "Job location" },
    { key: "operation", label: "Operation" },
    { key: "costCenter", label: "Cost center" },
    { key: "reportingManagerFunctionalId", label: "Functional reporting employee ID" },
    { key: "reportingManagerAdminId", label: "Administrative reporting employee ID" },
    { key: "overtimeEligible", label: "Overtime eligible", type: "boolean" },
    { key: "offDayOvertimeEligible", label: "Off-day overtime eligible", type: "boolean" },
    { key: "providentFundEligible", label: "Provident fund eligible", type: "boolean" },
    { key: "holidayBonusEligible", label: "Holiday bonus eligible", type: "boolean" },
    { key: "insuranceEligible", label: "Insurance eligible", type: "boolean" },
    { key: "specialMedicalNote", label: "Special medical note", type: "textarea" },
    { key: "separationCause", label: "Separation cause" },
    { key: "separationNotes", label: "Separation notes", type: "textarea" },
  ]
  const ruleFields: Field[] = [
    { key: "leavePolicyId", label: "Leave policy ID" },
    { key: "attendanceRule", label: "Attendance rule" },
    { key: "paymentPolicy", label: "Payment policy" },
    { key: "currencyRule", label: "Currency rule" },
    { key: "shiftRule", label: "Shift rule" },
    { key: "defaultWorkOff", label: "Default work off" },
    { key: "bankName", label: "Bank name" },
    { key: "bankAccountNo", label: "Bank account number" },
    { key: "bankBranchName", label: "Bank branch" },
  ]
  const coreOfficialFields: Array<{ key: keyof EmployeeFormValues; label: string; type?: string }> = [
    { key: "confirmationDate", label: "Confirmation date", type: "date" },
    { key: "probationEndDate", label: "Probation end date", type: "date" },
    { key: "contractEndDate", label: "Contract end date", type: "date" },
    { key: "separationDate", label: "Separation date", type: "date" },
  ]

  const collectionKey = activeTab in COLLECTIONS ? (activeTab as CollectionKey) : null

  return (
    <section className="min-w-0 max-w-full space-y-4 overflow-hidden rounded-2xl border p-3 sm:p-4">
      <div className="min-w-0">
        <h3 className="font-semibold">Extended employee profile</h3>
        <p className="max-w-full break-words text-xs text-muted-foreground">
          ব্যক্তিগত, অফিসিয়াল, নিয়ম, যোগ্যতা, নমিনি আর পরিবারের তথ্য।
        </p>
      </div>
      {/* shadcn ScrollArea: a slim themed horizontal bar (shown while the tabs overflow) instead of the browser's. */}
      <ScrollArea type="auto" className="-mx-3 w-[calc(100%+1.5rem)] border-b sm:mx-0 sm:w-full">
        <div role="tablist" aria-label="Extended employee profile" className="flex w-max gap-1 px-3 pb-3 sm:px-0">
          {TABS.map(([key, label]) => (
            <Button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              size="sm"
              variant={activeTab === key ? "secondary" : "ghost"}
              className="shrink-0"
              onClick={(event) => {
                setActiveTab(key)
                // a tab cut off at the edge slides fully into view (horizontally only: the form does not jump)
                event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" })
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {activeTab === "personal" ? (
        <div className="space-y-4">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <FormField field={{ key: "dateOfBirth", label: "Date of birth", type: "date" }} value={value.dateOfBirth} disabled={disabled} onChange={(next) => onChange({ ...value, dateOfBirth: String(next) })} />
            <FormField field={{ key: "maritalStatus", label: "Marital status" }} value={value.maritalStatus} disabled={disabled} onChange={(next) => onChange({ ...value, maritalStatus: String(next) })} />
            <FormField field={{ key: "taxIdentifier", label: "TIN / tax identifier" }} value={value.taxIdentifier} disabled={disabled} onChange={(next) => onChange({ ...value, taxIdentifier: String(next) })} />
            {personalFields.map((field) => <FormField key={field.key} field={field} value={profile.general?.[field.key]} disabled={disabled} onChange={(next) => updateSection("general", field.key, next)} />)}
          </div>
        </div>
      ) : null}

      {activeTab === "official" ? (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {([
            ["employmentTypeId", "Employment type", setupOptions.employmentTypes, "/hr-payroll/core/employment-type"],
            ["gradeId", "Grade", setupOptions.grades, "/hr-payroll/core/grade"],
            ["workLocationId", "Work location", setupOptions.workLocations, "/hr-payroll/core/work-location"],
          ] as const).map(([key, label, options, listPage]) => (
            <div key={key} className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1">
                <label htmlFor={`employee-${key}`} className="block text-sm font-medium">{label}</label>
                <AppListPageLink href={listPage} label={label.toLowerCase()} />
              </div>
              <AppSelect triggerId={`employee-${key}`} value={String(value[key] ?? "")} onValueChange={(next) => onChange({ ...value, [key]: next })} options={options} placeholder={`Select ${label.toLowerCase()}`} disabled={disabled} triggerClassName="h-10 rounded-xl px-3 text-sm" />
            </div>
          ))}
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1">
              <label htmlFor="employee-pay-group" className="block text-sm font-medium">Pay group</label>
              <AppListPageLink href={PAY_GROUP_LIST_PAGE.href} label={PAY_GROUP_LIST_PAGE.label} />
            </div>
            <AppCombobox
              value={payGroup}
              onValueChange={(next) => {
                onPayGroupChange(next)
                onChange({ ...value, payGroupId: next?.value ?? "" })
              }}
              loadItems={loadPayGroupOptions}
              placeholder="Pick pay group"
              showClear={Boolean(value.payGroupId)}
              disabled={disabled}
              inputProps={{ id: "employee-pay-group" }}
            />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1">
              <label htmlFor="employee-supervisor" className="block text-sm font-medium">Supervisor</label>
              <AppListPageLink href="/hr-payroll/employee" label="employee" />
            </div>
            <AppCombobox
              value={supervisor}
              onValueChange={(next) => {
                onSupervisorChange(next)
                onChange({ ...value, supervisorId: next?.value ?? "" })
              }}
              loadItems={loadSupervisorOptions}
              placeholder="Pick supervisor"
              showClear={Boolean(value.supervisorId)}
              disabled={disabled}
              inputProps={{ id: "employee-supervisor" }}
            />
          </div>
          {coreOfficialFields.map((field) => <FormField key={String(field.key)} field={{ key: String(field.key), label: field.label, type: field.type as Field["type"] }} value={value[field.key]} disabled={disabled} onChange={(next) => onChange({ ...value, [field.key]: String(next) })} />)}
          {officialFields.map((field) => <FormField key={field.key} field={field} value={profile.official?.[field.key]} disabled={disabled} onChange={(next) => updateSection("official", field.key, next)} />)}
        </div>
      ) : null}

      {activeTab === "rules" ? (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-0.5">
            <label htmlFor="employee-tax-status" className="block text-sm font-medium">Tax status</label>
            <AppSelect
              triggerId="employee-tax-status"
              value={value.taxStatus}
              onValueChange={(taxStatus) => onChange({ ...value, taxStatus })}
              options={taxStatusOptions(value.taxStatus)}
              disabled={disabled}
              triggerClassName="h-7 w-full"
            />
            <p className="text-xs text-muted-foreground">করমুক্ত সীমা ঠিক করে। নারী আর ৬৫+ বয়স Gender আর Date of birth থেকেই ধরা হয়, এখানে কিছু দিতে হয় না।</p>
          </div>
          <FormField field={{ key: "bankDetails", label: "Additional bank details", type: "textarea" }} value={value.bankDetails} disabled={disabled} onChange={(next) => onChange({ ...value, bankDetails: String(next) })} />
          {ruleFields.map((field) => <FormField key={field.key} field={field} value={profile.rules?.[field.key]} disabled={disabled} onChange={(next) => updateSection("rules", field.key, next)} />)}
        </div>
      ) : null}

      {activeTab === "custom" ? (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {["gradeInfo", "line", "floor", "jobType", "deviceCategory", "gazetteStatus", "birthRegistrationNo", "tinNo"].map((key) => <FormField key={key} field={{ key, label: key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()) }} value={profile.custom?.[key]} disabled={disabled} onChange={(next) => updateSection("custom", key, String(next))} />)}
        </div>
      ) : null}

      {collectionKey ? (
        <CollectionEditor
          collectionKey={collectionKey}
          records={(profile[collectionKey] ?? []) as Array<Record<string, unknown>>}
          disabled={disabled}
          onChange={(records) => updateProfile({ ...profile, [collectionKey]: records })}
        />
      ) : null}
    </section>
  )
}
