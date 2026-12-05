import { PaymentTermWorkspace } from "@/features/merchandising/payment-terms/payment-term-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <PaymentTermWorkspace apiUrl={apiUrl} />
}
