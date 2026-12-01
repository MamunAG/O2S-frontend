import { ModuleEntryWorkspace } from "@/features/app-config/module-entry/module-entry-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <ModuleEntryWorkspace apiUrl={apiUrl} />
}
