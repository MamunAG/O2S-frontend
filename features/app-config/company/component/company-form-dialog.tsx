"use client"

import { useRef, type ReactNode } from "react"
import { Loader2, Upload, FileText } from "lucide-react"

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

import type { CompanyFormValues } from "../company.types"

type CompanyFormDialogProps = {
    open: boolean
    loading: boolean
    submitting: boolean
    error: string
    /** "view": the saved company read only, with Add New and Edit beside Close (R32). */
    mode: "create" | "edit" | "view"
    onAddNew?: () => void
    onEdit?: () => void
    values: CompanyFormValues
    onValuesChange: (values: CompanyFormValues) => void
    imagePreviewUrl: string
    imageUploading: boolean
    onOpenChange: (open: boolean) => void
    onImageUpload: (file: File | null | undefined) => void
    onSubmit: (values: CompanyFormValues) => void
    /** Overrides the header (the first company after creating an organization). */
    title?: string
    description?: string
    cancelLabel?: string
    /** false: no Cancel, no close button, Escape / outside clicks ignored (a company is required). */
    dismissible?: boolean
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

export function CompanyFormDialog({
    open,
    loading,
    submitting,
    error,
    mode,
    onAddNew,
    onEdit,
    values: draft,
    onValuesChange,
    imagePreviewUrl,
    imageUploading,
    onOpenChange,
    onImageUpload,
    onSubmit,
    title: titleOverride,
    description: descriptionOverride,
    cancelLabel,
    dismissible = true,
}: CompanyFormDialogProps) {
    const imageInputRef = useRef<HTMLInputElement | null>(null)
    // R32: view mode is read only.
    const viewing = mode === "view"
    const title = titleOverride ?? (mode === "create" ? "Create company" : mode === "edit" ? "Edit company" : draft.name || "Company details")
    const description =
        descriptionOverride ??
        (mode === "create"
            ? "নতুন কোম্পানির তথ্য দিন।"
            : mode === "edit"
              ? "কোম্পানির তথ্য বদলে Save changes চাপুন।"
              : APP_RECORD_VIEW_DESCRIPTION)

    function update<K extends keyof CompanyFormValues>(key: K, value: CompanyFormValues[K]) {
        onValuesChange({ ...draft, [key]: value })
    }

    return (
        <Dialog open={open} onOpenChange={dismissible ? onOpenChange : () => undefined}>
            <DialogContent showCloseButton={dismissible} className="overflow-hidden p-0 sm:max-w-2xl">
                <form
                    className="flex max-h-[95dvh] sm:max-h-[calc(100vh-2rem)] flex-col"
                    onSubmit={(event) => {
                        event.preventDefault()
                        if (!viewing) onSubmit(draft)
                    }}
                >
                    <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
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

                    {/* R32: view mode disables every control in the body. */}
                    <fieldset disabled={viewing} className="contents">
                    <ScrollArea
                        className="min-h-0 w-full min-w-0 max-w-full flex-1"
                        viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
                    >
                        <div className="space-y-4 px-6 py-5">
                            <div className="min-w-0 space-y-0.5">
                                <FieldLabel required>Name</FieldLabel>
                                <Input
                                    value={draft.name}
                                    onChange={(event) => update("name", event.target.value)}
                                    placeholder="Input company name"
                                    disabled={loading || submitting}
                                />
                            </div>

                            <div className="min-w-0 space-y-0.5">
                                <FieldLabel required>Display name</FieldLabel>
                                <Input
                                    value={draft.displayName}
                                    onChange={(event) => update("displayName", event.target.value)}
                                    placeholder="Input company display name"
                                    disabled={loading || submitting}
                                />
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="min-w-0 space-y-0.5">
                                    <FieldLabel>Code</FieldLabel>
                                    <Input
                                        value={draft.code}
                                        onChange={(event) => update("code", event.target.value)}
                                        placeholder="FAC-001"
                                        disabled={loading || submitting}
                                    />
                                </div>

                                <div className="min-w-0 space-y-0.5">
                                    <FieldLabel>Contact</FieldLabel>
                                    <Input
                                        value={draft.contact}
                                        onChange={(event) => update("contact", event.target.value)}
                                        placeholder="Input company contact"
                                        disabled={loading || submitting}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="min-w-0 space-y-0.5">
                                    <FieldLabel>Email</FieldLabel>
                                    <Input
                                        value={draft.email}
                                        onChange={(event) => update("email", event.target.value)}
                                        type="email"
                                        placeholder="company@example.com"
                                        disabled={loading || submitting}
                                    />
                                </div>

                                <div className="min-w-0 space-y-0.5">
                                    <FieldLabel>Address</FieldLabel>
                                    <Input
                                        value={draft.address}
                                        onChange={(event) => update("address", event.target.value)}
                                        placeholder="Input company address"
                                        disabled={loading || submitting}
                                    />
                                </div>
                            </div>

                            <div className="min-w-0 space-y-0.5">
                                <FieldLabel>Company image</FieldLabel>
                                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                                    <div className="grid gap-4 md:grid-cols-[11rem_minmax(0,1fr)] md:items-center">
                                        <div className="overflow-hidden rounded-xl border border-dashed border-slate-200 bg-white dark:border-white/10 dark:bg-slate-950/40">
                                            {imagePreviewUrl ? (
                                                // eslint-disable-next-line @next/next/no-img-element -- O2S file URLs are not configured for next/image
                                                <img
                                                    src={imagePreviewUrl}
                                                    alt="Uploaded company preview"
                                                    className="h-32 w-full object-contain p-2"
                                                />
                                            ) : (
                                                <div className="flex h-32 flex-col items-center justify-center gap-2 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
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
                                                className="rounded-xl"
                                            >
                                                {imageUploading ? (
                                                    <Loader2 className="size-3.5 animate-spin" />
                                                ) : (
                                                    <Upload className="size-3.5" />
                                                )}
                                                {imageUploading ? "Uploading image..." : "Upload image"}
                                            </Button>
                                            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                                                ছবিটি কোম্পানির সাথে সেভ হবে।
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

                            <div className="min-w-0 space-y-0.5">
                                <FieldLabel>Remarks</FieldLabel>
                                <Textarea
                                    value={draft.remarks}
                                    onChange={(event) => update("remarks", event.target.value)}
                                    placeholder="Optional remarks"
                                    rows={4}
                                    disabled={loading || submitting}
                                />
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                                <div className="flex items-center justify-between gap-4">
                                    <div className="space-y-1">
                                        <FieldLabel>Active</FieldLabel>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Active থাকলে কোম্পানিটি অন্যান্য রেকর্ডে বাছাই করা যাবে।
                                        </p>
                                    </div>
                                    <Switch
                                        checked={draft.isActive}
                                        onCheckedChange={(checked) => update("isActive", checked)}
                                        disabled={loading || submitting}
                                    />
                                </div>
                            </div>
                        </div>
                    </ScrollArea>
                    </fieldset>

                    <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
                        <DialogFooter>
                            {dismissible ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => onOpenChange(false)}
                                    className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
                                >
                                    {viewing ? "Close" : (cancelLabel ?? "Cancel")}
                                </Button>
                            ) : null}
                            {viewing && onEdit ? (
                                <AppRecordViewActions
                                    onAddNew={onAddNew}
                                    onEdit={onEdit}
                                    disabled={loading}
                                    addNewClassName="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
                                    editClassName="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
                                />
                            ) : (
                                <Button type="submit" disabled={loading || submitting} className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed">
                                    {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                                    {mode === "create" ? "Save company" : "Save changes"}
                                </Button>
                            )}
                        </DialogFooter>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    )
}
