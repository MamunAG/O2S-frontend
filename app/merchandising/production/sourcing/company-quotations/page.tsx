import { CompanyQuotationWorkspace } from "@/features/merchandising/company-quotations/company-quotation-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <CompanyQuotationWorkspace apiUrl={apiUrl} />
}
