import { ModuleRoutePage } from "@/components/module-route-page"

function titleizeSlug(slug: string[] = []) {
  return slug
    .map((segment) =>
      segment
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" "),
    )
    .join(" / ")
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>
}) {
  const resolvedParams = await params
  const slug = resolvedParams.slug ?? []
  const pathLabel = slug.length ? `/quality/${slug.join("/")}` : "/quality"

  return (
    <ModuleRoutePage
      current="quality"
      eyebrow="Quality"
      title={titleizeSlug(slug)}
      description="This nested quality route is ready for inspection screens."
      pathLabel={pathLabel}
      showModuleNavigation={false}
    />
  )
}
