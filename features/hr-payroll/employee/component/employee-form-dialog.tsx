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
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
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

import { HR_CANCEL_BUTTON_CLASS, HR_DIALOG_BUTTONS_CLASS, HR_SAVE_BUTTON_CLASS } from "../../shared/hr-form-dialog"
import type { EmployeeFormValues, EmployeeSetupOptions } from "../employee.types"
import { EmployeeExtendedProfileSections } from "./employee-extended-profile-sections"
import { AppDatePicker } from "@/components/app-date-picker"

type CompanyOption = AppComboboxOption
type DesignationOption = AppComboboxOption
type DepartmentOption = AppComboboxOption
type GenderOption = AppComboboxOption
type UserOption = AppComboboxOption

type EmployeeFormDialogProps = {
  open: boolean
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved employee read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Controlled: the workspace holds the values and the picked options. */
  values: EmployeeFormValues
  onValuesChange: (values: EmployeeFormValues) => void
  setupOptions: EmployeeSetupOptions
  /** The employee's company: picked when creating (the top bar's company first), shown read-only when editing. */
  company: CompanyOption | null
  onCompanyChange: (company: CompanyOption | null) => void
  /** The signed-in user's companies in the organization (their company permissions). */
  loadCompanyOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<CompanyOption>>
  designation: DesignationOption | null
  onDesignationChange: (designation: DesignationOption | null) => void
  loadDesignationOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<DesignationOption>>
  department: DepartmentOption | null
  onDepartmentChange: (department: DepartmentOption | null) => void
  loadDepartmentOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<DepartmentOption>>
  /** The login (ASP.NET user) this employee is: an active user of the organization linked to no other employee. */
  user: UserOption | null
  onUserChange: (user: UserOption | null) => void
  loadUserOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<UserOption>>
  /** The supervisor: an active employee. */
  supervisor: AppComboboxOption | null
  onSupervisorChange: (supervisor: AppComboboxOption | null) => void
  loadSupervisorOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  /** The pay group: an active one (today's). */
  payGroup: AppComboboxOption | null
  onPayGroupChange: (payGroup: AppComboboxOption | null) => void
  loadPayGroupOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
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

export function EmployeeFormDialog({
  open,
  loading,
  submitting,
  error,
  mode,
  onAddNew,
  onEdit,
  values: draft,
  onValuesChange,
  setupOptions,
  company: selectedCompany,
  onCompanyChange,
  loadCompanyOptions,
  designation: selectedDesignation,
  onDesignationChange,
  loadDesignationOptions,
  department: selectedDepartment,
  onDepartmentChange,
  loadDepartmentOptions,
  user: selectedUser,
  onUserChange,
  loadUserOptions,
  supervisor,
  onSupervisorChange,
  loadSupervisorOptions,
  payGroup,
  onPayGroupChange,
  loadPayGroupOptions,
  imagePreviewUrl,
  imageUploading,
  onOpenChange,
  onImageUpload,
  onSubmit,
}: EmployeeFormDialogProps) {
  const [companyComboboxOpen, setCompanyComboboxOpen] = useState(false)
  const [designationComboboxOpen, setDesignationComboboxOpen] = useState(false)
  const [departmentComboboxOpen, setDepartmentComboboxOpen] = useState(false)
  const [genderComboboxOpen, setGenderComboboxOpen] = useState(false)
  const [userComboboxOpen, setUserComboboxOpen] = useState(false)
  const selectedGender = GENDER_OPTIONS.find((option) => option.value === draft.gender) ?? null
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  // R32: view mode is read only (the profile tabs still switch).
  const viewing = mode === "view"
  const title = mode === "create" ? "Create employee" : mode === "edit" ? "Edit employee" : "Employee details"
  const description =
    mode === "create"
      ? "নতুন কর্মীর রেকর্ড যোগ করুন।"
      : mode === "edit"
        ? "কর্মীর তথ্য হালনাগাদ করুন। বদলি, চাকরি ছাড়া বা পুনর্নিয়োগ লিখতে তালিকার Status & history ব্যবহার করুন।"
        : APP_RECORD_VIEW_DESCRIPTION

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
            if (!viewing) onSubmit(draft)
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
              {/* R32: view mode disables the fields above the profile tabs; the tabs' fields go by `disabled`. */}
              <fieldset disabled={viewing} className="m-0 min-w-0 space-y-4 border-0 p-0">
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
                        ছবি আপলোড করলে কর্মীর রেকর্ডে সেটি যুক্ত হবে।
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

              <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <label htmlFor="employee-company" className="text-sm font-medium">
                      Company <span className="text-destructive">*</span>
                    </label>
                    <AppListPageLink href="/app-config/core/company" label="company" />
                  </div>
                  {mode === "create" ? (
                    <AppCombobox
                      open={companyComboboxOpen}
                      onOpenChange={setCompanyComboboxOpen}
                      value={selectedCompany}
                      onValueChange={(company) => {
                        onCompanyChange(company)
                        update("companyId", company?.value ?? "")
                        setCompanyComboboxOpen(false)
                      }}
                      loadItems={loadCompanyOptions}
                      initialLimit={50}
                      searchLimit={50}
                      inputProps={{ id: "employee-company" }}
                      placeholder="Search company"
                      loadingMessage="Loading your companies..."
                      emptyMessage="No company of yours matches your search."
                      showClear={Boolean(draft.companyId)}
                      disabled={loading || submitting}
                    />
                  ) : (
                    <Input
                      id="employee-company"
                      value={selectedCompany?.label ?? ""}
                      readOnly
                      placeholder="No company"
                      className="bg-slate-100 dark:bg-white/[0.04]"
                    />
                  )}
                  {mode === "edit" ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">কোম্পানি বদলাতে তালিকার Status & history থেকে Transfer করুন।</p>
                  ) : null}
                </div>

                <div className="min-w-0 space-y-0.5">
                  {/* a block row as Company's, so the two inputs line up */}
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

              <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  {/* a block row as Login user's, so the two inputs line up */}
                  <div className="flex items-center gap-1">
                    <FieldLabel required>Employee name</FieldLabel>
                  </div>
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

                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <label htmlFor="employee-user-combobox" className="text-sm font-medium">
                      Login user
                    </label>
                    <AppListPageLink href="/iam/identity/user-setup" label="user" />
                  </div>
                  <AppCombobox
                    open={userComboboxOpen}
                    onOpenChange={setUserComboboxOpen}
                    value={selectedUser}
                    onValueChange={(user) => {
                      onUserChange(user)
                      update("userId", user?.value ?? "")
                      setUserComboboxOpen(false)
                    }}
                    loadItems={loadUserOptions}
                    initialLimit={10}
                    searchLimit={10}
                    inputProps={{
                      id: "employee-user-combobox",
                    }}
                    placeholder="Search user by name, login or email"
                    loadingMessage="Loading users..."
                    emptyMessage="No free user matches your search."
                    showClear={Boolean(draft.userId)}
                    disabled={loading || submitting}
                  />
                  <p className="text-xs text-muted-foreground">
                    এই কর্মী কোন লগইন ইউজার, তা বেছে নিন। একজন ইউজার একজন কর্মীর সাথেই যুক্ত হতে পারে; ছুটির আবেদনে নিজের কর্মী এখান থেকেই চেনা হয়।
                  </p>
                </div>
              </div>

              <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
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
                  />
                </div>
              </div>

              <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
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

              <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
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

              <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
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
                      সক্রিয় কর্মীকে HR-এর অন্য কাজে বাছা যায়। চাকরি ছাড়লে এটি বন্ধ না করে Status & history থেকে লিখুন।
                    </p>
                  </div>
                  <Switch
                    checked={draft.isActive}
                    onCheckedChange={(checked) => update("isActive", checked)}
                    disabled={loading || submitting}
                  />
                </div>
              </div>

              </fieldset>

              <EmployeeExtendedProfileSections
                value={draft}
                setupOptions={setupOptions}
                supervisor={supervisor}
                onSupervisorChange={onSupervisorChange}
                loadSupervisorOptions={loadSupervisorOptions}
                payGroup={payGroup}
                onPayGroupChange={onPayGroupChange}
                loadPayGroupOptions={loadPayGroupOptions}
                disabled={loading || submitting || viewing}
                onChange={onValuesChange}
              />
            </div>
          </ScrollArea>

          <div className="shrink-0 border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className={HR_CANCEL_BUTTON_CLASS}
              >
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing && onEdit ? (
                <AppRecordViewActions
                  onAddNew={onAddNew}
                  onEdit={onEdit}
                  disabled={loading}
                  addNewClassName={HR_CANCEL_BUTTON_CLASS}
                  editClassName={HR_SAVE_BUTTON_CLASS}
                />
              ) : (
                <Button
                  type="submit"
                  disabled={loading || submitting || imageUploading}
                  className={HR_SAVE_BUTTON_CLASS}
                >
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {mode === "create" ? "Save employee" : "Save changes"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
