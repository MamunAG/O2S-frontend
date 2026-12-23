import { TestPushWorkspace } from "@/features/iam/test-push/test-push-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <TestPushWorkspace apiUrl={apiUrl} />
}
