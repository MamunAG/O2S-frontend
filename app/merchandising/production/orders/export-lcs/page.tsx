import { ExportLcWorkspace } from "@/features/merchandising/export-lcs/export-lc-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <ExportLcWorkspace apiUrl={apiUrl} />
}
