import { QualityInspectionWorkspace } from "@/features/merchandising/quality-inspections/quality-inspection-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  return <QualityInspectionWorkspace apiUrl={apiUrl} />
}
