import { CommissionStatementWorkspace } from "@/features/merchandising/commission/commission-statement-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <CommissionStatementWorkspace apiUrl={apiUrl} />
}
