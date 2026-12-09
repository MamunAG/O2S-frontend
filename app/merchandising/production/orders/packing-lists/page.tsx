import { PackingListWorkspace } from "@/features/merchandising/packing-lists/packing-list-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <PackingListWorkspace apiUrl={apiUrl} />
}
