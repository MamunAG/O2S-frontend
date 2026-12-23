"use client"

import { Loader2 } from "lucide-react"

import { HR_CANCEL_BUTTON_CLASS, HR_DIALOG_BUTTONS_CLASS, HR_SAVE_BUTTON_CLASS } from "./hr-form-dialog"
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

export function HrConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  working,
  destructive,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  working?: boolean
  destructive?: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className={HR_DIALOG_BUTTONS_CLASS}>
          <AlertDialogCancel className={HR_CANCEL_BUTTON_CLASS}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            disabled={working}
            className={HR_SAVE_BUTTON_CLASS}
            onClick={onConfirm}
          >
            {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
