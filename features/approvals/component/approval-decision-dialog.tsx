"use client"

// The comment prompt before a decision: Approve (comment optional), Return for correction / Reject (comment
// required), Withdraw (the submitter's; optional). Also the Submit for approval prompt of a document's screen.

import { useState } from "react"
import { CheckCircle2, Loader2, Send, Undo2, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import type { ApprovalDecision } from "../approvals.types"

export type DecisionKind = ApprovalDecision | "submit"

const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
const CONFIRM_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"

const COPY: Record<DecisionKind, { title: string; button: string; hint: string; required: boolean }> = {
  submit: {
    title: "Submit for approval",
    button: "Submit",
    hint: "প্রথম লেভেলের অনুমোদনকারীরা নোটিফিকেশন পাবেন। সিদ্ধান্ত হওয়া বা আপনি ফিরিয়ে নেওয়া পর্যন্ত ডকুমেন্টটি বদলানো যাবে না।",
    required: false,
  },
  approve: {
    title: "Approve",
    button: "Approve",
    hint: "এরপর পরের লেভেল সিদ্ধান্ত দেবে; শেষ লেভেলের পর ডকুমেন্টটি অনুমোদিত হবে।",
    required: false,
  },
  return: {
    title: "Return for correction",
    button: "Return",
    hint: "ডকুমেন্টটি সংশোধন করে আবার জমা দেওয়ার জন্য জমাদাতার কাছে ফেরত যাবে। কী বদলাতে হবে লিখুন।",
    required: true,
  },
  reject: {
    title: "Reject",
    button: "Reject",
    hint: "বাতিল ডকুমেন্ট লক থাকে, আর আবার জমা দেওয়া যায় না। কারণ লিখুন।",
    required: true,
  },
  cancel: {
    title: "Withdraw the submission",
    button: "Withdraw",
    hint: "ডকুমেন্টটি আবার ড্রাফটে ফিরে যাবে; আর কারও সিদ্ধান্ত লাগবে না।",
    required: false,
  },
}

function Icon({ kind }: { kind: DecisionKind }) {
  const className = "size-4 sm:size-3.5"
  if (kind === "approve") return <CheckCircle2 className={className} />
  if (kind === "reject") return <XCircle className={className} />
  if (kind === "submit") return <Send className={className} />
  return <Undo2 className={className} />
}

export function ApprovalDecisionDialog({
  kind,
  subject,
  working,
  onOpenChange,
  onConfirm,
}: {
  kind: DecisionKind
  /** What is decided on, e.g. "GMT Costing · Basic tee SS26". */
  subject: string
  working: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (comment: string) => void
}) {
  const [comment, setComment] = useState("")
  const copy = COPY[kind]
  const missing = copy.required && !comment.trim()

  return (
    <Dialog open onOpenChange={(open) => !working && onOpenChange(open)}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1rem)] max-w-lg flex-col gap-0 overflow-hidden p-0">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (!missing && !working) onConfirm(comment)
          }}
        >
          <DialogHeader className="gap-0.5 border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription className="truncate" title={subject}>
              {subject}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 space-y-1.5 overflow-y-auto px-6 py-3">
            <label htmlFor="approval-decision-comment" className="block text-sm font-medium">
              Comment{copy.required ? <span className="text-red-600"> *</span> : null}
            </label>
            <Textarea
              id="approval-decision-comment"
              rows={4}
              autoFocus
              maxLength={1000}
              value={comment}
              placeholder={copy.required ? "Required" : "Optional"}
              onChange={(event) => setComment(event.target.value)}
              className="text-sm"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">{copy.hint}</p>
          </div>
          <DialogFooter className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} disabled={working} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={kind === "reject" ? "destructive" : "default"}
              disabled={missing || working}
              className={cn(CONFIRM_BUTTON_CLASS, kind === "approve" && "bg-emerald-600 text-white hover:bg-emerald-700")}
            >
              {working ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <Icon kind={kind} />}
              {copy.button}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
