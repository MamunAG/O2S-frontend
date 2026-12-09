import { BackToBackLcWorkspace } from "@/features/merchandising/back-to-back-lcs/back-to-back-lc-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <BackToBackLcWorkspace apiUrl={apiUrl} />
}
