import { DeviceTokensWorkspace } from "@/features/iam/device-tokens/device-tokens-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <DeviceTokensWorkspace apiUrl={apiUrl} />
}
