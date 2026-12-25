"use client"

import type { ReactNode } from "react"
import { FileText, Loader2 } from "lucide-react"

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

import type { ForwarderFormValues } from "../forwarder.types"

type ForwarderFormDialogProps = {
  open: boolean
  loading: boolean
  submitting: boolean
  error: string
  /** "view": the saved record read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  /** Why Edit is off in view mode (no Update); empty = on. */
  editBlockedReason?: string
  values: ForwarderFormValues
  onValuesChange: (values: ForwarderFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: (values: ForwarderFormValues) => void
}

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  )
}

export function ForwarderFormDialog({
  open,
  loading,
  submitting,
  error,
  mode,
  onAddNew,
  onEdit,
  editBlockedReason,
  values: draft,
  onValuesChange,
  onOpenChange,
  onSubmit,
}: ForwarderFormDialogProps) {
  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create forwarder" : mode === "edit" ? "Edit forwarder" : "Forwarder details"
  const description = mode === "create" ? "নতুন ফরওয়ার্ডার যোগ করুন; একই নাম প্রতিষ্ঠানে একবারই রাখা যায়।" : "নির্বাচিত ফরওয়ার্ডার পরিবর্তন করুন।"

  function update<K extends keyof ForwarderFormValues>(key: K, value: ForwarderFormValues[K]) {
    onValuesChange({ ...draft, [key]: value })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-2xl">
        <form
          className="flex max-h-[95dvh] flex-col sm:max-h-[calc(100vh-2rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit(draft)
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pl-6 pr-10 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{viewing ? APP_RECORD_VIEW_DESCRIPTION : description}</DialogDescription>
            </DialogHeader>

            {!loading && error ? (
              <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error}
              </div>
            ) : null}
          </div>

          {/* R32: view mode disables every control in the body. */}
          <fieldset disabled={viewing} className="contents">
            <ScrollArea className="min-h-0 flex-1">
              <div className="space-y-4 px-6 py-5">
                <div className="space-y-2">
                  <FieldLabel required>Name</FieldLabel>
                  <Input
                    value={draft.name}
                    onChange={(event) => update("name", event.target.value)}
                    placeholder="Input forwarder name"
                    maxLength={100}
                    disabled={disabled}
                  />
                </div>
  
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <FieldLabel>Contact Person</FieldLabel>
                    <Input
                      value={draft.contactPerson}
                      onChange={(event) => update("contactPerson", event.target.value)}
                      placeholder="Input contact person"
                      maxLength={100}
                      disabled={disabled}
                    />
                  </div>
                  <div className="space-y-2">
                    <FieldLabel>Phone</FieldLabel>
                    <Input
                      value={draft.phone}
                      onChange={(event) => update("phone", event.target.value)}
                      placeholder="Input phone"
                      maxLength={50}
                      disabled={disabled}
                    />
                  </div>
                </div>
  
                <div className="space-y-2">
                  <FieldLabel>Email</FieldLabel>
                  <Input
                    type="email"
                    value={draft.email}
                    onChange={(event) => update("email", event.target.value)}
                    placeholder="Input email"
                    maxLength={100}
                    disabled={disabled}
                  />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel>Address</FieldLabel>
                  <Textarea
                    value={draft.address}
                    onChange={(event) => update("address", event.target.value)}
                    placeholder="Optional address"
                    maxLength={500}
                    rows={2}
                    disabled={disabled}
                  />
                </div>
  
                <div className="space-y-2">
                  <FieldLabel>Description</FieldLabel>
                  <Textarea
                    value={draft.description}
                    onChange={(event) => update("description", event.target.value)}
                    placeholder="Optional description"
                    maxLength={500}
                    rows={4}
                    disabled={disabled}
                  />
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FieldLabel>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        শুধু সক্রিয় ফরওয়ার্ডার শিপমেন্টের ড্রপডাউনে দেখা যায়।
                      </p>
                    </div>
                    <Switch
                      checked={draft.isActive}
                      onCheckedChange={(checked) => update("isActive", checked)}
                      disabled={disabled}
                    />
                  </div>
                </div>
              </div>
            </ScrollArea>
          </fieldset>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20">
                {viewing ? "Close" : "Cancel"}
              </Button>
              {viewing && onEdit ? (
                <AppRecordViewActions
                  onAddNew={onAddNew}
                  onEdit={onEdit}
                  editBlockedReason={editBlockedReason}
                  disabled={loading}
                  addNewClassName="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
                  editClassName="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
                />
              ) : (
                <Button type="submit" disabled={disabled} className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed">
                  {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
                  {mode === "create" ? "Save forwarder" : "Save changes"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
