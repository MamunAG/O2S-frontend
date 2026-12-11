import { BrandWorkspace } from "@/features/merchandising/brands/brand-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <BrandWorkspace apiUrl={apiUrl} />
}
