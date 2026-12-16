import { ModuleHome } from "@/features/module-home/module-home"
import { COMMERCIAL_TILES } from "@/features/module-home/module-home.tiles"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return (
    <ModuleHome
      apiUrl={apiUrl}
      moduleKey="commercial"
      eyebrow="Commercial"
      title="Commercial"
      description="এক্সপোর্ট L/C, ইনভয়েস, পেমেন্ট আর ক্লেইমের কোনটা খোলা বা বাকি, এক নজরে; টাইল বা পেজে ক্লিক করলে সেই স্ক্রিন খোলে।"
      tiles={COMMERCIAL_TILES}
    />
  )
}
