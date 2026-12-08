import { SampleRequestWorkspace } from "@/features/merchandising/sample-requests/sample-request-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <SampleRequestWorkspace apiUrl={apiUrl} />
}
