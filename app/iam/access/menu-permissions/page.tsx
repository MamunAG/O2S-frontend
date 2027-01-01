import { MenuPermissionsPage } from "@/features/iam/menu-permissions/menu-permissions-page"

// ?user=<id>&menu=<name>&organization=<id>: the link of a "Request access" notification or email opens with that user and menu selected.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, menu, organization } = await searchParams
  const userId = typeof user === "string" ? user : ""
  const menuName = typeof menu === "string" ? menu : ""
  const organizationId = typeof organization === "string" ? organization : ""

  return (
    <MenuPermissionsPage
      key={`${userId}:${menuName}:${organizationId}`}
      initialUserId={userId}
      initialMenuName={menuName}
      initialOrganizationId={organizationId}
    />
  )
}
