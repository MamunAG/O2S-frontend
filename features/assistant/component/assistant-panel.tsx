"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Check, CircleAlert, Copy, Loader2, MessageCircleQuestion, RefreshCw, RotateCcw, SendHorizontal, ThumbsDown, ThumbsUp, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { endSession } from "@/lib/auth-session"
import { splitCompanyPath } from "@/lib/company-path"
import { readLastError, subscribeLastError } from "@/lib/last-error"
import { cn } from "@/lib/utils"

import { MAX_QUESTION_LENGTH, saveAssistantFeedback, type ApiContext, type AssistantStatus } from "../assistant.api"
import { copyText, plainAnswer, plainChat } from "../assistant-copy"
import { ask, askAgain, setMessageFeedback, startNewChat, useAssistantState, type ChatMessage } from "../assistant-store"
import { AssistantAnswer } from "./assistant-answer"

const EXAMPLES = [
  "এই পেজে কী কী করা যায়?",
  "তালিকায় আমার ডেটা দেখা যাচ্ছে না কেন?",
]
const ERROR_QUESTION = "এই এররটি কেন এসেছে এবং কীভাবে ঠিক করব?"

/** `copied` stays true for two seconds after a copy, so the button can show its tick. */
function useCopy() {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  async function copy(text: string) {
    if (!(await copyText(text))) {
      toast.error("The browser did not allow copying. Select the text and copy it by hand.")
      return
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2000)
  }
  return { copied, copy }
}

function CopyChatButton({ messages }: { messages: ChatMessage[] }) {
  const { copied, copy } = useCopy()
  return (
    <Button type="button" variant="ghost" size="sm" className="h-9 sm:h-6" aria-label={copied ? "Copied" : "Copy chat"} title="Copy chat"
      onClick={() => void copy(plainChat(messages))}>
      {copied ? <Check className="size-3 text-emerald-600 dark:text-emerald-400" aria-hidden /> : <Copy className="size-3" aria-hidden />}
      {copied ? "Copied" : "Copy chat"}
    </Button>
  )
}

function AnswerActions({ message, ctx, onTryAgain }: { message: Extract<ChatMessage, { role: "assistant" }>; ctx: ApiContext; onTryAgain?: () => void }) {
  const { copied, copy } = useCopy()
  async function give(value: boolean) {
    const before = message.isHelpful
    const next = before === value ? null : value
    setMessageFeedback(message.id, next)
    try {
      await saveAssistantFeedback(ctx, message.id, next)
    } catch (error) {
      setMessageFeedback(message.id, before)
      toast.error(error instanceof Error ? error.message : "Your feedback could not be saved.")
    }
  }
  const className = "inline-flex size-7 cursor-pointer items-center justify-center rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10"
  return (
    <div className="-mb-1 mt-1 flex items-center gap-0.5 text-slate-400">
      <button type="button" aria-label={copied ? "Copied" : "Copy answer"} title={copied ? "Copied" : "Copy answer"}
        onClick={() => void copy(plainAnswer(message.text))} className={cn(className, copied && "text-emerald-600 dark:text-emerald-400")}>
        {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      </button>
      <button type="button" aria-label="Helpful" title="Helpful" aria-pressed={message.isHelpful === true} onClick={() => void give(true)}
        className={cn(className, message.isHelpful === true && "text-emerald-600 dark:text-emerald-400")}>
        <ThumbsUp className="size-3.5" aria-hidden />
      </button>
      <button type="button" aria-label="Not helpful" title="Not helpful" aria-pressed={message.isHelpful === false} onClick={() => void give(false)}
        className={cn(className, message.isHelpful === false && "text-red-600 dark:text-red-400")}>
        <ThumbsDown className="size-3.5" aria-hidden />
      </button>
      {onTryAgain ? (
        <button type="button" aria-label="Try again" title="Try again" onClick={onTryAgain} className={className}>
          <RefreshCw className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}

export function AssistantPanel({ ctx, status, onClose }: { ctx: ApiContext; status: AssistantStatus; onClose: () => void }) {
  const queryClient = useQueryClient()
  const { messages, asking } = useAssistantState()
  const lastError = useSyncExternalStore(subscribeLastError, readLastError, () => null)
  const [draft, setDraft] = useState("")
  const endRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)

  // On a phone the keyboard covers the page without changing `dvh`: the panel is sized by the part of the screen still visible.
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const fit = () => {
      const panel = panelRef.current
      // Zoomed in by pinching, the visible part is small too, but the panel should stay as it is.
      if (!panel || viewport.scale > 1.01) return
      panel.style.setProperty("--visible-top", `${viewport.offsetTop}px`)
      panel.style.setProperty("--visible-height", `${viewport.height}px`)
    }
    fit()
    viewport.addEventListener("resize", fit)
    viewport.addEventListener("scroll", fit)
    return () => {
      viewport.removeEventListener("resize", fit)
      viewport.removeEventListener("scroll", fit)
    }
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages.length, asking])

  async function run(asked: Promise<number | null>) {
    try {
      const remaining = await asked
      if (remaining != null) queryClient.setQueryData(["assistant", "status", ctx.organizationId], { ...status, remainingToday: remaining })
    } catch {
      endSession()
    }
  }

  // Only the latest message can be tried again: an older one has others that follow from it.
  const lastKey = asking ? null : messages.at(-1)?.key
  const tryAgain = () => void run(askAgain(ctx))

  async function send(text: string, errorText: string | null = null) {
    const question = text.trim()
    if (!question || asking) return
    setDraft("")
    await run(ask(ctx, question, splitCompanyPath(window.location.pathname).path, errorText))
  }

  return (
    <section
      ref={panelRef}
      aria-label="Ask O2S"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose()
      }}
      className="fixed inset-x-2 top-[calc(var(--visible-top,0px)+var(--visible-height,100dvh)*0.05)] z-40 flex h-[calc(var(--visible-height,100dvh)*0.9)] flex-col overflow-hidden rounded-xl border [container-type:size] border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-white/10 dark:bg-slate-950 dark:text-slate-100 sm:inset-x-auto sm:top-16 sm:right-3 sm:bottom-3 sm:h-auto sm:w-96 print:hidden"
    >
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2 dark:border-white/10 sm:px-3">
        <h2 className="flex shrink-0 items-center gap-2 text-sm font-semibold">
          <MessageCircleQuestion className="size-4" aria-hidden />
          Ask O2S
        </h2>
        <div className="flex items-center sm:gap-1">
          {messages.length > 0 ? (
            <>
              <CopyChatButton messages={messages} />
              <Button type="button" variant="ghost" size="sm" className="h-9 sm:h-6" onClick={startNewChat}>
                <RotateCcw className="size-3" />
                New chat
              </Button>
            </>
          ) : null}
          <Button type="button" variant="ghost" size="icon-sm" className="-mr-2 size-9 sm:mr-0 sm:size-6" onClick={onClose} aria-label="Close">
            <X className="size-4 sm:size-3.5" />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-3 text-sm leading-relaxed sm:px-3 sm:text-[13px]" aria-live="polite">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <p className="text-slate-600 dark:text-slate-300">
              অ্যাপে কোন কাজ কীভাবে করবেন, ডেটা কেন আসছে না, কোনো এরর কেন এলো বা কোনো অঙ্ক কীভাবে হিসাব হয় — যেকোনো ভাষায় লিখে জিজ্ঞেস করুন,
              উত্তর বাংলায় পাবেন। যেকোনো পেজে কীভাবে কাজ করতে হয় জানতে পারবেন। বেতন বা ছুটির মতো তথ্য শুধু তখনই দেখাবে, যখন তা দেখার অনুমতি আপনার আছে।
            </p>
            <div className="flex flex-col items-start gap-1.5">
              {EXAMPLES.map((example) => (
                <button key={example} type="button" onClick={() => void send(example)}
                  className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5">
                  {example}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((message) =>
          message.role === "user" ? (
            <div key={message.key} className="ml-auto w-fit max-w-[85%] rounded-xl bg-slate-900 px-3 py-2 wrap-break-word whitespace-pre-wrap text-white dark:bg-white dark:text-slate-900">
              {message.text}
              {message.errorText ? <p className="mt-1 border-l-2 border-red-400 pl-2 text-xs opacity-80">{message.errorText}</p> : null}
            </div>
          ) : message.role === "failure" ? (
            <div key={message.key} role="alert" className="flex gap-2 rounded-xl bg-red-50 px-3 py-2 text-red-700 dark:bg-red-500/10 dark:text-red-300">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1 wrap-break-word">
                <p>{message.text}</p>
                {message.key === lastKey ? (
                  <Button type="button" variant="outline" size="sm" className="mt-2 h-9 sm:h-6" onClick={tryAgain}>
                    <RefreshCw className="size-3" aria-hidden />
                    Try again
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <div key={message.key} className="rounded-xl sm:mr-4 bg-slate-100 px-3 py-2 dark:bg-white/5">
              <AssistantAnswer text={message.text} />
              <AnswerActions message={message} ctx={ctx} onTryAgain={message.key === lastKey ? tryAgain : undefined} />
            </div>
          ),
        )}
        {asking ? (
          <p className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            উত্তর তৈরি হচ্ছে…
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      <footer className="space-y-2 border-t border-slate-200 px-4 py-3 dark:border-white/10 sm:px-3">
        {lastError && !asking ? (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">
            <span className="min-w-0 flex-1 truncate" title={lastError.message}>{lastError.message}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void send(ERROR_QUESTION, lastError.message)}>
              Ask why
            </Button>
          </div>
        ) : null}
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            void send(draft)
          }}
        >
          <textarea
            // Not on a phone: the keyboard would cover half of the panel before anything is read.
            autoFocus={window.matchMedia("(min-width: 640px)").matches}
            rows={2}
            value={draft}
            maxLength={MAX_QUESTION_LENGTH}
            aria-label="Your question"
            placeholder="আপনার প্রশ্ন লিখুন…"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // A Bangla keyboard composes its letters: that Enter is not "send".
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
              event.preventDefault()
              void send(draft)
            }}
            className="max-h-32 min-h-14 min-w-0 flex-1 resize-none rounded-lg border border-slate-200 bg-transparent px-2.5 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-slate-300 dark:border-white/10 dark:focus-visible:ring-white/20 sm:text-[13px]"
          />
          <Button type="submit" size="icon" className="size-11 rounded-lg sm:size-9" disabled={asking || !draft.trim()} aria-label="Send">
            <SendHorizontal className="size-4" />
          </Button>
        </form>
        {/* Left out while the panel is short (the keyboard is open), so the conversation keeps its room. */}
        <p className="text-[11px] leading-snug text-slate-500 max-sm:[@container_(max-height:30rem)]:hidden dark:text-slate-400">
          আজ আর {status.remainingToday}টি প্রশ্ন করা যাবে। উত্তর AI দেয়, ভুল হতে পারে: জরুরি অঙ্ক পেজে মিলিয়ে নিন। প্রশ্ন ও উত্তর অ্যাডমিনরা দেখতে পারেন।
        </p>
      </footer>
    </section>
  )
}
