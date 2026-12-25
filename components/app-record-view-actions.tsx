"use client"

import { Pencil, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * R32: an entry dialog's footer buttons in view mode, after its Close: **Add New** (an empty create form in the same
 * dialog; left out without `onAddNew`, e.g. the user has no Create) and **Edit** (the record's edit form). While the record
 * cannot be edited, Edit looks disabled and says why on hover (`editBlockedReason`); it stays hoverable for that, so it is
 * `aria-disabled` rather than `disabled`. A record that can never be changed (a loan) passes no `onEdit`: no Edit button. Give the buttons the footer's own Cancel / Save classes (R16, R30).
 */
export function AppRecordViewActions({
  onAddNew,
  onEdit,
  editBlockedReason = "",
  disabled = false,
  addNewClassName,
  editClassName,
}: {
  onAddNew?: () => void
  onEdit?: () => void
  /** Why the record cannot be edited now (locked, approved, used by a payroll, no Update); empty = it can. */
  editBlockedReason?: string
  /** While the record loads. */
  disabled?: boolean
  addNewClassName?: string
  editClassName?: string
}) {
  const blocked = Boolean(editBlockedReason)
  return (
    <>
      {onAddNew ? (
        <Button type="button" variant="outline" className={addNewClassName} disabled={disabled} onClick={onAddNew}>
          <Plus className="size-4 sm:size-3.5" />
          Add New
        </Button>
      ) : null}
      {onEdit ? (
        <Button
          type="button"
          className={cn(editClassName, blocked && "cursor-not-allowed opacity-50 hover:bg-primary")}
          disabled={disabled}
          aria-disabled={blocked || undefined}
          title={editBlockedReason || undefined}
          onClick={blocked ? undefined : onEdit}
        >
          <Pencil className="size-4 sm:size-3.5" />
          Edit
        </Button>
      ) : null}
    </>
  )
}

/** R32 / R34: the description of an entry dialog in view mode. */
export const APP_RECORD_VIEW_DESCRIPTION = "সেভ হয়েছে। বদলাতে Edit, নতুন যোগ করতে Add New চাপুন।"
