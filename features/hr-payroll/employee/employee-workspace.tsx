"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import type { AppComboboxLoadParams, AppComboboxLoadResult, AppComboboxOption } from "@/components/app-combobox"
import { AppBulkUploadMenu } from "@/components/app-bulk-upload-menu"
import { ModulePageHeader } from "@/components/module-page-header"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  createDepartment,
  fetchDepartment,
  fetchDepartments,
  updateDepartment,
} from "@/features/app-config/departments/department.service"
import {
  createDesignation,
  fetchDesignation,
  fetchDesignations,
  updateDesignation,
} from "@/features/app-config/designations/designation.service"
import {
  defaultMasterDataSettings,
  findMasterDataConfig,
  MASTER_DATA_CONFIGS,
} from "@/features/hr-payroll/master-data/master-data.config"
import { activateMasterData, createMasterData, listMasterData } from "@/features/hr-payroll/master-data/master-data.service"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { fetchMyCompanies } from "@/features/iam/user-company-permissions/user-company-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedCompanyId } from "@/lib/company-selection"
import { isOrganizationAdmin } from "@/lib/iam-access"
import { loadMyCompanies } from "@/lib/my-companies"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveEmployeesSection, EmptyState } from "./component/active-employees-section"
import { DeletedEmployeesSection, type DeletedEmployeeActionMode } from "./component/deleted-employees-section"
import { EmployeeFormDialog } from "./component/employee-form-dialog"
import { EmployeeLifecycleDialog } from "./component/employee-lifecycle-dialog"
import { EmployeeUploadDialog } from "./component/employee-upload-dialog"
import { HR_CANCEL_BUTTON_CLASS, HR_DIALOG_BUTTONS_CLASS, HR_SAVE_BUTTON_CLASS } from "../shared/hr-form-dialog"
import { loadEmployeeOptions, loadPayGroupOptions as loadPayGroups } from "../shared/hr-options"
import {
  createEmployee,
  downloadEmployeeUploadTemplate,
  EmployeeUploadForbiddenError,
  EmployeeUploadReportError,
  fetchEmployee,
  fetchEmployees,
  fetchEmployeeUserOptions,
  permanentlyDeleteEmployee,
  restoreEmployee,
  saveEmployeeUpload,
  softDeleteEmployee,
  updateEmployee,
  uploadEmployeeImageFile,
  verifyEmployeeUpload,
} from "./employee.service"
import {
  EMPTY_FILTERS,
  EMPTY_FORM_VALUES,
  EMPTY_SETUP_OPTIONS,
  quickAddKey,
  type EmployeeAccessRules,
  type EmployeeFilterValues,
  type EmployeeFormValues,
  type EmployeeRecord,
  type EmployeeSetupOptions,
  type EmployeeUploadMissingGroup,
  type EmployeeUploadMissingItem,
  type EmployeeUploadQuickAdd,
  type EmployeeUploadState,
  type EmployeeUploadVerified,
  type PaginationMeta,
} from "./employee.types"

// "view": where a save lands (R32): the saved employee read only, with Add New and Edit beside Close.
type EditorMode = "create" | "edit" | "view"
type ComboboxLoader = (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>

const EMPLOYEE_MENU_NAME = "Employee Setup"

const NO_ACCESS: EmployeeAccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const FULL_ACCESS: EmployeeAccessRules = { canView: true, canCreate: true, canUpdate: true, canDelete: true }

const CARD_CLASS =
  "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

/** The name shown in dialogs and the recently-deleted banner. */
function getEmployeeLabel(employee: EmployeeRecord) {
  return employee.employeeName
}

function isAuthFailure(message: string) {
  const lower = message.toLowerCase()
  return lower.includes("session expired") || lower.includes("unauthorized")
}

function companyLabel(company: { displayName?: string | null; name?: string | null }) {
  return company.displayName?.trim() || company.name?.trim() || "Selected company"
}

/** The linked login as the picker shows it: the full name, then "login · email". */
function userLabel(record: EmployeeRecord) {
  const name = record.userFullName?.trim() || record.userName?.trim() || "Selected user"
  const details = [record.userName?.trim(), record.userEmail?.trim()].filter((part, index, all) => part && all.indexOf(part) === index)
  return details.length ? `${name} - ${details.join(" · ")}` : name
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback
}

function dateOnly(value?: string | null) {
  return value ? String(value).slice(0, 10) : ""
}

function filePreviewUrl(file?: { public_url?: string | null; file_url?: string | null; thumbnail_url?: string | null } | null) {
  return file?.public_url?.trim() || file?.file_url?.trim() || file?.thumbnail_url?.trim() || ""
}

/** The record as the form's values. */
function toFormValues(record: EmployeeRecord): EmployeeFormValues {
  return {
    companyId: record.companyId ?? "",
    imageId: record.imageId != null ? String(record.imageId) : "",
    employeeCode: record.employeeCode ?? "",
    employeeName: record.employeeName ?? "",
    designationId: record.designationId ?? "",
    departmentId: record.departmentId ?? "",
    phoneNo: record.phoneNo ?? "",
    email: record.email ?? "",
    gender: record.gender ?? "",
    joiningDate: dateOnly(record.joiningDate),
    nidNo: record.nidNo ?? "",
    address: record.address ?? "",
    remarks: record.remarks ?? "",
    employmentTypeId: record.employmentTypeId ?? "",
    gradeId: record.gradeId ?? "",
    payGroupId: record.payGroupId ?? "",
    workLocationId: record.workLocationId ?? "",
    supervisorId: record.supervisorId ?? "",
    userId: record.userId ?? "",
    dateOfBirth: dateOnly(record.dateOfBirth),
    maritalStatus: record.maritalStatus ?? "",
    taxStatus: record.taxStatus ?? "",
    taxIdentifier: record.taxIdentifier ?? "",
    bankDetails: record.bankDetails ?? "",
    emergencyContact: record.emergencyContact ?? "",
    probationEndDate: dateOnly(record.probationEndDate),
    confirmationDate: dateOnly(record.confirmationDate),
    contractEndDate: dateOnly(record.contractEndDate),
    separationDate: dateOnly(record.separationDate),
    profile: record.profile ?? {},
    isActive: record.isActive !== false,
  }
}

function DeleteConfirmDialog({
  open,
  employee,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  employee: EmployeeRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete employee</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {employee ? getEmployeeLabel(employee) : "এই কর্মী"}
            </span>{" "}
            মুছে ফেলা হবে। স্থায়ীভাবে মোছার আগে Deleted employees তালিকা থেকে ফিরিয়ে আনা যাবে।
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
          <AlertDialogCancel className={HR_CANCEL_BUTTON_CLASS}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={working} className={HR_SAVE_BUTTON_CLASS}>
            {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : null}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function DeletedActionDialog({
  open,
  action,
  employee,
  working,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  action: DeletedEmployeeActionMode
  employee: EmployeeRecord | null
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const title = action === "restore" ? "Restore employee" : "Delete employee permanently"
  const description =
    action === "restore"
      ? "এই কর্মীকে আবার সক্রিয় তালিকায় ফিরিয়ে আনা হবে:"
      : "এই কর্মীর রেকর্ড স্থায়ীভাবে মুছে যাবে, আর ফেরানো যাবে না:"

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {employee ? getEmployeeLabel(employee) : "এই কর্মী"}
            </span>
            ।
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
          <AlertDialogCancel className={HR_CANCEL_BUTTON_CLASS}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={action === "restore" ? "default" : "destructive"}
            onClick={onConfirm}
            disabled={working}
            className={HR_SAVE_BUTTON_CLASS}
          >
            {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : null}
            {action === "restore" ? "Restore" : "Delete permanently"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function PageSkeleton() {
  return (
    <>
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="space-y-2">
            <div className="h-6 w-56 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full max-w-md rounded-full bg-slate-200 dark:bg-slate-800" />
          </div>
        </CardContent>
      </Card>
      <Card className={CARD_CLASS}>
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-900" />
          </div>
        </CardContent>
      </Card>
      <Card className={CARD_CLASS}>
        <CardContent className="px-3 py-2 sm:px-4">
          <div className="h-5 w-44 rounded-full bg-slate-200 dark:bg-slate-800" />
        </CardContent>
      </Card>
    </>
  )
}

export function EmployeeWorkspace({ apiUrl }: { apiUrl: string }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
    typeof window === "undefined" ? "" : readSelectedOrganizationId(),
  )

  const [employees, setEmployees] = useState<EmployeeRecord[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [activeFilters, setActiveFilters] = useState<EmployeeFilterValues>(EMPTY_FILTERS)

  const [deletedEmployees, setDeletedEmployees] = useState<EmployeeRecord[]>([])
  const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
  const [deletedPage, setDeletedPage] = useState(1)
  const [deletedLimit, setDeletedLimit] = useState(5)
  const [deletedFilters, setDeletedFilters] = useState<EmployeeFilterValues>(EMPTY_FILTERS)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [editorLoading, setEditorLoading] = useState(false)
  const [editorSubmitting, setEditorSubmitting] = useState(false)
  const [editorError, setEditorError] = useState("")
  const [editorValues, setEditorValues] = useState<EmployeeFormValues>(EMPTY_FORM_VALUES)
  const [editorCompany, setEditorCompany] = useState<AppComboboxOption | null>(null)
  const [editorDesignation, setEditorDesignation] = useState<AppComboboxOption | null>(null)
  const [editorDepartment, setEditorDepartment] = useState<AppComboboxOption | null>(null)
  const [editorUser, setEditorUser] = useState<AppComboboxOption | null>(null)
  const [editorSupervisor, setEditorSupervisor] = useState<AppComboboxOption | null>(null)
  const [editorPayGroup, setEditorPayGroup] = useState<AppComboboxOption | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState("")
  const [imageUploading, setImageUploading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Goes up whenever the dialog opens or closes, so a slow answer for an earlier one is dropped.
  const editorSessionRef = useRef(0)

  const [statusTarget, setStatusTarget] = useState<EmployeeRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<EmployeeRecord | null>(null)
  const [deleteWorking, setDeleteWorking] = useState(false)
  const [recentlyDeleted, setRecentlyDeleted] = useState<EmployeeRecord | null>(null)
  const [pendingTarget, setPendingTarget] = useState<EmployeeRecord | null>(null)
  const [pendingMode, setPendingMode] = useState<DeletedEmployeeActionMode | null>(null)
  const [pendingWorking, setPendingWorking] = useState(false)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)
  const [upload, setUpload] = useState<EmployeeUploadState | null>(null)
  // Goes up whenever the upload dialog starts on a file or closes, so a slow answer for an earlier one is dropped.
  const uploadSessionRef = useRef(0)

  const organizationId = selectedOrganizationId

  // Which organization's access was last read, and which list request last finished: "loading" and "error" are
  // derived from these instead of set inside the effects (react-hooks/set-state-in-effect).
  const accessKey = JSON.stringify([organizationId, refreshVersion])
  const [loadedAccess, setLoadedAccess] = useState<{
    key: string
    rules: EmployeeAccessRules
    canSaveUpload: boolean
    error: string
  } | null>(null)
  const access = loadedAccess?.rules ?? null
  // The form's HR master data choices, read with the access of the same organization.
  const [loadedSetup, setLoadedSetup] = useState<{ key: string; options: EmployeeSetupOptions } | null>(null)
  const [setupVersion, setSetupVersion] = useState(0)
  const setupOptions = loadedSetup?.key === accessKey ? loadedSetup.options : EMPTY_SETUP_OPTIONS

  const requestKey = JSON.stringify([
    page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion,
  ])
  const [loaded, setLoaded] = useState<{ key: string; organizationId: string; error: string } | null>(null)
  const loading = loaded?.key !== requestKey
  const error = !loading && loaded ? loaded.error : ""

  const handleAuthFailure = useCallback((message: string) => {
    if (!isAuthFailure(message)) return false
    endSession()
    return true
  }, [])

  /** The stored token, or null after sending the user to sign in. */
  const readToken = useCallback(() => {
    const token = window.localStorage.getItem("access_token")
    if (!token) handleAuthFailure("Your session expired. Please sign in again.")
    return token
  }, [handleAuthFailure])

  const closeEditor = useCallback(() => {
    editorSessionRef.current += 1
    setEditorOpen(false)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorCompany(null)
    setEditorDesignation(null)
    setEditorDepartment(null)
    setEditorUser(null)
    setEditorSupervisor(null)
    setEditorPayGroup(null)
    setImagePreviewUrl("")
    setImageUploading(false)
    setEditorError("")
    setEditorLoading(false)
    setEditorSubmitting(false)
    setEditingId(null)
  }, [])

  const closeUpload = useCallback(() => {
    uploadSessionRef.current += 1
    setUpload(null)
  }, [])

  useEffect(() => {
    function handleOrganizationChange(event: Event) {
      const next = (event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()) || ""
      if (next === selectedOrganizationId) return
      setSelectedOrganizationId(next)
      // the pages, the filters and anything open belong to the organization just left
      setPage(1)
      setActiveFilters(EMPTY_FILTERS)
      setDeletedPage(1)
      setDeletedFilters(EMPTY_FILTERS)
      closeEditor()
      closeUpload()
      setStatusTarget(null)
      setDeleteTarget(null)
      setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
    }

    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
  }, [closeEditor, closeUpload, selectedOrganizationId])

  const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

  // What the user may do here; a global admin skips the menu check.
  useEffect(() => {
    const token = readToken()
    if (!token) return

    let cancelled = false
    const user = parseStoredAuthUser(window.localStorage.getItem("auth_user"))
    const request: Promise<EmployeeAccessRules> =
      user?.role === "admin"
        ? Promise.resolve(FULL_ACCESS)
        : fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId, menuName: EMPLOYEE_MENU_NAME })

    // Saving an uploaded file is for the organization's admins, whatever the menu grants.
    Promise.all([request, isOrganizationAdmin({ apiUrl, accessToken: token, user, organizationId })])
      .then(([rules, canSaveUpload]) => {
        if (!cancelled) setLoadedAccess({ key: accessKey, rules, canSaveUpload, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load your employee menu access right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoadedAccess({ key: accessKey, rules: NO_ACCESS, canSaveUpload: false, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, handleAuthFailure, organizationId, readToken])

  const canLoad = loadedAccess?.key === accessKey && loadedAccess.rules.canView
  const canSeeDeleted = Boolean(access?.canView)

  // Back from a list page opened by a link in the form: load its lists again, so what was added there can be picked.
  useEffect(() => {
    if (!editorOpen) return
    const reload = () => {
      if (document.visibilityState === "visible") setSetupVersion((current) => current + 1)
    }
    document.addEventListener("visibilitychange", reload)
    return () => document.removeEventListener("visibilitychange", reload)
  }, [editorOpen])

  // The form's employment types, grades and work locations (active HR master data).
  useEffect(() => {
    if (!canLoad) return

    const token = readToken()
    if (!token) return

    let cancelled = false
    const list = (config: (typeof MASTER_DATA_CONFIGS)[keyof typeof MASTER_DATA_CONFIGS]) =>
      listMasterData({ apiUrl, token, organizationId, config, page: 1, limit: 100, search: "", isActive: "true" })
    const toOptions = (items: Array<{ id: string; code: string; name: string }>) =>
      items.map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` }))

    Promise.all([
      list(MASTER_DATA_CONFIGS.employmentType),
      list(MASTER_DATA_CONFIGS.grade),
      list(MASTER_DATA_CONFIGS.workLocation),
    ])
      .then(([employmentTypes, grades, workLocations]) => {
        if (cancelled) return
        setLoadedSetup({
          key: accessKey,
          options: {
            employmentTypes: toOptions(employmentTypes.items),
            grades: toOptions(grades.items),
            workLocations: toOptions(workLocations.items),
          },
        })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load the employee setup lists right now.")
        if (!handleAuthFailure(message)) toast.error(message)
      })

    return () => {
      cancelled = true
    }
  }, [accessKey, apiUrl, canLoad, handleAuthFailure, organizationId, readToken, setupVersion])

  // Loads the active and the deleted page together; a newer request cancels the older one's result.
  useEffect(() => {
    if (!canLoad) return

    const token = readToken()
    if (!token) return

    let cancelled = false

    Promise.all([
      fetchEmployees({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
      canSeeDeleted
        ? fetchEmployees({
            apiUrl,
            accessToken: token,
            page: deletedPage,
            limit: deletedLimit,
            filters: deletedFilters,
            deletedOnly: true,
            organizationId,
          })
        : null,
    ])
      .then(([active, deleted]) => {
        if (cancelled) return
        setEmployees(active.items)
        setMeta(active.meta)
        setDeletedEmployees(deleted?.items ?? [])
        setDeletedMeta(deleted?.meta ?? null)
        setLoaded({ key: requestKey, organizationId, error: "" })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = errorMessage(caught, "Unable to load employees right now.")
        if (handleAuthFailure(message)) return
        toast.error(message)
        setLoaded({ key: requestKey, organizationId, error: message })
      })

    return () => {
      cancelled = true
    }
  }, [activeFilters, apiUrl, canLoad, canSeeDeleted, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

  // A new employee goes into the company picked in the form: the top bar's company first, or any other company the
  // user has access to (their company permissions; the API checks them, EmployeeEndpoints.EnsureCreateCompanyAsync).
  function openCreateDialog() {
    const companyId = readSelectedCompanyId(organizationId) ?? ""

    const session = ++editorSessionRef.current
    setEditorMode("create")
    setEditorError("")
    setEditingId(null)
    setEditorValues({ ...EMPTY_FORM_VALUES, companyId })
    setEditorCompany(companyId ? { value: companyId, label: "Selected company" } : null)
    setEditorDesignation(null)
    setEditorDepartment(null)
    setEditorUser(null)
    setEditorSupervisor(null)
    setEditorPayGroup(null)
    setImagePreviewUrl("")
    setImageUploading(false)
    setEditorOpen(true)

    if (!companyId) return
    void loadMyCompanies(organizationId).then((mine) => {
      const company = mine?.companies.find((item) => item.id === companyId)
      if (!company || editorSessionRef.current !== session) return
      // only while the user has not picked another company meanwhile
      setEditorCompany((current) => (current?.value === companyId ? { value: companyId, label: companyLabel(company) } : current))
    })
  }

  /** The create form's company choices: the signed-in user's companies in the organization (not cached, R18). */
  const loadCompanyOptions = useCallback<ComboboxLoader>(
    async ({ query }) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const mine = await fetchMyCompanies({ apiUrl, accessToken: token, organizationId })
      const search = query.trim().toLowerCase()
      const items = mine.companies
        .filter((company) =>
          !search ||
          companyLabel(company).toLowerCase().includes(search) ||
          (company.code ?? "").toLowerCase().includes(search),
        )
        .map((company) => ({ value: company.id, label: companyLabel(company) }))
      return { items, hasNextPage: false }
    },
    [apiUrl, organizationId, readToken],
  )

  /** Reads the record into the form: when Edit opens it, and again after a save (R32). */
  const loadEditor = useCallback(async (id: string) => {
    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorLoading(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      const record = await fetchEmployee({ apiUrl, accessToken: token, id, organizationId })
      if (!isCurrent()) return

      setEditorValues(toFormValues(record))
      setEditorCompany(
        record.company
          ? { value: record.company.id, label: companyLabel(record.company) }
          : null,
      )
      setEditorDesignation(
        record.designation
          ? { value: record.designation.id, label: record.designation.designationName?.trim() || "Selected designation" }
          : null,
      )
      setEditorDepartment(
        record.department
          ? { value: record.department.id, label: record.department.departmentName?.trim() || "Selected department" }
          : null,
      )
      setEditorUser(record.userId ? { value: record.userId, label: userLabel(record) } : null)
      setEditorPayGroup(record.payGroupId ? { value: record.payGroupId, label: record.payGroup?.name?.trim() || "Selected pay group" } : null)
      setEditorSupervisor(
        record.supervisorId ? { value: record.supervisorId, label: record.supervisorName?.trim() || "Selected supervisor" } : null,
      )
      setImagePreviewUrl(filePreviewUrl(record.image))
    } catch (caught) {
      if (!isCurrent()) return
      const message = errorMessage(caught, "Unable to load the employee record right now.")
      if (!handleAuthFailure(message)) {
        setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorLoading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const openEditDialog = useCallback((id: string) => {
    editorSessionRef.current += 1
    setEditorMode("edit")
    setEditingId(id)
    setEditorValues(EMPTY_FORM_VALUES)
    setEditorCompany(null)
    setEditorDesignation(null)
    setEditorDepartment(null)
    setEditorUser(null)
    setEditorSupervisor(null)
    setEditorPayGroup(null)
    setImagePreviewUrl("")
    setImageUploading(false)
    setEditorOpen(true)
    void loadEditor(id)
  }, [loadEditor])

  /** The supervisor picker: active employees (not cached, R18), never the employee being edited. */
  const loadSupervisorOptions = useCallback<ComboboxLoader>(
    async (params) => {
      const page = await loadEmployeeOptions({ apiUrl, organizationId }, params)
      return { ...page, items: page.items.filter((item) => item.value !== editingId) }
    },
    [apiUrl, editingId, organizationId],
  )

  const loadPayGroupOptions = useCallback<ComboboxLoader>(
    (params) => loadPayGroups({ apiUrl, organizationId }, params),
    [apiUrl, organizationId],
  )

  const loadDesignationOptions = useCallback<ComboboxLoader>(
    async ({ query, page: lookupPage, limit: lookupLimit }) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchDesignations({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { designationName: query, isActive: "true" },
        organizationId,
      })

      return {
        items: response.items.map((designation) => ({ value: designation.id, label: designation.designationName })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  const loadDepartmentOptions = useCallback<ComboboxLoader>(
    async ({ query, page: lookupPage, limit: lookupLimit }) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      const response = await fetchDepartments({
        apiUrl,
        accessToken: token,
        page: lookupPage,
        limit: lookupLimit,
        filters: { departmentName: query, isActive: "true" },
        organizationId,
      })

      return {
        items: response.items.map((department) => ({ value: department.id, label: department.departmentName })),
        hasNextPage: response.meta.hasNextPage,
      }
    },
    [apiUrl, organizationId, readToken],
  )

  /** The login user picker: the organization's active users not linked to another employee (not cached, R18). */
  const loadUserOptions = useCallback<ComboboxLoader>(
    async ({ query, page: lookupPage, limit: lookupLimit }) => {
      const token = readToken()
      if (!token) return { items: [], hasNextPage: false }

      return fetchEmployeeUserOptions({
        apiUrl,
        accessToken: token,
        organizationId,
        query,
        page: lookupPage,
        limit: lookupLimit,
        employeeId: editingId,
      })
    },
    [apiUrl, editingId, organizationId, readToken],
  )

  const uploadEmployeeImage = useCallback(async (file: File | null | undefined) => {
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.")
      return
    }

    const token = readToken()
    if (!token) return

    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setImageUploading(true)
    try {
      const record = await uploadEmployeeImageFile({ apiUrl, accessToken: token, organizationId, file })
      if (!isCurrent()) return

      setEditorValues((current) => ({ ...current, imageId: String(record.file_id) }))
      setImagePreviewUrl(filePreviewUrl(record))
      toast.success("Image uploaded. It will be saved with the employee.")
    } catch (caught) {
      const message = errorMessage(caught, "Unable to upload the employee image right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      if (isCurrent()) setImageUploading(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  const submitEditor = useCallback(async (values: EmployeeFormValues) => {
    if (!values.companyId.trim()) {
      setEditorError("Select the employee's company.")
      return
    }
    if (!values.employeeCode.trim()) {
      setEditorError("Employee code is required.")
      return
    }
    const personal = values.profile?.general ?? {}
    if (!String(personal.firstName ?? "").trim() || !String(personal.lastName ?? "").trim()) {
      setEditorError("Enter the employee's first name and last name in the Personal section.")
      return
    }

    const session = editorSessionRef.current
    const isCurrent = () => editorSessionRef.current === session

    setEditorSubmitting(true)
    setEditorError("")

    try {
      const token = readToken()
      if (!token) return

      if (editorMode === "create") {
        const created = await createEmployee({ apiUrl, accessToken: token, payload: values, organizationId })
        const selectedCompanyId = readSelectedCompanyId(organizationId) ?? ""
        if (selectedCompanyId && values.companyId !== selectedCompanyId) {
          // the page works in the top bar's company only: say where the employee went; it cannot be opened from here
          toast.success(`Employee created in ${editorCompany?.label ?? "the chosen company"}. Switch to it in the top bar to see them.`)
          if (isCurrent()) closeEditor()
        } else {
          toast.success("Employee created successfully.")
          // R32: the dialog stays open on the new employee, read only (Close | Add New | Edit), read back from the API
          if (isCurrent()) {
            setEditorMode("view")
            setEditingId(created.id)
            void loadEditor(created.id)
          }
        }
      } else if (editingId != null) {
        await updateEmployee({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
        toast.success("Employee updated successfully.")
        if (isCurrent()) {
          setEditorMode("view")
          void loadEditor(editingId)
        }
      }
      // Saved all the same, but no payroll finds an employee without a pay group.
      if (!values.payGroupId.trim()) {
        toast.warning("Pay group is not assigned. Pick it in the Official tab, or payroll will leave this employee out.")
      }

      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to save the employee right now.")
      if (!handleAuthFailure(message)) {
        if (isCurrent()) setEditorError(message)
        toast.error(message)
      }
    } finally {
      if (isCurrent()) setEditorSubmitting(false)
    }
  }, [apiUrl, closeEditor, editingId, editorCompany, editorMode, handleAuthFailure, loadEditor, organizationId, readToken, triggerRefresh])

  const confirmSoftDelete = useCallback(async () => {
    if (!deleteTarget || deleteWorking) return
    setDeleteWorking(true)

    try {
      const token = readToken()
      if (!token) return

      await softDeleteEmployee({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
      setRecentlyDeleted(deleteTarget)
      setDeleteTarget(null)
      toast.success("Employee moved to recently deleted.")
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to delete the employee right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDeleteWorking(false)
    }
  }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const openPendingAction = useCallback((employee: EmployeeRecord, mode: DeletedEmployeeActionMode) => {
    setPendingTarget(employee)
    setPendingMode(mode)
  }, [])

  const confirmPendingAction = useCallback(async () => {
    if (!pendingTarget || !pendingMode || pendingWorking) return
    setPendingWorking(true)

    try {
      const token = readToken()
      if (!token) return

      if (pendingMode === "restore") {
        await restoreEmployee({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Employee restored successfully.")
      } else {
        await permanentlyDeleteEmployee({ apiUrl, accessToken: token, id: pendingTarget.id, organizationId })
        toast.success("Employee deleted permanently.")
      }

      if (recentlyDeleted?.id === pendingTarget.id) setRecentlyDeleted(null)
      setPendingTarget(null)
      setPendingMode(null)
      triggerRefresh()
    } catch (caught) {
      const message = errorMessage(caught, "Unable to complete the delete action right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setPendingWorking(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, pendingMode, pendingTarget, pendingWorking, readToken, recentlyDeleted, triggerRefresh])

  const downloadTemplate = useCallback(async () => {
    const token = readToken()
    if (!token) return

    setDownloadingTemplate(true)
    try {
      const blob = await downloadEmployeeUploadTemplate({ apiUrl, accessToken: token, organizationId })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "employee-upload-template.xlsx"
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (caught) {
      const message = errorMessage(caught, "Unable to download the employee template right now.")
      if (!handleAuthFailure(message)) toast.error(message)
    } finally {
      setDownloadingTemplate(false)
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  /**
   * Adds (or activates) a record the file names, through its own service; Verify again then finds it. `settings`: what the
   * user picked for an HR master-data record (a pay group's frequency), over its setup form's defaults.
   */
  const quickAdd = useCallback(async (
    group: EmployeeUploadMissingGroup,
    item: EmployeeUploadMissingItem,
    settings: Record<string, string>,
  ) => {
    const session = uploadSessionRef.current
    const mark = (state: EmployeeUploadQuickAdd) => {
      if (uploadSessionRef.current !== session) return
      setUpload((current) =>
        current?.phase === "report"
          ? { ...current, quickAdds: { ...current.quickAdds, [quickAddKey(group.kind, item.value)]: state } }
          : current,
      )
    }

    mark({ status: "saving" })
    try {
      const token = readToken()
      if (!token) return

      const call = { apiUrl, accessToken: token, organizationId }
      const id = item.existingId
      const config = findMasterDataConfig(group.kind)
      if (config) {
        const masterCall = { apiUrl, token, organizationId, config }
        if (item.reason === "inactive" && id) {
          await activateMasterData({ ...masterCall, id })
        } else {
          // The file's text is both its name and its code (the API stores codes in upper case, at most 80 characters).
          const name = item.value.trim().replace(/\s+/g, " ")
          await createMasterData({
            ...masterCall,
            values: {
              code: name.slice(0, 80).trim(),
              name,
              nameBn: "",
              isActive: true,
              settings: { ...defaultMasterDataSettings(config), ...settings },
            },
          })
        }
        // The employee form's own lists hold it too.
        setSetupVersion((current) => current + 1)
      } else if (item.reason === "inactive" && id) {
        // The record keeps its own values; only its active flag changes.
        if (group.kind === "department") {
          const department = await fetchDepartment({ ...call, id })
          await updateDepartment({
            ...call,
            id,
            payload: { departmentName: department.departmentName, description: department.description ?? "", isActive: true },
          })
        } else {
          const designation = await fetchDesignation({ ...call, id })
          await updateDesignation({
            ...call,
            id,
            payload: { designationName: designation.designationName, description: designation.description ?? "", isActive: true },
          })
        }
      } else if (group.kind === "department") {
        await createDepartment({ ...call, payload: { departmentName: item.value, description: "", isActive: true } })
      } else {
        await createDesignation({ ...call, payload: { designationName: item.value, description: "", isActive: true } })
      }
      mark({ status: "saved" })
    } catch (caught) {
      const message = errorMessage(caught, `Unable to save the ${group.label.toLowerCase()} right now.`)
      if (handleAuthFailure(message)) return
      mark({ status: "failed", message })
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  /** Step 1: the API checks the file and saves nothing; the dialog shows its answer. */
  const verifyUpload = useCallback(async (file: File, updateExisting: boolean) => {
    const session = ++uploadSessionRef.current
    const isCurrent = () => uploadSessionRef.current === session

    setUpload({ phase: "verifying", file, updateExisting })
    try {
      const token = readToken()
      if (!token) return

      const verified = await verifyEmployeeUpload({ apiUrl, accessToken: token, file, organizationId, updateExisting })
      if (isCurrent()) setUpload({ phase: "verified", file, verified, updateExisting })
    } catch (caught) {
      if (!isCurrent()) return
      if (caught instanceof EmployeeUploadReportError) {
        setUpload({ phase: "report", file, report: caught.report, quickAdds: {}, updateExisting })
        return
      }
      const message = errorMessage(caught, "Unable to check the employee file right now.")
      if (!handleAuthFailure(message)) setUpload({ phase: "failed", file, message, updateExisting })
    }
  }, [apiUrl, handleAuthFailure, organizationId, readToken])

  /** A picked file. Its bytes are copied, so editing it on disk does not break Verify again or Save. */
  const pickUpload = useCallback(async (file: File, updateExisting: boolean) => {
    try {
      await verifyUpload(new File([await file.arrayBuffer()], file.name, { type: file.type }), updateExisting)
    } catch {
      toast.error("The file could not be read. Pick it again.")
    }
  }, [verifyUpload])

  /** Step 2: the API checks the file again, then saves every row or none. */
  const saveUpload = useCallback(async (file: File, verified: EmployeeUploadVerified, updateExisting: boolean) => {
    const session = uploadSessionRef.current
    const isCurrent = () => uploadSessionRef.current === session

    setUpload({ phase: "saving", file, verified, updateExisting })
    try {
      const token = readToken()
      if (!token) return

      const saved = await saveEmployeeUpload({ apiUrl, accessToken: token, file, organizationId, updateExisting })
      toast.success(
        updateExisting
          ? `${saved.inserted} added, ${saved.updated} updated, ${saved.skipped} unchanged.`
          : `${saved.inserted} ${saved.inserted === 1 ? "employee" : "employees"} saved.`,
      )
      if (isCurrent()) closeUpload()
      triggerRefresh()
    } catch (caught) {
      if (caught instanceof EmployeeUploadReportError) {
        if (isCurrent()) setUpload({ phase: "report", file, report: caught.report, quickAdds: {}, updateExisting })
        return
      }
      if (caught instanceof EmployeeUploadForbiddenError) {
        if (isCurrent()) setUpload({ phase: "verified", file, verified, forbidden: true, updateExisting })
        return
      }
      const message = errorMessage(caught, "Unable to save the employees right now.")
      if (handleAuthFailure(message)) return
      toast.error(message)
      if (isCurrent()) setUpload({ phase: "verified", file, verified, updateExisting })
    }
  }, [apiUrl, closeUpload, handleAuthFailure, organizationId, readToken, triggerRefresh])

  const activeTotal = meta?.total ?? employees.length
  const deletedTotal = deletedMeta?.total ?? deletedEmployees.length
  const activeOnPage = employees.filter((employee) => employee.isActive !== false).length

  // The state shown instead of the tables, if any.
  const problem =
    access && !access.canView
      ? {
          title: "Employee access unavailable",
          description:
            loadedAccess?.error || "You do not have permission to view the Employee Setup menu for the selected organization.",
          actionLabel: "Retry",
        }
      : error
        ? { title: "Unable to load employees", description: error, actionLabel: "Try again" }
        : null

  // Nothing of this organization has finished loading yet (also while redirecting to sign-in).
  const starting = !problem && (!access || !loaded || loaded.organizationId !== organizationId)

  const header = (
    <ModulePageHeader
      eyebrow="HR & Payroll"
      title="Employee"
      description="নির্বাচিত কোম্পানির কর্মীদের রেকর্ড তৈরি, দেখা আর হালনাগাদ করুন।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${activeTotal}`, variant: "secondary" },
              { label: `Active ${activeOnPage}` },
              ...(canSeeDeleted ? [{ label: `Deleted ${deletedTotal}` }] : []),
              ...(recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      leadingActions={
        !problem && access?.canView ? (
          <AppBulkUploadMenu
            recordsLabel="employees"
            downloading={downloadingTemplate}
            uploading={upload?.phase === "verifying" || upload?.phase === "saving"}
            onDownload={() => void downloadTemplate()}
            onUpload={(file) => void pickUpload(file, false)}
          />
        ) : undefined
      }
      onCreate={!problem && access?.canCreate ? openCreateDialog : undefined}
      createLabel="New employee"
    />
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className={PAGE_CLASS}>
          {starting ? (
            <PageSkeleton />
          ) : problem ? (
            <>
              {header}
              <EmptyState
                title={problem.title}
                description={problem.description}
                actionLabel={problem.actionLabel}
                onAction={triggerRefresh}
              />
            </>
          ) : (
            <>
              {header}

              {recentlyDeleted ? (
                <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">Recently deleted employee</p>
                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                          {getEmployeeLabel(recentlyDeleted)} was soft deleted and can still be restored.
                        </p>
                      </div>
                      {access?.canDelete ? (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-white dark:border-amber-400/40 dark:bg-transparent dark:text-amber-50"
                            onClick={() => openPendingAction(recentlyDeleted, "restore")}
                          >
                            <Undo2 className="size-3.5" />
                            Restore
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            className="rounded-xl"
                            onClick={() => openPendingAction(recentlyDeleted, "permanent")}
                          >
                            <Trash2 className="size-3.5" />
                            Delete permanently
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <ActiveEmployeesSection
                data={employees}
                meta={meta}
                loading={loading}
                page={page}
                limit={limit}
                filters={activeFilters}
                access={access ?? NO_ACCESS}
                loadDesignationOptions={loadDesignationOptions}
                loadDepartmentOptions={loadDepartmentOptions}
                onFilterChange={(next) => {
                  setActiveFilters(next)
                  setPage(1)
                }}
                onPageChange={setPage}
                onLimitChange={setLimit}
                onEdit={openEditDialog}
                onStatus={setStatusTarget}
                onDelete={setDeleteTarget}
              />

              {canSeeDeleted ? (
                <DeletedEmployeesSection
                  data={deletedEmployees}
                  meta={deletedMeta}
                  loading={loading}
                  page={deletedPage}
                  limit={deletedLimit}
                  filters={deletedFilters}
                  access={access ?? NO_ACCESS}
                  loadDesignationOptions={loadDesignationOptions}
                  loadDepartmentOptions={loadDepartmentOptions}
                  onFilterChange={(next) => {
                    setDeletedFilters(next)
                    setDeletedPage(1)
                  }}
                  onPageChange={setDeletedPage}
                  onLimitChange={setDeletedLimit}
                  onOpenAction={openPendingAction}
                />
              ) : null}
            </>
          )}
        </div>
      </ScrollArea>

      <EmployeeFormDialog
        open={editorOpen}
        mode={editorMode}
        loading={editorLoading}
        submitting={editorSubmitting}
        error={editorError}
        values={editorValues}
        onValuesChange={setEditorValues}
        setupOptions={setupOptions}
        company={editorCompany}
        onCompanyChange={setEditorCompany}
        loadCompanyOptions={loadCompanyOptions}
        designation={editorDesignation}
        onDesignationChange={setEditorDesignation}
        loadDesignationOptions={loadDesignationOptions}
        department={editorDepartment}
        onDepartmentChange={setEditorDepartment}
        loadDepartmentOptions={loadDepartmentOptions}
        user={editorUser}
        onUserChange={setEditorUser}
        loadUserOptions={loadUserOptions}
        supervisor={editorSupervisor}
        onSupervisorChange={setEditorSupervisor}
        loadSupervisorOptions={loadSupervisorOptions}
        payGroup={editorPayGroup}
        onPayGroupChange={setEditorPayGroup}
        loadPayGroupOptions={loadPayGroupOptions}
        imagePreviewUrl={imagePreviewUrl}
        imageUploading={imageUploading}
        onImageUpload={(file) => void uploadEmployeeImage(file)}
        onOpenChange={(open) => {
          if (!open) closeEditor()
        }}
        onSubmit={(values) => void submitEditor(values)}
        onAddNew={access?.canCreate ? openCreateDialog : undefined}
        onEdit={() => {
          setEditorError("")
          setEditorMode("edit")
        }}
      />

      {statusTarget ? (
        <EmployeeLifecycleDialog
          key={statusTarget.id}
          apiUrl={apiUrl}
          employee={{
            id: statusTarget.id,
            label: `${statusTarget.employeeCode} · ${getEmployeeLabel(statusTarget)}`,
            companyId: statusTarget.companyId,
          }}
          canUpdate={access?.canUpdate ?? false}
          onChanged={triggerRefresh}
          onClose={() => setStatusTarget(null)}
        />
      ) : null}

      <EmployeeUploadDialog
        upload={upload}
        canSave={loadedAccess?.canSaveUpload ?? false}
        onQuickAdd={(group, item, settings) => void quickAdd(group, item, settings)}
        onPick={(file) => void pickUpload(file, upload?.updateExisting ?? false)}
        onVerify={() => {
          if (upload) void verifyUpload(upload.file, upload.updateExisting)
        }}
        onUpdateExistingChange={(updateExisting) => {
          if (upload) void verifyUpload(upload.file, updateExisting)
        }}
        onSave={() => {
          if (upload?.phase === "verified") void saveUpload(upload.file, upload.verified, upload.updateExisting)
        }}
        onClose={closeUpload}
      />

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        employee={deleteTarget}
        working={deleteWorking}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={confirmSoftDelete}
      />

      <DeletedActionDialog
        open={Boolean(pendingTarget && pendingMode)}
        action={pendingMode ?? "restore"}
        employee={pendingTarget}
        working={pendingWorking}
        onOpenChange={(open) => {
          if (!open) {
            setPendingTarget(null)
            setPendingMode(null)
          }
        }}
        onConfirm={confirmPendingAction}
      />
    </div>
  )
}
