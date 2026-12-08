import { ForwarderWorkspace } from "@/features/merchandising/forwarders/forwarder-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <ForwarderWorkspace apiUrl={apiUrl} />
}
