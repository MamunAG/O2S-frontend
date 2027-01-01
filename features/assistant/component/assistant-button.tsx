"use client"

// The help assistant's button: in the top bar from `sm` up, a round button at the bottom right on a phone, where the top bar
// has no room (and where the profile menu has it too, components/auth-avatar-menu.tsx). Shown only when the API has the assistant set up. The panel is no dialog: the page stays visible and
// usable beside it, so the user can follow the steps. Both are portals: the top bar's blur would hold a fixed child inside it.

import { createPortal } from "react-dom"
import { useQuery } from "@tanstack/react-query"
import { MessageCircleQuestion } from "lucide-react"

import { useRemindersContext } from "@/features/reminders/use-reminders"
import { cn } from "@/lib/utils"

import { fetchAssistantStatus } from "../assistant.api"
import { setAssistantOpen, useAssistantState } from "../assistant-store"
import { AssistantPanel } from "./assistant-panel"

export const ASSISTANT_QUERY_KEY = "assistant"

/** Whether the API has the assistant set up, and the questions left today; the button and the profile menu share the answer. */
export function useAssistantStatus(apiUrl: string) {
  const { ctx, organizationId } = useRemindersContext(apiUrl)
  const status = useQuery({
    queryKey: [ASSISTANT_QUERY_KEY, "status", organizationId],
    queryFn: () => fetchAssistantStatus(ctx),
    enabled: Boolean(organizationId),
    staleTime: 10 * 60_000,
  })
  return { ctx, status: status.data }
}

export function AssistantButton({ apiUrl }: { apiUrl: string }) {
  const { ctx, status } = useAssistantStatus(apiUrl)
  const { open } = useAssistantState()
  if (!status?.isAvailable) return null

  const button = (className: string) => (
    <button
      type="button"
      aria-label="Ask O2S"
      title="Ask O2S"
      aria-expanded={open}
      onClick={() => setAssistantOpen(!open)}
      className={cn(
        "cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:ring-white/20",
        className,
      )}
    >
      <MessageCircleQuestion className="size-4" aria-hidden />
    </button>
  )

  return (
    <>
      {button("hidden size-9 sm:inline-flex")}
      {createPortal(
        open ? (
          <AssistantPanel ctx={ctx} status={status} onClose={() => setAssistantOpen(false)} />
        ) : (
          button("fixed right-3 bottom-4 z-30 inline-flex size-11 shadow-lg dark:bg-slate-900 sm:hidden print:hidden")
        ),
        document.body,
      )}
    </>
  )
}
