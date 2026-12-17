import { EntryTopNav } from "@/components/entry-top-nav"
import { UnsubscribeView } from "@/features/reminders/unsubscribe-view"

type PageProps = {
  searchParams?: Promise<{ token?: string | string[] }>
}

// The unsubscribe link of reminder / follow emails and notifications: open to anyone with the link (the signed token
// names what it stops), signed in or not.
export default async function Page({ searchParams }: PageProps) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"
  const raw = (await searchParams)?.token
  const token = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? ""

  return (
    <main className="min-h-svh bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.14),_transparent_34%),linear-gradient(180deg,_#eff6ff_0%,_#f8fafc_40%,_#f8fafc_100%)] text-slate-900 dark:bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.20),_transparent_34%),linear-gradient(180deg,_#020617_0%,_#0b1220_48%,_#020617_100%)] dark:text-slate-100">
      <EntryTopNav current="account" />
      <div className="px-3 pb-12 pt-24 sm:px-4">
        <UnsubscribeView apiUrl={apiUrl} token={token} />
      </div>
    </main>
  )
}
