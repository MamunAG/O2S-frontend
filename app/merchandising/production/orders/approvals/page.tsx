import { ApprovalWorkspace } from "@/features/merchandising/approvals/approval-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <ApprovalWorkspace apiUrl={apiUrl} />
}
