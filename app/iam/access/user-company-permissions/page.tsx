import { UserCompanyPermissionWorkspace } from "@/features/iam/user-company-permissions/user-company-permission-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <UserCompanyPermissionWorkspace apiUrl={apiUrl} />
}
