"use client"

import { useRef, useState, type ReactNode } from "react"
import { Loader2, Upload, FileText } from "lucide-react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

import type { EmployeeFormValues, EmployeeSetupOptions } from "../employee.types"
import { EmployeeExtendedProfileSections } from "./employee-extended-profile-sections"
import { AppDatePicker } from "@/components/app-date-picker"

type FactoryOption = AppComboboxOption
type DesignationOption = AppComboboxOption
type DepartmentOption = AppComboboxOption
type GenderOption = AppComboboxOption

type EmployeeFormDialogProps = {
  open: boolean
  loading: boolean
  submitting: boolean
  error: string
  mode: "create" | "edit"
  /** Controlled: the workspace holds the values and the picked options. */
  values: EmployeeFormValues
  onValuesChange: (values: EmployeeFormValues) => void
  setupOptions: EmployeeSetupOptions
  /** The employee's factory: picked when creating (the top bar's factory first), shown read-only when editing. */
  factory: FactoryOption | null
  onFactoryChange: (factory: FactoryOption | null) => void
  /** The signed-in user's factories in the organization (their factory permissions). */
  loadFactoryOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<FactoryOption>>
  designation: DesignationOption | null
  onDesignationChange: (designation: DesignationOption | null) => void
  loadDesignationOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<DesignationOption>>
  department: DepartmentOption | null
  onDepartmentChange: (department: DepartmentOption | null) => void
  loadDepartmentOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<DepartmentOption>>
  imagePreviewUrl: string
  imageUploading: boolean
  onOpenChange: (open: boolean) => void
  onImageUpload: (file: File | null | undefined) => void
  onSubmit: (values: EmployeeFormValues) => void
}

function FieldLabel({
  children,
  required = false,
}: {
  children: ReactNode
  required?: boolean
}) {
  return (
    <label className="block text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  )
}

const GENDER_OPTIONS: GenderOption[] = [
  { value: "Male", label: "Male" },
  { value: "Female", label: "Female" },
  { value: "Others", label: "Others" },
]

const COMBOBOX_CONTENT_CLASS =
  "overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.14)] ring-1 ring-slate-950/5 backdrop-blur dark:border-white/10 dark:bg-slate-950/95 dark:shadow-[0_18px_45px_rgba(0,0,0,0.38)]"

function ComboboxHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-b border-slate-200/80 px-3 py-2.5 dark:border-white/10">
      <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
        {title}
      </p>
      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{description}</p>
    </div>
  )
}

export function EmployeeFormDialog({
  open,
  loading,
  submitting,
  error,
  mode,
  values: draft,
  onValuesChange,
  setupOptions,
  factory: selectedFactory,
  onFactoryChange,
  loadFactoryOptions,
  designation: selectedDesignation,
  onDesignationChange,
  loadDesignationOptions,
  department: selectedDepartment,
  onDepartmentChange,
  loadDepartmentOptions,
  imagePreviewUrl,
  imageUploading,
  onOpenChange,
  onImageUpload,
  onSubmit,
}: EmployeeFormDialogProps) {
  const [factoryComboboxOpen, setFactoryComboboxOpen] = useState(false)
  const [designationComboboxOpen, setDesignationComboboxOpen] = useState(false)
  const [departmentComboboxOpen, setDepartmentComboboxOpen] = useState(false)
  const [genderComboboxOpen, setGenderComboboxOpen] = useState(false)
  const selectedGender = GENDER_OPTIONS.find((option) => option.value === draft.gender) ?? null
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const title = mode === "create" ? "Create employee" : "Edit employee"
  const description =
    mode === "create"
      ? "Add an employee record for the selected organization."
      : "Update the selected employee record."

  function update<K extends keyof EmployeeFormValues>(key: K, value: EmployeeFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl p-0 sm:left-1/2 sm:top-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-4xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
        <form
          className="flex h-full max-h-[95dvh] min-h-0 min-w-0 flex-col sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit(draft)
          }}
        >
          <div className="shrink-0 border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </DialogHeader>

            {!loading && error ? (
              <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </div>
            ) : null}
          </div>

          {/* Radix wraps the content in a display:table div that grows to its widest child (the profile tabs), which
              pushed the body past the dialog and kept the tab row from scrolling: make it a block of the dialog's width. */}
          <ScrollArea
            className="min-h-0 w-full min-w-0 max-w-full flex-1"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            <div className="w-full min-w-0 max-w-full space-y-4 px-4 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0 space-y-0.5">
                <FieldLabel>Employee image</FieldLabel>
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.03] sm:p-4">
                  <div className="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4 md:grid-cols-[11rem_minmax(0,1fr)]">
                    <div className="overflow-hidden rounded-xl border border-dashed border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950/40">
                      {imagePreviewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- an O2S file URL, served by the API, not a static asset
                        <img
                          src={imagePreviewUrl}
                          alt="Uploaded employee preview"
                          className="h-20 w-full object-contain p-2 sm:h-28 md:h-32"
                        />
                      ) : (
                        <div className="flex h-20 flex-col items-center justify-center gap-2 px-2 text-center text-xs text-slate-500 dark:text-slate-400 sm:h-28 md:h-32">
                          <Upload className="size-5" />
                          No image uploaded
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={loading || submitting || imageUploading}
                        className="w-full rounded-xl sm:w-auto"
                      >
                        {imageUploading ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Upload className="size-3.5" />
                        )}
                        {imageUploading ? "Uploading image..." : "Upload image"}
                      </Button>
                      <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                        The uploaded file id will be saved as imageId.
                      </p>
                    </div>

                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        void onImageUpload(event.currentTarget.files?.[0])
                        event.currentTarget.value = ""
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <label htmlFor="employee-factory" className="text-sm font-medium">
                      Factory <span className="text-destructive">*</span>
                    </label>
                    <AppListPageLink href="/app-config/core/factory" label="factory" />
                  </div>
                  {mode === "create" ? (
                    <AppCombobox
                      open={factoryComboboxOpen}
                      onOpenChange={setFactoryComboboxOpen}
                      value={selectedFactory}
                      onValueChange={(factory) => {
                        onFactoryChange(factory)
                        update("factoryId", factory?.value ?? "")
                        setFactoryComboboxOpen(false)
                      }}
                      loadItems={loadFactoryOptions}
                      initialLimit={50}
                      searchLimit={50}
                      inputProps={{ id: "employee-factory" }}
                      placeholder="Search factory"
                      loadingMessage="Loading your factories..."
                      emptyMessage="No factory of yours matches your search."
                      showClear={Boolean(draft.factoryId)}
                      disabled={loading || submitting}
                      contentClassName={COMBOBOX_CONTENT_CLASS}
                      header={<ComboboxHeader title="Factory" description="The factories you have access to." />}
                    />
                  ) : (
                    <Input
                      id="employee-factory"
                      value={selectedFactory?.label ?? ""}
                      readOnly
                      placeholder="No factory"
                      className="bg-slate-100 dark:bg-white/[0.04]"
                    />
                  )}
                  {mode === "edit" ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">An employee stays in their factory.</p>
                  ) : null}
                </div>

                <div className="min-w-0 space-y-0.5">
                  {/* a block row as Factory's, so the two inputs line up */}
                  <div className="flex items-center gap-1">
                    <FieldLabel required>Employee code</FieldLabel>
                  </div>
                  <Input
                    value={draft.employeeCode}
                    onChange={(event) => update("employeeCode", event.target.value)}
                    placeholder="EMP-001"
                    disabled={loading || submitting}
                  />
                </div>
              </div>

              <div className="min-w-0 space-y-0.5">
                <FieldLabel required>Employee name</FieldLabel>
                <Input
                  value={draft.employeeName}
                  readOnly
                  aria-readonly="true"
                  placeholder="Generated from first, middle, and last name"
                  className="cursor-default bg-muted/50"
                  disabled={loading || submitting}
                />
                <p className="text-xs text-muted-foreground">
                  এখানে লেখা যাবে না। নিচের Personal অংশের নামের ঘরগুলো থেকে স্বয়ংক্রিয়ভাবে তৈরি হয়।
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <label htmlFor="employee-designation-combobox" className="text-sm font-medium">
                      Designation
                    </label>
                    <AppListPageLink href="/hr-payroll/core/designation" label="designation" />
                  </div>
                  <AppCombobox
                    open={designationComboboxOpen}
                    onOpenChange={setDesignationComboboxOpen}
                    value={selectedDesignation}
                    onValueChange={(designation) => {
                      onDesignationChange(designation)
                      update("designationId", designation?.value ?? "")
                      setDesignationComboboxOpen(false)
                    }}
                    loadItems={loadDesignationOptions}
                    initialLimit={10}
                    searchLimit={10}
                    inputProps={{
                      id: "employee-designation-combobox",
                    }}
                    placeholder="Search designation"
                    loadingMessage="Loading designations..."
                    emptyMessage="No designations match your search."
                    showClear={Boolean(draft.designationId)}
                    disabled={loading || submitting}
                    contentClassName={COMBOBOX_CONTENT_CLASS}
                    header={
                      <ComboboxHeader
                        title="Designation"
                        description="Search and select the employee designation."
                      />
                    }
                  />
                </div>

                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <label htmlFor="employee-department-combobox" className="text-sm font-medium">
                      Department
                    </label>
                    <AppListPageLink href="/hr-payroll/core/department" label="department" />
                  </div>
                  <AppCombobox
                    open={departmentComboboxOpen}
                    onOpenChange={setDepartmentComboboxOpen}
                    value={selectedDepartment}
                    onValueChange={(department) => {
                      onDepartmentChange(department)
                      update("departmentId", department?.value ?? "")
                      setDepartmentComboboxOpen(false)
                    }}
                    loadItems={loadDepartmentOptions}
                    initialLimit={10}
                    searchLimit={10}
                    inputProps={{
                      id: "employee-department-combobox",
                    }}
                    placeholder="Search department"
                    loadingMessage="Loading departments..."
                    emptyMessage="No departments match your search."
                    showClear={Boolean(draft.departmentId)}
                    disabled={loading || submitting}
                    contentClassName={COMBOBOX_CONTENT_CLASS}
                    header={
                      <ComboboxHeader
                        title="Department"
                        description="Search and select the employee department."
                      />
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Phone number</FieldLabel>
                  <Input
                    value={draft.phoneNo}
                    onChange={(event) => update("phoneNo", event.target.value)}
                    placeholder="+8801700000000"
                    disabled={loading || submitting}
                  />
                </div>

                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Email</FieldLabel>
                  <Input
                    value={draft.email}
                    onChange={(event) => update("email", event.target.value)}
                    type="email"
                    placeholder="employee@example.com"
                    disabled={loading || submitting}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <label htmlFor="employee-gender-combobox" className="block text-sm font-medium">
                    Gender
                  </label>
                  <AppCombobox
                    open={genderComboboxOpen}
                    onOpenChange={setGenderComboboxOpen}
                    items={GENDER_OPTIONS}
                    value={selectedGender}
                    onValueChange={(gender) => {
                      update("gender", gender?.value ?? "")
                      setGenderComboboxOpen(false)
                    }}
                    inputProps={{
                      id: "employee-gender-combobox",
                    }}
                    placeholder="Search gender"
                    emptyMessage="No genders match your search."
                    showClear={Boolean(draft.gender)}
                    disabled={loading || submitting}
                    contentClassName={COMBOBOX_CONTENT_CLASS}
                    header={
                      <ComboboxHeader
                        title="Gender"
                        description="Search and select the employee gender."
                      />
                    }
                  />
                </div>

                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Joining date</FieldLabel>
                  <AppDatePicker
                    value={draft.joiningDate}
                    onValueChange={(value) => update("joiningDate", value)}
                    disabled={loading || submitting}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>NID / ID card</FieldLabel>
                  <Input
                    value={draft.nidNo}
                    onChange={(event) => update("nidNo", event.target.value)}
                    placeholder="1234567890"
                    disabled={loading || submitting}
                  />
                </div>
              </div>

              <div className="min-w-0 space-y-0.5">
                <FieldLabel>Address</FieldLabel>
                <Textarea
                  value={draft.address}
                  onChange={(event) => update("address", event.target.value)}
                  placeholder="Input employee address"
                  rows={3}
                  disabled={loading || submitting}
                />
              </div>

              <div className="min-w-0 space-y-0.5">
                <FieldLabel>Remarks</FieldLabel>
                <Textarea
                  value={draft.remarks}
                  onChange={(event) => update("remarks", event.target.value)}
                  placeholder="Optional remarks"
                  rows={3}
                  disabled={loading || submitting}
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <FieldLabel>Active</FieldLabel>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Active employees can be selected in downstream HR workflows.
                    </p>
                  </div>
                  <Switch
                    checked={draft.isActive}
                    onCheckedChange={(checked) => update("isActive", checked)}
                    disabled={loading || submitting}
                  />
                </div>
              </div>

              <EmployeeExtendedProfileSections
                value={draft}
                setupOptions={setupOptions}
                disabled={loading || submitting}
                onChange={onValuesChange}
              />
            </div>
          </ScrollArea>

          <div className="shrink-0 border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading || submitting || imageUploading}
                className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed"
              >
                {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                {mode === "create" ? "Save employee" : "Save changes"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
