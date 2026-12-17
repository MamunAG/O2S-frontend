import { ApprovalSetupWorkspace } from "@/features/approvals/setup/approval-setup-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <ApprovalSetupWorkspace apiUrl={apiUrl} />
}
