"use client"

// One page access request: who, what and why, and the admin's answer. Mounted per request (key), so the ticks start afresh.

import { useState } from "react"
import { Check, Loader2, ShieldHalf, X } from "lucide-react"
import { toast } from "sonner"

import { formatAuditDateTime } from "@/components/app-audit-columns"
import Link from "@/components/app-link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import type { ApiContext } from "@/features/assistant/assistant.api"

import { decidePageAccessRequest, type PageAccessRequestRecord } from "./page-access-requests.api"
import { PageAccessStatusBadge, requesterLabel } from "./page-access-status"

const EXTRAS = [
  { key: "isInsert", label: "Create" },
  { key: "isUpdate", label: "Update" },
  { key: "isDelete", label: "Delete" },
] as const

const BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"

type Props = {
  ctx: ApiContext
  request: PageAccessRequestRecord
  onClose: () => void
  /** Answered here, or by someone else meanwhile: load the list again. */
  onChanged: () => void
}

export function PageAccessRequestDialog({ ctx, request, onClose, onChanged }: Props) {
  const [extras, setExtras] = useState({ isInsert: false, isUpdate: false, isDelete: false })
  const [note, setNote] = useState("")
  const [working, setWorking] = useState<"approve" | "reject" | null>(null)
  const [error, setError] = useState("")
  const isPending = request.status === "PENDING"
  const name = requesterLabel(request)

  async function decide(approve: boolean) {
    setWorking(approve ? "approve" : "reject")
    setError("")
    try {
      await decidePageAccessRequest(ctx, request.id, approve, { ...extras, note: note.trim() || null, rowVersion: request.rowVersion })
      toast.success(approve ? `${name} can now open ${request.menuName}.` : `${name}'s request was rejected.`)
      onClose()
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "The request could not be answered."
      setError(message)
      toast.error(message)
    } finally {
      setWorking(null)
      onChanged()
    }
  }

  const facts = [
    { label: "User", value: [name, request.userName, request.email].filter((text, index, all) => text && all.indexOf(text) === index).join(" · ") },
    { label: "Page (menu)", value: [request.menuName, request.moduleName].filter(Boolean).join(" · ") },
    ...(request.companyName ? [{ label: "Company", value: request.companyName }] : []),
    { label: "Requested", value: formatAuditDateTime(request.createdDate) },
    { label: "Message", value: request.message || "-" },
    ...(isPending
      ? []
      : [
          { label: "Answered", value: `${request.reviewedByName || "-"} · ${formatAuditDateTime(request.reviewedDate)}` },
          { label: "Note", value: request.reviewNote || "-" },
        ]),
  ]

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !working) onClose() }}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-lg">
        <div className="flex max-h-[90dvh] min-h-0 flex-col">
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle className="flex flex-wrap items-center gap-2">
                Page access request <PageAccessStatusBadge status={request.status} />
              </DialogTitle>
              <DialogDescription>অনুমোদন দিলে ইউজার সঙ্গে সঙ্গে পেজটি খুলতে পারবেন; দুই ক্ষেত্রেই তিনি নোটিফিকেশন ও ইমেইল পাবেন।</DialogDescription>
            </DialogHeader>
          </div>
          <ScrollArea
            className="min-h-0 w-full max-w-full min-w-0 flex-1"
            viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          >
            <div className="space-y-3 px-6 py-3">
              {error ? (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">{error}</p>
              ) : null}
              <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 text-xs dark:divide-white/10 dark:border-white/10">
                {facts.map((fact) => (
                  <div key={fact.label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 px-3 py-1.5">
                    <dt className="text-slate-500 dark:text-slate-400">{fact.label}</dt>
                    <dd className="font-medium whitespace-pre-wrap wrap-anywhere text-slate-950 dark:text-white">{fact.value}</dd>
                  </div>
                ))}
              </dl>
              {isPending ? (
                <>
                  <fieldset disabled={working !== null} className="space-y-1">
                    <legend className="text-sm font-medium">Permission to give</legend>
                    <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs">
                      <label className="flex items-center gap-2"><Checkbox checked disabled /> View</label>
                      {EXTRAS.map(({ key, label }) => (
                        <label key={key} className="flex items-center gap-2">
                          <Checkbox checked={extras[key]} disabled={working !== null} onCheckedChange={(checked) => setExtras((current) => ({ ...current, [key]: checked === true }))} /> {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="space-y-0.5">
                    <label htmlFor="page-access-note" className="block text-sm font-medium">Note to the user (optional)</label>
                    <Textarea id="page-access-note" rows={2} maxLength={1000} value={note} disabled={working !== null} onChange={(event) => setNote(event.target.value)} />
                  </div>
                  <Link
                    href={`/iam/access/menu-permissions?user=${encodeURIComponent(request.userId)}&menu=${encodeURIComponent(request.menuName ?? "")}&organization=${encodeURIComponent(ctx.organizationId)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 underline-offset-2 hover:underline dark:text-sky-300"
                  >
                    <ShieldHalf className="size-3.5" aria-hidden />
                    Open in User menu access
                  </Link>
                </>
              ) : null}
            </div>
          </ScrollArea>
          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter>
              <Button type="button" variant="outline" disabled={working !== null} onClick={onClose} className={BUTTON_CLASS}>{isPending ? "Cancel" : "Close"}</Button>
              {isPending ? (
                <>
                  <Button type="button" variant="destructive" disabled={working !== null} onClick={() => void decide(false)} className={BUTTON_CLASS}>
                    {working === "reject" ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <X className="size-4 sm:size-3.5" />}
                    Reject
                  </Button>
                  <Button type="button" disabled={working !== null} onClick={() => void decide(true)} className={BUTTON_CLASS}>
                    {working === "approve" ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <Check className="size-4 sm:size-3.5" />}
                    Approve
                  </Button>
                </>
              ) : null}
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
