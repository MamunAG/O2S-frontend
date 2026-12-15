import { MerchandiserTeamWorkspace } from "@/features/merchandising/merchandiser-teams/merchandiser-team-workspace"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return <MerchandiserTeamWorkspace apiUrl={apiUrl} />
}
