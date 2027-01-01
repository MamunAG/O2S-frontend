import { AssistantQuestionsWorkspace } from "@/features/iam/assistant-questions/assistant-questions-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <AssistantQuestionsWorkspace apiUrl={apiUrl} />
}
