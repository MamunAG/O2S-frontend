import { PortOfDischargeWorkspace } from "@/features/merchandising/ports-of-discharge/port-of-discharge-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <PortOfDischargeWorkspace apiUrl={apiUrl} />
}
