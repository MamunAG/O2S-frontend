import { ModuleHome } from "@/features/module-home/module-home"
import { QUALITY_TILES } from "@/features/module-home/module-home.tiles"

export default function Page() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"

  return (
    <ModuleHome
      apiUrl={apiUrl}
      moduleKey="quality"
      eyebrow="Quality"
      title="Quality"
      description="টপ বারের ফ্যাক্টরির ইন্সপেকশন: কোনগুলো এখনো শেষ হয়নি, এ মাসে কতগুলো পাস আর কতগুলো ফেল; টাইলে ক্লিক করলে ইন্সপেকশনের তালিকা খোলে।"
      tiles={QUALITY_TILES}
    />
  )
}
