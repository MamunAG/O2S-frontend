import { FabricSourceWorkspace } from "@/features/merchandising/fabric-sources/fabric-source-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <FabricSourceWorkspace apiUrl={apiUrl} />
}
