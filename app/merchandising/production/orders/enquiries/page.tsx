import { BuyerEnquiryWorkspace } from "@/features/merchandising/buyer-enquiries/buyer-enquiry-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <BuyerEnquiryWorkspace apiUrl={apiUrl} />
}
