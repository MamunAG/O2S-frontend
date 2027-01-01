import { MenuPermissionsPage } from "@/features/iam/menu-permissions/menu-permissions-page"

// ?user=<id>&menu=<name>: the link of a "Request access" notification or email opens on that user and menu.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, menu } = await searchParams
  const userId = typeof user === "string" ? user : ""
  const menuName = typeof menu === "string" ? menu : ""

  return <MenuPermissionsPage key={`${userId}:${menuName}`} initialUserId={userId} initialMenuName={menuName} />
}
