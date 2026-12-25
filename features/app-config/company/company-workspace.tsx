"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, Plus, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { ModulePageHeader } from "@/components/module-page-header"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"

import { ActiveCompanySection } from "./component/active-company-section"
import { DeletedCompanySection, type DeletedCompanyActionMode } from "./component/deleted-company-section"
import { CompanyFormDialog } from "./component/company-form-dialog"
import {
    createCompany,
    fetchCompanies,
    fetchCompany,
    permanentlyDeleteCompany,
    restoreCompany,
    softDeleteCompany,
    updateCompany,
    uploadCompanyImageFile,
} from "./company.service"
import {
    EMPTY_FILTERS,
    EMPTY_FORM_VALUES,
    type CompanyFilterValues,
    type CompanyFormValues,
    type CompanyRecord,
    type PaginationMeta,
} from "./company.types"
import { endSession } from "@/lib/auth-session"

// "view": where a save lands (R32): the saved company read only, with Add New and Edit beside Close.
type CompanyEditorMode = "create" | "edit" | "view"

const CARD_CLASS =
    "overflow-hidden border-white/60 bg-white/85 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur dark:border-white/10 dark:bg-slate-950/75"

function getCompanyLabel(company: CompanyRecord) {
    return company.displayName?.trim() || company.name
}

function getCompanyImagePreviewUrl(company: CompanyRecord) {
    return (
        company.image?.public_url?.trim() ||
        company.image?.file_url?.trim() ||
        company.image?.thumbnail_url?.trim() ||
        company.image?.file_path?.trim() ||
        ""
    )
}

function isAuthFailure(message: string) {
    const lower = message.toLowerCase()
    return lower.includes("session expired") || lower.includes("unauthorized")
}

function errorMessage(caught: unknown, fallback: string) {
    return caught instanceof Error ? caught.message : fallback
}

function EmptyState({
    title,
    description,
    actionLabel,
    onAction,
}: {
    title: string
    description: string
    actionLabel: string
    onAction: () => void
}) {
    return (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/75 px-6 py-12 text-center shadow-[0_20px_80px_rgba(15,23,42,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-950/60">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                <Plus className="size-5" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3>
            <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
            <Button type="button" onClick={onAction} className="mt-6 rounded-xl">
                {actionLabel}
            </Button>
        </div>
    )
}

function DeleteConfirmDialog({
    open,
    company,
    working,
    onOpenChange,
    onConfirm,
}: {
    open: boolean
    company: CompanyRecord | null
    working: boolean
    onOpenChange: (open: boolean) => void
    onConfirm: () => void
}) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete company</AlertDialogTitle>
                    <AlertDialogDescription>
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                            {company ? getCompanyLabel(company) : "এই কোম্পানি"}
                        </span>{" "}
                        মুছে ফেলা হবে। স্থায়ীভাবে মোছার আগে Deleted companies থেকে আবার ফিরিয়ে আনা যাবে।
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed">Cancel</AlertDialogCancel>
                    <AlertDialogAction className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed" variant="destructive" onClick={onConfirm} disabled={working}>
                        {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : null}
                        Delete
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}

function RecentlyDeletedDialog({
    open,
    action,
    company,
    working,
    onOpenChange,
    onConfirm,
}: {
    open: boolean
    action: DeletedCompanyActionMode
    company: CompanyRecord | null
    working: boolean
    onOpenChange: (open: boolean) => void
    onConfirm: () => void
}) {
    const title = action === "restore" ? "Restore company" : "Delete company permanently"
    const description =
        action === "restore"
            ? "আবার চালু তালিকায় ফিরে আসবে।"
            : "স্থায়ীভাবে মুছে যাবে, আর ফিরিয়ে আনা যাবে না।"

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                            {company ? getCompanyLabel(company) : "এই কোম্পানি"}
                        </span>{" "}
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed">Cancel</AlertDialogCancel>
                    <AlertDialogAction className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed" variant={action === "restore" ? "default" : "destructive"} onClick={onConfirm} disabled={working}>
                        {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : null}
                        {action === "restore" ? "Restore" : "Delete permanently"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}

function WorkspaceSkeleton() {
    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
                <div className="space-y-4 p-2 sm:p-3 lg:p-4">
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
                                <div className="h-5 w-40 rounded-full bg-slate-200 dark:bg-slate-800" />
                                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                    <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                                    <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                                    <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                                </div>
                                <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-900" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className={CARD_CLASS}>
                        <CardContent className="p-6">
                            <div className="space-y-3">
                                <div className="h-5 w-44 rounded-full bg-slate-200 dark:bg-slate-800" />
                                <div className="h-40 rounded-2xl bg-slate-100 dark:bg-slate-900" />
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </ScrollArea>
        </div>
    )
}

export function CompanyWorkspace({ apiUrl }: { apiUrl: string }) {

    const [refreshVersion, setRefreshVersion] = useState(0)
    const [selectedOrganizationId, setSelectedOrganizationId] = useState(() =>
        typeof window === "undefined" ? "" : readSelectedOrganizationId(),
    )

    const [companies, setCompanies] = useState<CompanyRecord[]>([])
    const [meta, setMeta] = useState<PaginationMeta | null>(null)
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [activeFilters, setActiveFilters] = useState<CompanyFilterValues>(EMPTY_FILTERS)

    const [deletedCompanies, setDeletedCompanies] = useState<CompanyRecord[]>([])
    const [deletedMeta, setDeletedMeta] = useState<PaginationMeta | null>(null)
    const [deletedPage, setDeletedPage] = useState(1)
    const [deletedLimit, setDeletedLimit] = useState(5)
    const [deletedFilters, setDeletedFilters] = useState<CompanyFilterValues>(EMPTY_FILTERS)

    const [editorOpen, setEditorOpen] = useState(false)
    const [editorMode, setEditorMode] = useState<CompanyEditorMode>("create")
    const [editorLoading, setEditorLoading] = useState(false)
    const [editorSubmitting, setEditorSubmitting] = useState(false)
    const [editorError, setEditorError] = useState("")
    const [editorValues, setEditorValues] = useState<CompanyFormValues>(EMPTY_FORM_VALUES)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [imagePreviewUrl, setImagePreviewUrl] = useState("")
    const [imageUploading, setImageUploading] = useState(false)

    const [deleteTarget, setDeleteTarget] = useState<CompanyRecord | null>(null)
    const [deleteWorking, setDeleteWorking] = useState(false)
    const [recentlyDeletedCompany, setRecentlyDeletedCompany] = useState<CompanyRecord | null>(null)
    const [pendingActionTarget, setPendingActionTarget] = useState<CompanyRecord | null>(null)
    const [pendingActionMode, setPendingActionMode] = useState<DeletedCompanyActionMode | null>(null)
    const [pendingActionWorking, setPendingActionWorking] = useState(false)

    const organizationId = selectedOrganizationId || undefined

    // Everything the two lists depend on. `loaded` records which request last finished, so "loading" and
    // "error" are derived instead of set inside the effect (react-hooks/set-state-in-effect).
    const requestKey = JSON.stringify([
        page, limit, activeFilters, deletedPage, deletedLimit, deletedFilters, organizationId, refreshVersion,
    ])
    const [loaded, setLoaded] = useState<{ key: string; error: string } | null>(null)
    const loading = loaded?.key !== requestKey
    const error = !loading && loaded ? loaded.error : ""

    const handleAuthFailure = useCallback(
        (message: string) => {
            if (!isAuthFailure(message)) return false

            endSession()
            return true
        },
        [],
    )

    /** The stored token, or null after sending the user to sign in. */
    const readToken = useCallback(() => {
        const token = window.localStorage.getItem("access_token")
        if (!token) handleAuthFailure("Your session expired. Please sign in again.")
        return token
    }, [handleAuthFailure])

    useEffect(() => {
        function handleOrganizationChange(event: Event) {
            const next = event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()
            setSelectedOrganizationId(next || "")
        }

        window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
        return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, handleOrganizationChange)
    }, [])

    const triggerRefresh = useCallback(() => setRefreshVersion((current) => current + 1), [])

    // Loads the active and the deleted page together; a newer request cancels the older one's result.
    useEffect(() => {
        const token = readToken()
        if (!token) return

        let cancelled = false

        Promise.all([
            fetchCompanies({ apiUrl, accessToken: token, page, limit, filters: activeFilters, organizationId }),
            fetchCompanies({
                apiUrl,
                accessToken: token,
                page: deletedPage,
                limit: deletedLimit,
                filters: deletedFilters,
                deletedOnly: true,
                organizationId,
            }),
        ])
            .then(([active, deleted]) => {
                if (cancelled) return
                setCompanies(active.items)
                setMeta(active.meta)
                setDeletedCompanies(deleted.items)
                setDeletedMeta(deleted.meta)
                setLoaded({ key: requestKey, error: "" })
            })
            .catch((caught: unknown) => {
                if (cancelled) return
                const message = errorMessage(caught, "Unable to load company data right now.")
                if (handleAuthFailure(message)) return
                toast.error(message)
                setLoaded({ key: requestKey, error: message })
            })

        return () => {
            cancelled = true
        }
    }, [apiUrl, activeFilters, deletedFilters, deletedLimit, deletedPage, handleAuthFailure, limit, organizationId, page, readToken, requestKey])

    function openCreateDialog() {
        setEditorMode("create")
        setEditorError("")
        setEditingId(null)
        setEditorValues(EMPTY_FORM_VALUES)
        setImagePreviewUrl("")
        setEditorOpen(true)
    }

    // R32: loads a company into the open dialog, as its edit form or (after a save) its read-only view
    const openRecord = useCallback(async (id: string, mode: CompanyEditorMode) => {
        setEditorMode(mode)
        setEditingId(id)
        // After a save the form keeps its values until the stored record arrives (no empty flash)
        if (mode !== "view") {
            setEditorValues(EMPTY_FORM_VALUES)
            setImagePreviewUrl("")
        }
        setEditorOpen(true)
        setEditorLoading(true)
        setEditorError("")

        try {
            const token = readToken()
            if (!token) return

            const rec = await fetchCompany({ apiUrl, accessToken: token, id, organizationId })
            setEditorValues({
                name: rec.name ?? "",
                displayName: rec.displayName ?? "",
                code: rec.code ?? "",
                contact: rec.contact ?? "",
                email: rec.email ?? "",
                imageId: rec.imageId ?? "",
                address: rec.address ?? "",
                remarks: rec.remarks ?? "",
                isActive: rec.isActive !== false,
            })
            setImagePreviewUrl(getCompanyImagePreviewUrl(rec))
        } catch (caught) {
            const message = errorMessage(caught, "Unable to load the selected company.")
            if (!handleAuthFailure(message)) {
                setEditorError(message)
                toast.error(message)
            }
        } finally {
            setEditorLoading(false)
        }
    }, [apiUrl, handleAuthFailure, organizationId, readToken])

    const openEditDialog = useCallback((id: string) => openRecord(id, "edit"), [openRecord])

    const submitEditor = useCallback(async (values: CompanyFormValues) => {
        if (!values.name.trim()) {
            setEditorError("Company name is required.")
            return
        }

        if (!values.displayName.trim()) {
            setEditorError("Company display name is required.")
            return
        }

        setEditorSubmitting(true)
        setEditorError("")

        try {
            const token = readToken()
            if (!token) return

            let savedId: string | null = null
            if (editorMode === "create") {
                const created = await createCompany({ apiUrl, accessToken: token, payload: values, organizationId })
                toast.success("Company created successfully.")
                savedId = String(created.id)
            } else if (editingId != null) {
                await updateCompany({ apiUrl, accessToken: token, id: editingId, payload: values, organizationId })
                toast.success("Company updated successfully.")
                savedId = editingId
            }

            triggerRefresh()
            // R32: the dialog stays open on the saved company, read only (Close | Add New | Edit), read back from the API
            if (savedId) {
                setEditorSubmitting(false)
                void openRecord(savedId, "view")
            }
        } catch (caught) {
            const message = errorMessage(caught, "Unable to save the company right now.")
            if (!handleAuthFailure(message)) {
                setEditorError(message)
                toast.error(message)
            }
        } finally {
            setEditorSubmitting(false)
        }
    }, [apiUrl, editingId, editorMode, handleAuthFailure, openRecord, organizationId, readToken, triggerRefresh])

    const uploadCompanyImage = useCallback(async (file: File | null | undefined) => {
        if (!file) return

        if (!file.type.startsWith("image/")) {
            toast.error("Please choose an image file.")
            return
        }

        setImageUploading(true)

        try {
            const token = readToken()
            if (!token) return

            const fileRecord = await uploadCompanyImageFile({ apiUrl, accessToken: token, file })
            setEditorValues((current) => ({ ...current, imageId: String(fileRecord.file_id) }))
            setImagePreviewUrl(
                fileRecord.public_url?.trim() || fileRecord.file_url?.trim() || fileRecord.thumbnail_url?.trim() || "",
            )
            toast.success("Company image uploaded. It will be saved with the company.")
        } catch (caught) {
            const message = errorMessage(caught, "Unable to upload the company image right now.")
            if (!handleAuthFailure(message)) toast.error(message)
        } finally {
            setImageUploading(false)
        }
    }, [apiUrl, handleAuthFailure, readToken])

    const confirmSoftDelete = useCallback(async () => {
        if (!deleteTarget || deleteWorking) return
        setDeleteWorking(true)

        try {
            const token = readToken()
            if (!token) return

            await softDeleteCompany({ apiUrl, accessToken: token, id: deleteTarget.id, organizationId })
            setRecentlyDeletedCompany(deleteTarget)
            setDeleteTarget(null)
            toast.success("Company moved to recently deleted.")
            triggerRefresh()
        } catch (caught) {
            const message = errorMessage(caught, "Unable to delete the company right now.")
            if (!handleAuthFailure(message)) toast.error(message)
        } finally {
            setDeleteWorking(false)
        }
    }, [apiUrl, deleteTarget, deleteWorking, handleAuthFailure, organizationId, readToken, triggerRefresh])

    function openPendingActionDialog(company: CompanyRecord, action: DeletedCompanyActionMode) {
        setPendingActionTarget(company)
        setPendingActionMode(action)
    }

    const confirmPendingAction = useCallback(async () => {
        if (!pendingActionTarget || !pendingActionMode || pendingActionWorking) return
        setPendingActionWorking(true)

        try {
            const token = readToken()
            if (!token) return

            if (pendingActionMode === "restore") {
                await restoreCompany({ apiUrl, accessToken: token, id: pendingActionTarget.id, organizationId })
                toast.success("Company restored successfully.")
            } else {
                await permanentlyDeleteCompany({ apiUrl, accessToken: token, id: pendingActionTarget.id, organizationId })
                toast.success("Company deleted permanently.")
            }

            if (recentlyDeletedCompany?.id === pendingActionTarget.id) setRecentlyDeletedCompany(null)
            setPendingActionTarget(null)
            setPendingActionMode(null)
            triggerRefresh()
        } catch (caught) {
            const message = errorMessage(caught, "Unable to complete the delete action right now.")
            if (!handleAuthFailure(message)) toast.error(message)
        } finally {
            setPendingActionWorking(false)
        }
    }, [apiUrl, handleAuthFailure, organizationId, pendingActionMode, pendingActionTarget, pendingActionWorking, readToken, recentlyDeletedCompany, triggerRefresh])

    const activeTotal = meta?.total ?? companies.length
    const deletedTotal = deletedMeta?.total ?? deletedCompanies.length
    const activeOnPage = companies.filter((company) => company.isActive !== false).length

    // Nothing has finished loading yet (also while redirecting to sign-in).
    if (!loaded) {
        return <WorkspaceSkeleton />
    }

    const header = (
        <ModulePageHeader
            eyebrow="App configuration"
            title="Company Setup"
            description="কোম্পানির তথ্য যোগ করুন, দেখুন ও বদলান।"
            badges={
                error
                    ? []
                    : [
                          { label: `Total ${activeTotal}`, variant: "secondary" },
                          { label: `Active ${activeOnPage}` },
                          { label: `Deleted ${deletedTotal}` },
                          ...(recentlyDeletedCompany ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
                      ]
            }
            onRefresh={triggerRefresh}
            onCreate={error ? undefined : openCreateDialog}
            createLabel="New company"
        />
    )

    if (error) {
        return (
            <div className="space-y-4 p-2 sm:p-3 lg:p-4">
                {header}
                <EmptyState title="Unable to load companies" description={error} actionLabel="Try again" onAction={triggerRefresh} />
            </div>
        )
    }

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
                <div className="space-y-4 p-2 sm:p-3 lg:p-4">
                    {header}

                    {recentlyDeletedCompany ? (
                        <Card className="border-amber-200 bg-amber-50/80 shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                            <CardContent className="p-4 sm:p-5">
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="space-y-1">
                                        <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">
                                            Recently deleted company
                                        </p>
                                        <p className="text-sm text-amber-900/80 dark:text-amber-100/85">
                                            {getCompanyLabel(recentlyDeletedCompany)} was soft deleted and can still be restored.
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-white dark:border-amber-400/40 dark:bg-transparent dark:text-amber-50"
                                            onClick={() => openPendingActionDialog(recentlyDeletedCompany, "restore")}
                                        >
                                            <Undo2 className="size-3.5" />
                                            Restore
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            className="rounded-xl"
                                            onClick={() => openPendingActionDialog(recentlyDeletedCompany, "permanent")}
                                        >
                                            <Trash2 className="size-3.5" />
                                            Delete permanently
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ) : null}

                    <ActiveCompanySection
                        data={companies}
                        meta={meta}
                        loading={loading}
                        page={page}
                        limit={limit}
                        filters={activeFilters}
                        onFilterChange={(next) => {
                            setActiveFilters(next)
                            setPage(1)
                        }}
                        onPageChange={setPage}
                        onLimitChange={setLimit}
                        onEdit={openEditDialog}
                        onDelete={setDeleteTarget}
                    />

                    <DeletedCompanySection
                        data={deletedCompanies}
                        meta={deletedMeta}
                        loading={loading}
                        page={deletedPage}
                        limit={deletedLimit}
                        filters={deletedFilters}
                        onFilterChange={(next) => {
                            setDeletedFilters(next)
                            setDeletedPage(1)
                        }}
                        onPageChange={setDeletedPage}
                        onLimitChange={setDeletedLimit}
                        onOpenAction={openPendingActionDialog}
                    />
                </div>
            </ScrollArea>

            <CompanyFormDialog
                open={editorOpen}
                loading={editorLoading}
                submitting={editorSubmitting}
                error={editorError}
                mode={editorMode}
                values={editorValues}
                onValuesChange={setEditorValues}
                imagePreviewUrl={imagePreviewUrl}
                imageUploading={imageUploading}
                onOpenChange={(open) => {
                    setEditorOpen(open)

                    if (!open) {
                        setEditorValues(EMPTY_FORM_VALUES)
                        setImagePreviewUrl("")
                        setEditorError("")
                        setEditorLoading(false)
                        setEditorSubmitting(false)
                        setEditingId(null)
                    }
                }}
                onImageUpload={uploadCompanyImage}
                onSubmit={submitEditor}
                onAddNew={openCreateDialog}
                onEdit={() => {
                    setEditorError("")
                    setEditorMode("edit")
                }}
            />

            <DeleteConfirmDialog
                open={Boolean(deleteTarget)}
                company={deleteTarget}
                working={deleteWorking}
                onOpenChange={(open) => {
                    if (!open) setDeleteTarget(null)
                }}
                onConfirm={confirmSoftDelete}
            />

            <RecentlyDeletedDialog
                open={Boolean(pendingActionTarget && pendingActionMode)}
                action={pendingActionMode ?? "restore"}
                company={pendingActionTarget}
                working={pendingActionWorking}
                onOpenChange={(open) => {
                    if (!open) {
                        setPendingActionTarget(null)
                        setPendingActionMode(null)
                    }
                }}
                onConfirm={confirmPendingAction}
            />
        </div>
    )
}
