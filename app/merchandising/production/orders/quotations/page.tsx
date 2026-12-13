import { PriceQuotationWorkspace } from "@/features/merchandising/price-quotations/price-quotation-workspace"

type PageProps = {
  // ?fromEnquiry=<id>: Buyer Enquiries' "Make quotation" opens a new quotation made from that enquiry.
  searchParams?: Promise<{ fromEnquiry?: string | string[] }>
}

export default async function Page({ searchParams }: PageProps) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  const fromEnquiry = (await searchParams)?.fromEnquiry

  return <PriceQuotationWorkspace apiUrl={apiUrl} fromEnquiry={Array.isArray(fromEnquiry) ? fromEnquiry[0] : fromEnquiry} />
}
