import { BankWorkspace } from "@/features/merchandising/banks/bank-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <BankWorkspace apiUrl={apiUrl} />
}
