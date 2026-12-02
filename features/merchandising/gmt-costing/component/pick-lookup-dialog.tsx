"use client"

// Picks one lookup (a fabric, a part, ...) and hands it back: Change Fabric / Change GMT Parts.

import { useState } from "react"

import type { AppComboboxLoadParams, AppComboboxOption } from "@/components/app-combobox"
import { AppListPageLink } from "@/components/app-list-page-link"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { CANCEL_BUTTON_CLASS, DIALOG_FOOTER_CLASS, DIALOG_HEADER_CLASS, INPUT_CLASS, LookupCombobox, SAVE_BUTTON_CLASS } from "./gmt-ui"

export function PickLookupDialog({
  open,
  title,
  description,
  loadItems,
  onOpenChange,
  onPick,
  confirmLabel = "Set",
  listPage,
}: {
  open: boolean
  title: string
  description?: string
  loadItems: (params: AppComboboxLoadParams) => Promise<{ items: AppComboboxOption[]; hasNextPage: boolean }>
  onOpenChange: (open: boolean) => void
  onPick: (option: AppComboboxOption) => void
  confirmLabel?: string
  /** The looked-up list's page, linked after the title (opens in a new tab). */
  listPage?: { href: string; label: string }
}) {
  const [picked, setPicked] = useState<AppComboboxOption | null>(null)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setPicked(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className={`${DIALOG_HEADER_CLASS} gap-0.5`}>
          <div className="flex items-center gap-1">
            <DialogTitle>{title}</DialogTitle>
            {listPage ? <AppListPageLink href={listPage.href} label={listPage.label} /> : null}
          </div>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <LookupCombobox
            value={picked ? picked.value : null}
            label={picked?.label ?? ""}
            loadItems={loadItems}
            placeholder="Search..."
            inputClassName={INPUT_CLASS}
            onChange={setPicked}
          />
        </div>
        <DialogFooter className={DIALOG_FOOTER_CLASS}>
          <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            className={SAVE_BUTTON_CLASS}
            disabled={!picked}
            onClick={() => {
              if (picked) onPick(picked)
              setPicked(null)
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
