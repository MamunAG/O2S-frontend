import { VendorProfileWorkspace } from "@/features/merchandising/vendor-profiles/vendor-profile-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <VendorProfileWorkspace apiUrl={apiUrl} />
}
