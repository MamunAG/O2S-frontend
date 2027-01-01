"use client"

// "Type Delete to confirm": the Delete button works only once the word is typed (any case). Stays open on an error.

import { useState, type FormEvent } from "react"
import { Loader2, Trash2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { CONFIRM_WORD, isConfirmed, type ResetTable } from "./reset-hr-payroll.service"

type ResetConfirmDialogProps = {
  title: string
  companyName: string
  totalRows: number
  deletedRows: number
  tables: ResetTable[]
  note?: string
  working: boolean
  error: string
  onCancel: () => void
  onConfirm: (confirmText: string) => void
}

/** Mount it only while it is open, so the box starts empty each time. */
export function ResetConfirmDialog({
  title,
  companyName,
  totalRows,
  deletedRows,
  tables,
  note,
  working,
  error,
  onCancel,
  onConfirm,
}: ResetConfirmDialogProps) {
  const [text, setText] = useState("")
  const ready = isConfirmed(text) && !working

  function submit(event: FormEvent) {
    event.preventDefault()
    if (ready) onConfirm(text)
  }

  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !working) onCancel() }}>
      <AlertDialogContent className="max-h-[95dvh] overflow-y-auto">
        <form onSubmit={submit} className="grid min-w-0 gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">{companyName}</span> কোম্পানির {totalRows.toLocaleString("en-US")}টি রেকর্ড
              {deletedRows ? ` (আগে ডিলিট করা ${deletedRows.toLocaleString("en-US")}টি সহ)` : ""} চিরতরে মুছে যাবে। এগুলো আর ফেরত আনা যাবে না।
            </AlertDialogDescription>
          </AlertDialogHeader>

          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2 text-xs">
            {tables.filter((table) => table.totalRows > 0).map((table) => (
              <li key={table.name} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">{table.name}</span>
                <span className="tabular-nums">{table.totalRows.toLocaleString("en-US")}</span>
              </li>
            ))}
          </ul>
          {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}

          <div className="grid gap-1.5">
            <Label htmlFor="reset-confirm" className="text-xs">
              Type <span className="font-semibold">{CONFIRM_WORD}</span> to confirm
            </Label>
            <Input
              id="reset-confirm"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={CONFIRM_WORD}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              disabled={working}
            />
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={working}>Cancel</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={!ready}>
              {working ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
              Delete
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
