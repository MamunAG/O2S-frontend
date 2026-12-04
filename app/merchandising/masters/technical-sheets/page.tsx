import { TechnicalSheetWorkspace } from "@/features/merchandising/technical-sheets/technical-sheet-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <TechnicalSheetWorkspace apiUrl={apiUrl} />
}
