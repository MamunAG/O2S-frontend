import { CompanyWorkspace } from "@/features/app-config/company/company-workspace"

export default function Page() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

    return <CompanyWorkspace apiUrl={apiUrl} />
}
