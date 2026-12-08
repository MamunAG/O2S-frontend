"use client"

import { useRef, useState, type ReactNode } from "react"
import { Ban, Download, FileText, Loader2, Paperclip, Send, X } from "lucide-react"

import { AppDatePicker } from "@/components/app-date-picker"
import { AppSelect } from "@/components/app-select"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import { APPROVAL_FEEDBACK_TYPES, isApprovedDecision, splitOptions, todayValue, type ApprovalRoundValues } from "../approval.types"

/** send = a new round; dispatch = correct a round's dispatch; feedback = the buyer's decision; cancel = the request. */
export type ApprovalRoundStep = "send" | "dispatch" | "feedback" | "cancel"

const FIELD_CLASS = "min-w-0 space-y-0.5"
const INPUT_CLASS = "h-7 w-full min-w-0 rounded-md text-xs"
// R16 + R30: full size on mobile, compact and one fixed width on desktop.
const CANCEL_BUTTON_CLASS = "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-24"
const MAIN_BUTTON_CLASS = "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-24"

function Label({ htmlFor, children, required = false }: { htmlFor?: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function stepText(step: ApprovalRoundStep | null, approvalNo: string, roundNo: number) {
  switch (step) {
    case "send":
      return {
        title: `Send ${approvalNo} to the buyer`,
        description: "পাঠানোর তারিখ, অপশনগুলো (যেমন ল্যাব ডিপ শেড A, B, C), কুরিয়ার ও AWB নম্বর লিখুন। এটি একটি নতুন রাউন্ড হবে; তারিখ আজকের পরে বা আগের রাউন্ডের সিদ্ধান্তের আগে হতে পারবে না।",
        button: "Send",
      }
    case "dispatch":
      return {
        title: `Round ${roundNo} dispatch`,
        description: "এই রাউন্ডের পাঠানোর তথ্য সংশোধন করুন। তারিখ আজকের পরে হতে পারবে না।",
        button: "Save",
      }
    case "feedback":
      return {
        title: `Buyer feedback, round ${roundNo}`,
        description: "সর্বশেষ রাউন্ডে বায়ারের সিদ্ধান্ত লিখুন। একাধিক অপশন পাঠানো হলে কোনটি অনুমোদিত হলো তা বাছাই করুন। Approved ছাড়া অন্য সিদ্ধান্তে Buyer Comments লাগবে; Rejected হলে আবার পাঠানো যাবে।",
        button: "Save",
      }
    case "cancel":
      return {
        title: `Cancel ${approvalNo}`,
        description: "বাতিল করা অনুমোদন আর পরিবর্তন বা পাঠানো যাবে না; পরে Reopen করলে রাউন্ডগুলোর অবস্থায় ফিরে আসবে।",
        button: "Cancel approval",
      }
    default:
      return { title: "", description: "", button: "" }
  }
}

/**
 * One step of an approval that needs input, controlled by the workspace: send to the buyer (a new round with the options
 * sent), correct a round's dispatch, record the buyer's decision on the latest round (the option approved, an optional
 * file), or cancel the approval (reason). The API checks the step against the approval's status again.
 */
export function ApprovalRoundDialog({
  step,
  approvalNo,
  roundNo,
  roundOptions,
  values,
  working,
  error,
  onValuesChange,
  onUploadFile,
  onDownloadFile,
  onOpenChange,
  onConfirm,
}: {
  step: ApprovalRoundStep | null
  approvalNo: string
  /** The round the step is about (dispatch / feedback). */
  roundNo: number
  /** The feedback step's round: its options sent ("A, B, C"). */
  roundOptions: string
  values: ApprovalRoundValues
  working: boolean
  error: string
  onValuesChange: (values: ApprovalRoundValues) => void
  /** Uploads the feedback's file (the organization's /support/file) and gives back its id and name. */
  onUploadFile: (file: File) => Promise<{ id: string; name: string }>
  onDownloadFile: (file: { id: string; name: string }) => void
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const text = stepText(step, approvalNo, roundNo)
  const dispatch = step === "send" || step === "dispatch"
  const feedback = step === "feedback"
  // Several options sent: an approval names the one approved; one sent: that one; none: written in, if at all.
  const options = splitOptions(roundOptions)
  const approving = isApprovedDecision(values.feedbackStatus)
  const ready = dispatch
    ? Boolean(values.dispatchDate)
    : feedback
      ? Boolean(values.feedbackStatus) &&
        (values.feedbackStatus === "APPROVED" || values.buyerComments.trim() !== "") &&
        (!approving || options.length < 2 || options.includes(values.approvedOption))
      : values.reason.trim() !== ""

  async function pickFile(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setUploadError("")
    try {
      onValuesChange({ ...values, file: await onUploadFile(file) })
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "The file could not be uploaded.")
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <Dialog
      open={step != null}
      onOpenChange={(open) => {
        if (!open) setUploadError("")
        onOpenChange(open)
      }}
    >
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-lg gap-0 overflow-y-auto rounded-xl p-0">
        <form
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !working && !uploading) onConfirm()
          }}
        >
          <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
            <DialogHeader className="gap-0.5">
              <DialogTitle>{text.title}</DialogTitle>
              <DialogDescription>{text.description}</DialogDescription>
            </DialogHeader>
            {error || uploadError ? (
              <p className="mt-2 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {error || uploadError}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 px-6 py-3">
            {dispatch ? (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className={FIELD_CLASS}>
                    <Label required>Dispatch Date</Label>
                    <AppDatePicker
                      value={values.dispatchDate}
                      max={todayValue()}
                      required
                      onValueChange={(dispatchDate) => onValuesChange({ ...values, dispatchDate })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className={FIELD_CLASS}>
                    <Label htmlFor="approval-round-options">Options Sent</Label>
                    <Input
                      id="approval-round-options"
                      value={values.optionsSent}
                      maxLength={100}
                      placeholder="A, B, C"
                      onChange={(event) => onValuesChange({ ...values, optionsSent: event.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className={FIELD_CLASS}>
                    <Label htmlFor="approval-round-courier">Courier</Label>
                    <Input
                      id="approval-round-courier"
                      value={values.courierName}
                      maxLength={100}
                      placeholder="DHL, FedEx, hand carry..."
                      onChange={(event) => onValuesChange({ ...values, courierName: event.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className={FIELD_CLASS}>
                    <Label htmlFor="approval-round-awb">AWB No</Label>
                    <Input
                      id="approval-round-awb"
                      value={values.awbNo}
                      maxLength={100}
                      onChange={(event) => onValuesChange({ ...values, awbNo: event.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div className={FIELD_CLASS}>
                  <Label htmlFor="approval-round-remarks">Remarks</Label>
                  <Textarea
                    id="approval-round-remarks"
                    rows={3}
                    maxLength={1000}
                    value={values.dispatchRemarks}
                    onChange={(event) => onValuesChange({ ...values, dispatchRemarks: event.target.value })}
                    className="text-xs"
                  />
                </div>
              </>
            ) : null}

            {feedback ? (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className={FIELD_CLASS}>
                    <Label htmlFor="approval-feedback-status" required>Decision</Label>
                    <AppSelect
                      triggerId="approval-feedback-status"
                      value={values.feedbackStatus}
                      placeholder="Pick the buyer's decision"
                      options={APPROVAL_FEEDBACK_TYPES.map((item) => ({ value: item.value, label: item.label }))}
                      onValueChange={(feedbackStatus) => onValuesChange({ ...values, feedbackStatus })}
                    />
                  </div>
                  <div className={FIELD_CLASS}>
                    <Label>Feedback Date</Label>
                    <AppDatePicker
                      value={values.feedbackDate}
                      max={todayValue()}
                      onValueChange={(feedbackDate) => onValuesChange({ ...values, feedbackDate })}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                {approving ? (
                  <div className={FIELD_CLASS}>
                    <Label htmlFor="approval-feedback-option" required={options.length > 1}>Approved Option</Label>
                    {options.length > 1 ? (
                      <AppSelect
                        triggerId="approval-feedback-option"
                        value={values.approvedOption}
                        placeholder="Pick the option the buyer approved"
                        options={options.map((item) => ({ value: item, label: item }))}
                        onValueChange={(approvedOption) => onValuesChange({ ...values, approvedOption })}
                      />
                    ) : options.length === 1 ? (
                      <p className="flex h-7 items-center rounded-md border border-slate-200/70 bg-slate-50 px-2 text-xs dark:border-white/10 dark:bg-white/[0.03]">
                        {options[0]}
                      </p>
                    ) : (
                      <Input
                        id="approval-feedback-option"
                        value={values.approvedOption}
                        maxLength={30}
                        placeholder="Optional"
                        onChange={(event) => onValuesChange({ ...values, approvedOption: event.target.value })}
                        className={INPUT_CLASS}
                      />
                    )}
                  </div>
                ) : null}
                <div className={FIELD_CLASS}>
                  <Label htmlFor="approval-feedback-by">Commented By</Label>
                  <Input
                    id="approval-feedback-by"
                    value={values.commentedByName}
                    maxLength={150}
                    placeholder="Name at the buyer"
                    onChange={(event) => onValuesChange({ ...values, commentedByName: event.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className={FIELD_CLASS}>
                  <Label htmlFor="approval-feedback-comments" required={values.feedbackStatus !== "" && values.feedbackStatus !== "APPROVED"}>
                    Buyer Comments
                  </Label>
                  <Textarea
                    id="approval-feedback-comments"
                    rows={4}
                    maxLength={4000}
                    value={values.buyerComments}
                    onChange={(event) => onValuesChange({ ...values, buyerComments: event.target.value })}
                    className="text-xs"
                  />
                </div>
                <div className={FIELD_CLASS}>
                  <Label>Attachment</Label>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {values.file ? (
                      <span className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border border-slate-200/70 bg-slate-50 py-0.5 pr-0.5 pl-2 text-xs dark:border-white/10 dark:bg-white/[0.03]">
                        <span className="truncate" title={values.file.name}>{values.file.name}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-6 rounded-full"
                          title="Download the file"
                          onClick={() => values.file && onDownloadFile(values.file)}
                        >
                          <Download className="size-3" />
                          <span className="sr-only">Download</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-6 rounded-full hover:text-red-600"
                          title="Remove the file"
                          onClick={() => onValuesChange({ ...values, file: null })}
                        >
                          <X className="size-3" />
                          <span className="sr-only">Remove</span>
                        </Button>
                      </span>
                    ) : null}
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={(event) => void pickFile(event.target.files?.[0])}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-md px-2 text-xs"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {uploading ? <Loader2 className="size-3 animate-spin" /> : <Paperclip className="size-3" />}
                      {values.file ? "Replace file" : "Attach file"}
                    </Button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    বায়ারের কমেন্টস শিট, ছবি বা PDF যুক্ত করুন (সর্বোচ্চ ২০ MB)।
                  </p>
                </div>
              </>
            ) : null}

            {step === "cancel" ? (
              <div className={FIELD_CLASS}>
                <Label htmlFor="approval-cancel-reason" required>Reason</Label>
                <Textarea
                  id="approval-cancel-reason"
                  rows={3}
                  maxLength={1000}
                  value={values.reason}
                  onChange={(event) => onValuesChange({ ...values, reason: event.target.value })}
                  className="text-xs"
                />
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200/70 px-6 py-2 dark:border-white/10">
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2">
              <Button type="button" variant="outline" className={CANCEL_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                type="submit"
                variant={step === "cancel" ? "destructive" : "default"}
                disabled={!ready || working || uploading}
                className={MAIN_BUTTON_CLASS}
              >
                {working ? (
                  <Loader2 className="size-4 animate-spin sm:size-3.5" />
                ) : step === "send" ? (
                  <Send className="size-4 sm:size-3.5" />
                ) : step === "cancel" ? (
                  <Ban className="size-4 sm:size-3.5" />
                ) : (
                  // R21: a button that saves a record carries the save icon.
                  <FileText className="size-4 sm:size-3.5" />
                )}
                {text.button}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

