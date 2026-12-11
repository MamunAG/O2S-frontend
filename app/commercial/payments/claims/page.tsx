import { ClaimWorkspace } from "@/features/merchandising/claims/claim-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <ClaimWorkspace apiUrl={apiUrl} />
}
