import { CommissionReceiptWorkspace } from "@/features/merchandising/commission/commission-receipt-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <CommissionReceiptWorkspace apiUrl={apiUrl} />
}
