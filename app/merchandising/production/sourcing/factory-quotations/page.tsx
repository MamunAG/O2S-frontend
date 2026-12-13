import { FactoryQuotationWorkspace } from "@/features/merchandising/factory-quotations/factory-quotation-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <FactoryQuotationWorkspace apiUrl={apiUrl} />
}
