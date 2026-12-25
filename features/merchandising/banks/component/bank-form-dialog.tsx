"use client"

import type { ReactNode } from "react"
import { FileText, Loader2 } from "lucide-react"

import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxLoadResult,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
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

import type { BankFormValues } from "../bank.types"

type BankFormDialogProps = {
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
  values: BankFormValues
  onValuesChange: (values: BankFormValues) => void
  /** The Country picker's pages. */
  loadCountryOptions: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<AppComboboxOption>>
  onOpenChange: (open: boolean) => void
  onSubmit: (values: BankFormValues) => void
}

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-medium">
      {children}
      {required ? <span className="text-destructive"> *</span> : null}
    </label>
  )
}

export function BankFormDialog({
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
  loadCountryOptions,
  onOpenChange,
  onSubmit,
}: BankFormDialogProps) {
  // R32: view mode is read only.
  const viewing = mode === "view"
  const disabled = loading || submitting || viewing
  const title = mode === "create" ? "Create bank" : mode === "edit" ? "Edit bank" : "Bank details"
  const description = mode === "create" ? "নতুন ব্যাংক (শাখা) যোগ করুন; একই ব্যাংক ও শাখা প্রতিষ্ঠানে একবারই রাখা যায়।" : "নির্বাচিত ব্যাংক পরিবর্তন করুন।"

  function update<K extends keyof BankFormValues>(key: K, value: BankFormValues[K]) {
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
            <ScrollArea
              className="min-h-0 w-full min-w-0 max-w-full flex-1"
              viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
            >
              <div className="grid gap-x-3 gap-y-3 px-6 py-5 sm:grid-cols-2">
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel required>Bank</FieldLabel>
                  <Input
                    value={draft.name}
                    onChange={(event) => update("name", event.target.value)}
                    placeholder="e.g. Dutch-Bangla Bank PLC"
                    maxLength={150}
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Branch</FieldLabel>
                  <Input
                    value={draft.branchName}
                    onChange={(event) => update("branchName", event.target.value)}
                    placeholder="e.g. Motijheel (empty = the bank itself)"
                    maxLength={100}
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>SWIFT / BIC</FieldLabel>
                  <Input
                    value={draft.swiftCode}
                    onChange={(event) => update("swiftCode", event.target.value)} onBlur={() => update("swiftCode", draft.swiftCode.trim().toUpperCase())}
                    placeholder="8 or 11 letters / digits"
                    maxLength={11}
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Routing No.</FieldLabel>
                  <Input
                    value={draft.routingNo}
                    onChange={(event) => update("routingNo", event.target.value)}
                    placeholder="Optional routing number"
                    maxLength={20}
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <FieldLabel>Country</FieldLabel>
                    <AppListPageLink href="/app-config/data/countries" label="country" />
                  </div>
                  <AppCombobox
                    value={draft.country}
                    onValueChange={(country) => update("country", country)}
                    loadItems={loadCountryOptions}
                    initialLimit={20}
                    searchLimit={20}
                    placeholder="Search country"
                    emptyMessage="No countries found."
                    showClear={Boolean(draft.country)}
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Contact Person</FieldLabel>
                  <Input
                    value={draft.contactPerson}
                    onChange={(event) => update("contactPerson", event.target.value)}
                    placeholder="Optional contact person"
                    maxLength={100}
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Phone</FieldLabel>
                  <Input
                    value={draft.phone}
                    onChange={(event) => update("phone", event.target.value)}
                    placeholder="Optional phone"
                    maxLength={50}
                    disabled={disabled}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <FieldLabel>Email</FieldLabel>
                  <Input type="email"
                    value={draft.email}
                    onChange={(event) => update("email", event.target.value)}
                    placeholder="Optional email"
                    maxLength={100}
                    disabled={disabled}
                  />
                </div>
  
                <div className="min-w-0 space-y-0.5 sm:col-span-2">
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
  
                <div className="min-w-0 space-y-0.5 sm:col-span-2">
                  <FieldLabel>Description</FieldLabel>
                  <Textarea
                    value={draft.description}
                    onChange={(event) => update("description", event.target.value)}
                    placeholder="Optional description"
                    maxLength={500}
                    rows={3}
                    disabled={disabled}
                  />
                </div>
  
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:col-span-2 dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <FieldLabel>Active</FieldLabel>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        শুধু সক্রিয় ব্যাংক এলসি, পিআই, প্রাপ্তি ও পেমেন্টের ড্রপডাউনে দেখা যায়।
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
                  {mode === "create" ? "Save bank" : "Save changes"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
