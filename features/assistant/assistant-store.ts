"use client"

// The conversation of the help assistant, kept in memory for this tab: every module has its own top bar, so the panel is
// mounted again when the user follows a link of an answer to another module. Belongs to one user and organization.

import { useSyncExternalStore } from "react"

import { forgetError, sessionOwner } from "@/lib/last-error"

import { askAssistant, type ApiContext } from "./assistant.api"

export type ChatMessage =
  | { key: number; role: "user"; text: string; pagePath: string; errorText?: string }
  | { key: number; role: "assistant"; text: string; id: string; isHelpful: boolean | null }
  | { key: number; role: "failure"; text: string }

export type AssistantState = {
  owner: string
  open: boolean
  asking: boolean
  conversationId: string | null
  messages: ChatMessage[]
}

const EMPTY: AssistantState = { owner: "", open: false, asking: false, conversationId: null, messages: [] }

let state = EMPTY
let nextKey = 1
const listeners = new Set<() => void>()

function set(next: Partial<AssistantState>) {
  state = { ...current(), ...next, owner: sessionOwner() }
  for (const listener of listeners) listener()
}

function current() {
  return state.owner === sessionOwner() ? state : EMPTY
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAssistantState() {
  return useSyncExternalStore(subscribe, current, () => EMPTY)
}

export const setAssistantOpen = (open: boolean) => set({ open })

export const startNewChat = () => set({ messages: [], conversationId: null, asking: false })

export function setMessageFeedback(id: string, isHelpful: boolean | null) {
  set({ messages: current().messages.map((m) => (m.role === "assistant" && m.id === id ? { ...m, isHelpful } : m)) })
}

/**
 * Asks the last question again, from the page it was asked on. A failed try is replaced; an answer stays above the new one,
 * to compare them. Resolves as `ask`.
 */
export async function askAgain(ctx: ApiContext) {
  const { asking, messages } = current()
  const index = messages.findLastIndex((m) => m.role === "user")
  const last = messages[index]
  if (asking || last?.role !== "user") return null
  if (messages.at(-1)?.role === "failure") set({ messages: messages.slice(0, index) })
  return ask(ctx, last.text, last.pagePath, last.errorText ?? null)
}

/** Resolves with the questions left today, or null when there is no answer. Throws only when the session ended. */
export async function ask(ctx: ApiContext, question: string, pagePath: string, errorText: string | null) {
  const before = current()
  if (before.asking) return null
  const own: ChatMessage = { key: nextKey++, role: "user", text: question, pagePath, ...(errorText ? { errorText } : {}) }
  set({ asking: true, messages: [...before.messages, own] })
  // "New chat", a sign-out or another organization meanwhile: the answer belongs to nothing any more.
  const stillThere = () => current().messages.some((m) => m.key === own.key)
  try {
    const answer = await askAssistant(ctx, { conversationId: before.conversationId, question, pagePath, errorText })
    if (errorText) forgetError()
    if (stillThere()) {
      set({
        asking: false,
        conversationId: answer.conversationId,
        messages: [...current().messages, { key: nextKey++, role: "assistant", text: answer.answer, id: answer.id, isHelpful: null }],
      })
    }
    return answer.remainingToday
  } catch (error) {
    const text = error instanceof Error ? error.message : "সহকারী এখন উত্তর দিতে পারছে না। আবার চেষ্টা করুন।"
    if (stillThere()) set({ asking: false, messages: [...current().messages, { key: nextKey++, role: "failure", text }] })
    if (/session expired|unauthorized/i.test(text)) throw error
    return null
  }
}
