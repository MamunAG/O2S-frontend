import { BuyerDepartmentWorkspace } from "@/features/merchandising/buyer-departments/buyer-department-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <BuyerDepartmentWorkspace apiUrl={apiUrl} />
}
