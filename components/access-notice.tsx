"use client"

// The page a user gets instead of one they may not open: what is missing, who gives it and how, in one look everywhere
// (components/page-permission-guard.tsx, components/iam-access-guard.tsx).

import { useState, type ReactNode } from "react"
import { CircleCheck, CircleX, Clock, House, Loader2, LockKeyhole, RefreshCw, Send } from "lucide-react"
import { toast } from "sonner"

import Link from "@/components/app-link"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export type AccessNoticeProps = {
  title: string
  description: ReactNode
  descriptionBn: string
  /** What is needed, a row each: ["Menu", "Employee Setup"]. */
  facts?: Array<{ label: string; value: string }>
  /** How to get it, in order. */
  steps: ReactNode[]
  /** "Request access": tells the admins, and answers how many. Left out = nobody can give it. */
  onRequest?: (message: string) => Promise<number>
  /** What became of the last request: waiting, or declined. */
  lastRequest?: { tone: "waiting" | "declined"; text: string } | null
  onCheckAgain?: () => void
  checking?: boolean
}

export function AccessNotice({ title, description, descriptionBn, facts, steps, onRequest, lastRequest, onCheckAgain, checking }: AccessNoticeProps) {
  const [message, setMessage] = useState("")
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<number | null>(null)

  async function send() {
    if (!onRequest) return
    setSending(true)
    try {
      const admins = await onRequest(message)
      setSentTo(admins)
      toast.success(`Request sent to ${admins} ${admins === 1 ? "admin" : "admins"}.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to send the request right now.")
    } finally {
      setSending(false)
    }
  }

  return (
    <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
      <div className="mx-auto w-full max-w-xl p-3 sm:py-10">
        <section
          role="alert"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-slate-950"
        >
          <div className="flex items-start gap-3 border-b border-slate-200 px-4 py-4 sm:px-6 dark:border-white/10">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30">
              <LockKeyhole className="size-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase dark:text-slate-400">Access restricted</p>
              <h1 className="text-base font-semibold wrap-break-word text-slate-950 dark:text-white">{title}</h1>
            </div>
          </div>

          <div className="space-y-4 px-4 py-4 sm:px-6">
            <div className="space-y-1 text-sm leading-6">
              <p className="text-slate-700 dark:text-slate-200">{description}</p>
              <p lang="bn" className="text-slate-500 dark:text-slate-400">{descriptionBn}</p>
            </div>

            {facts?.length ? (
              <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 text-sm dark:divide-white/10 dark:border-white/10">
                {facts.map((fact) => (
                  <div key={fact.label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 px-3 py-2">
                    <dt className="text-slate-500 dark:text-slate-400">{fact.label}</dt>
                    <dd className="font-medium wrap-break-word text-slate-950 dark:text-white">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            <div>
              <h2 className="text-xs font-semibold text-slate-950 dark:text-white">How to get access</h2>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm leading-6 text-slate-600 dark:text-slate-300">
                {steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </div>

            {lastRequest && sentTo === null ? (
              <p
                role="status"
                className={cn(
                  "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm wrap-anywhere",
                  lastRequest.tone === "waiting"
                    ? "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
                    : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
                )}
              >
                {lastRequest.tone === "waiting" ? <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden />}
                <span>{lastRequest.text}</span>
              </p>
            ) : null}
            {onRequest && sentTo === null ? (
              <div className="space-y-1">
                <label htmlFor="access-request-message" className="block text-xs font-semibold text-slate-950 dark:text-white">
                  Message to the admin (optional)
                </label>
                <Textarea
                  id="access-request-message"
                  rows={2}
                  maxLength={1000}
                  value={message}
                  disabled={sending}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="e.g. I enter new employees for the HR team."
                />
              </div>
            ) : null}
            {sentTo !== null ? (
              <p role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  Request sent to {sentTo} {sentTo === 1 ? "admin" : "admins"}. You get a notification when one of them answers; then press Check again.
                </span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:px-6 dark:border-white/10 dark:bg-white/5">
            <Button asChild variant="outline" className="h-9 rounded-lg px-3 text-sm sm:h-8 sm:text-xs">
              <Link href="/">
                <House className="size-3.5" />
                Go home
              </Link>
            </Button>
            {onCheckAgain ? (
              <Button type="button" variant="outline" disabled={checking} onClick={onCheckAgain} className="h-9 rounded-lg px-3 text-sm sm:h-8 sm:text-xs">
                <RefreshCw className={checking ? "size-3.5 animate-spin" : "size-3.5"} />
                Check again
              </Button>
            ) : null}
            {onRequest && sentTo === null ? (
              <Button type="button" disabled={sending} onClick={() => void send()} className="h-9 rounded-lg px-3 text-sm sm:h-8 sm:text-xs">
                {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                {lastRequest ? "Request again" : "Request access"}
              </Button>
            ) : null}
          </div>
        </section>
      </div>
    </ScrollArea>
  )
}
