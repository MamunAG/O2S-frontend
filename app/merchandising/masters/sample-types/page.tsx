import { SampleTypeWorkspace } from "@/features/merchandising/sample-types/sample-type-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <SampleTypeWorkspace apiUrl={apiUrl} />
}
