// The help assistant ("Ask O2S"). O2S: /{organizationId}/support/assistant — GET status, POST ask, PUT {id}/feedback, and
// GET questions/paginated-list for the organization's admins. The API answers in Bangla, from the help guides of the pages
// the caller may open and from tools that read the API with the caller's own access token. Guides: O2S-backend O2S/Assets/Guides.

import { request, type ApiContext, type Page } from "@/features/merchandising/gmt-costing/gmt-costing.api"

export type { ApiContext }

export type AssistantStatus = { isAvailable: boolean; dailyLimit: number; remainingToday: number }

export type AssistantAnswer = {
  id: string
  conversationId: string
  /** Markdown: paragraphs, lists, bold, code and links to pages of the app. */
  answer: string
  isFound: boolean
  remainingToday: number
}

export type AssistantQuestionStatus = "PENDING" | "ANSWERED" | "NOT_FOUND" | "FAILED"

export type AssistantQuestionRecord = {
  id: string
  userId: string
  userName?: string | null
  fullName?: string | null
  question: string
  answer?: string | null
  status: AssistantQuestionStatus
  pagePath?: string | null
  errorText?: string | null
  /** Why there is no answer (FAILED), as the user was told. */
  failureReason?: string | null
  /** What it cost; cachedTokens = the cheaper part of inputTokens, cost = US dollars. Null = not known. */
  aiCalls?: number | null
  inputTokens?: number | null
  cachedTokens?: number | null
  outputTokens?: number | null
  cost?: number | null
  isHelpful?: boolean | null
  createdDate: string
}

export type AssistantQuestionSummary = {
  questionCount: number
  userCount: number
  notFoundCount: number
  notHelpfulCount: number
  /** The last 30 days; the cost is null when the AI service reports no price. */
  monthInputTokens?: number
  monthOutputTokens?: number
  monthCost?: number | null
}

export type AssistantQuestionFilters = {
  search: string
  status: string
  /** "true" / "false", "" = all. */
  isHelpful: string
}

export type AssistantQuestionPage = Page<AssistantQuestionRecord> & { metaData?: AssistantQuestionSummary | null }

const ROUTE = "/support/assistant"

export const MAX_QUESTION_LENGTH = 1000

export const fetchAssistantStatus = (ctx: ApiContext) =>
  request<AssistantStatus>(ctx, `${ROUTE}/status`, { fallback: "The help assistant could not be checked." })

export const askAssistant = (
  ctx: ApiContext,
  body: { conversationId: string | null; question: string; pagePath: string; errorText: string | null },
) => request<AssistantAnswer>(ctx, `${ROUTE}/ask`, { method: "POST", body, fallback: "সহকারী এখন উত্তর দিতে পারছে না। আবার চেষ্টা করুন।" })

export const saveAssistantFeedback = (ctx: ApiContext, id: string, isHelpful: boolean | null) =>
  request<unknown>(ctx, `${ROUTE}/${encodeURIComponent(id)}/feedback`, {
    method: "PUT",
    body: { isHelpful },
    fallback: "Your feedback could not be saved.",
  })

export const fetchAssistantQuestions = (ctx: ApiContext, filters: AssistantQuestionFilters, page: number, pageSize: number) =>
  request<AssistantQuestionPage>(ctx, `${ROUTE}/questions/paginated-list`, {
    query: { pageNumber: page, pageSize, search: filters.search.trim(), status: filters.status, isHelpful: filters.isHelpful },
    fallback: "The questions could not be loaded.",
  })
