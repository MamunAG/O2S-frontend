import { TechPackWorkspace } from "@/features/merchandising/tech-packs/tech-pack-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <TechPackWorkspace apiUrl={apiUrl} />
}
