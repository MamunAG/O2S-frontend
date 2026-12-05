import { PortOfLoadingWorkspace } from "@/features/merchandising/ports-of-loading/port-of-loading-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <PortOfLoadingWorkspace apiUrl={apiUrl} />
}
