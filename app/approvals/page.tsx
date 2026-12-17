import { EntryTopNav } from "@/components/entry-top-nav"
import { ApprovalsWorkspace } from "@/features/approvals/approvals-workspace"

type PageProps = {
  searchParams?: Promise<{ id?: string | string[] }>
}

// The signed-in user's approvals, for every kind of document (middleware.ts sends everyone else to /sign-in).
// ?id=<submission> (an approval notification's link) opens that submission.
export default async function Page({ searchParams }: PageProps) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  const id = (await searchParams)?.id
  const initialId = typeof id === "string" ? id : ""

  return (
    <main className="min-h-svh bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.14),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.12),_transparent_28%),linear-gradient(180deg,_#eff6ff_0%,_#f8fafc_40%,_#f8fafc_100%)] text-slate-900 dark:bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.20),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.14),_transparent_28%),linear-gradient(180deg,_#020617_0%,_#0b1220_48%,_#020617_100%)] dark:text-slate-100">
      <EntryTopNav current="account" />
      <div className="mx-auto w-full max-w-8xl pt-14">
        <ApprovalsWorkspace key={initialId} apiUrl={apiUrl} initialId={initialId} />
      </div>
    </main>
  )
}
