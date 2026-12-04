import { SpecialTreatmentWorkspace } from "@/features/merchandising/special-treatments/special-treatment-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <SpecialTreatmentWorkspace apiUrl={apiUrl} />
}
