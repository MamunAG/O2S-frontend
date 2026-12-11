import { SeasonWorkspace } from "@/features/merchandising/seasons/season-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <SeasonWorkspace apiUrl={apiUrl} />
}
