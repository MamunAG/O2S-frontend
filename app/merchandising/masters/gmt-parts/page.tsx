import { GmtPartWorkspace } from "@/features/merchandising/gmt-parts/gmt-part-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <GmtPartWorkspace apiUrl={apiUrl} />
}
