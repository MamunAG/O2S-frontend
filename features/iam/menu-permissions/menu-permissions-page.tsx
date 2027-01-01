"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Loader2, RefreshCcw, Search, ShieldCheck, UsersRound, X, FileText } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageScopeNote } from "@/components/page-scope-note"
import { fetchMenus } from "@/features/app-config/menu/menu.service"
import type { MenuRecord } from "@/features/app-config/menu/menu.types"
import type { OrganizationRecord } from "@/features/organization/organization.types"
import { getAuthInitials, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"
import {
  fetchManageableUserMappings,
  fetchMenuCompanyLimits,
  fetchMenuOrganizationMaps,
  fetchMenuPermissions,
  saveMenuOrganizationMaps,
  saveMenuPermissions,
} from "./menu-permission.service"
import { MenuCompanyPicker } from "./menu-company-picker"
import type {
  ManageableUserMappingRecord,
  MenuCompanyLimits,
  MenuPermissionRecord,
  MenuPermissionValue,
  UserOptionRecord,
} from "./menu-permission.types"

type PermissionKey = "canView" | "canCreate" | "canUpdate" | "canDelete"

const NO_COMPANY_LIMITS: MenuCompanyLimits = { choices: [], scopedMenuIds: [], limits: {} }
type MenuFilterMode = "all" | "mapped" | "unmapped"
type UserOption = UserOptionRecord & {
  label: string
  value: string
}

const PERMISSION_LABELS: Array<{ key: PermissionKey; label: string }> = [
  { key: "canView", label: "View" },
  { key: "canCreate", label: "Create" },
  { key: "canUpdate", label: "Update" },
  { key: "canDelete", label: "Delete" },
]

function getUserLabel(user: UserOptionRecord) {
  return user.name || user.user_name || user.email || "User"
}

function getMenuModuleName(menu: MenuRecord) {
  return menu.moduleEntry?.moduleName?.trim() || "No module set"
}

function buildDefaultPermissions(menus: MenuRecord[], records: MenuPermissionRecord[]) {
  const permissionByMenuId = new Map(records.map((record) => [record.menuId, record]))

  return menus.map((menu) => {
    const record = permissionByMenuId.get(menu.id)

    return {
      menuId: menu.id,
      canView: Boolean(record?.canView),
      canCreate: Boolean(record?.canCreate),
      canUpdate: Boolean(record?.canUpdate),
      canDelete: Boolean(record?.canDelete),
    }
  })
}

/** Menus are compared as the API does: case and outer spaces do not count. */
const isSameMenu = (left: string, right: string) => left.trim().toLowerCase() === right.trim().toLowerCase()

/** A page access request's View is ticked for the admin, who still has to save it. */
function withRequestedView(permissions: MenuPermissionValue[], requestedMenuId: string | undefined, mappedMenuIds: string[]) {
  if (!requestedMenuId || !mappedMenuIds.includes(requestedMenuId)) return permissions
  return permissions.map((permission) => (permission.menuId === requestedMenuId ? { ...permission, canView: true } : permission))
}

/** initial...: what a page access request asks for (the link of its notification or email). */
export function MenuPermissionsPage({
  initialUserId = "",
  initialMenuName = "",
  initialOrganizationId = "",
}: {
  initialUserId?: string
  initialMenuName?: string
  initialOrganizationId?: string
}) {
  const [users, setUsers] = useState<UserOption[]>([])
  const [manageableMappings, setManageableMappings] = useState<ManageableUserMappingRecord[]>([])
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([])
  const [menus, setMenus] = useState<MenuRecord[]>([])
  const [mappedMenuIds, setMappedMenuIds] = useState<string[]>([])
  const [permissions, setPermissions] = useState<MenuPermissionValue[]>([])
  // The company-based menus' per-company limits for the selected user + organization.
  const [companyLimits, setCompanyLimits] = useState<MenuCompanyLimits>(NO_COMPANY_LIMITS)
  const [selectedUserId, setSelectedUserId] = useState("")
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [menuSearch, setMenuSearch] = useState("")
  // Only the requested menu is listed until the admin searches, filters or presses "Show all menus".
  const [requestedMenuOnly, setRequestedMenuOnly] = useState(Boolean(initialMenuName))
  const [menuFilterMode, setMenuFilterMode] = useState<MenuFilterMode>("all")
  const [userComboboxOpen, setUserComboboxOpen] = useState(false)
  const menusRef = useRef<MenuRecord[]>([])
  const manageableMappingsRef = useRef<ManageableUserMappingRecord[]>([])

  useEffect(() => {
    menusRef.current = menus
  }, [menus])

  useEffect(() => {
    manageableMappingsRef.current = manageableMappings
  }, [manageableMappings])

  const selectedUser = useMemo(
    () => users.find((user) => user.id === selectedUserId) ?? null,
    [selectedUserId, users],
  )

  const selectedOrganization = useMemo(
    () => organizations.find((organization) => organization.id === selectedOrganizationId) ?? null,
    [organizations, selectedOrganizationId],
  )

  const mappedMenuIdSet = useMemo(() => new Set(mappedMenuIds), [mappedMenuIds])

  const permissionByMenuId = useMemo(
    () => new Map(permissions.map((permission) => [permission.menuId, permission])),
    [permissions],
  )

  const requestedMenu = useMemo(
    () => (initialMenuName ? menus.find((menu) => isSameMenu(menu.menuName, initialMenuName)) ?? null : null),
    [initialMenuName, menus],
  )
  const isRequester = Boolean(initialUserId) && selectedUserId === initialUserId

  const filteredMenus = useMemo(() => {
    if (requestedMenuOnly && requestedMenu) return [requestedMenu]
    const normalizedSearch = menuSearch.trim().toLowerCase()

    return menus.filter((menu) => {
      const isMapped = mappedMenuIdSet.has(menu.id)
      const matchesMode =
        menuFilterMode === "all"
        || (menuFilterMode === "mapped" && isMapped)
        || (menuFilterMode === "unmapped" && !isMapped)
      const matchesSearch =
        !normalizedSearch
        || menu.menuName.toLowerCase().includes(normalizedSearch)
        || getMenuModuleName(menu).toLowerCase().includes(normalizedSearch)
        || menu.description?.toLowerCase().includes(normalizedSearch)

      return matchesMode && matchesSearch
    })
  }, [mappedMenuIdSet, menuFilterMode, menuSearch, menus, requestedMenu, requestedMenuOnly])

  const hasMenuFilters = Boolean(menuSearch.trim() || menuFilterMode !== "all")

  const loadOrganizationAccess = useCallback(async (userId: string, organizationId: string, nextMenus?: MenuRecord[]) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")
    const menuList = nextMenus ?? menusRef.current

    if (!apiUrl || !accessToken || !userId || !organizationId) {
      setMappedMenuIds([])
      setPermissions(buildDefaultPermissions(menuList, []))
      setCompanyLimits(NO_COMPANY_LIMITS)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [menuMaps, existingPermissions, nextCompanyLimits] = await Promise.all([
        fetchMenuOrganizationMaps({
          apiUrl,
          accessToken,
          organizationId,
        }),
        fetchMenuPermissions({
          apiUrl,
          accessToken,
          userId,
          organizationId,
        }),
        fetchMenuCompanyLimits({ apiUrl, accessToken, userId, organizationId }),
      ])

      const nextMappedMenuIds = menuMaps.map((mapping) => mapping.menuId)
      const requestedMenuId =
        initialMenuName && userId === initialUserId ? menuList.find((menu) => isSameMenu(menu.menuName, initialMenuName))?.id : undefined
      setMappedMenuIds(nextMappedMenuIds)
      setPermissions(withRequestedView(buildDefaultPermissions(menuList, existingPermissions), requestedMenuId, nextMappedMenuIds))
      setCompanyLimits(nextCompanyLimits)
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Unable to load menu access."
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [initialMenuName, initialUserId])

  const loadUserOrganizations = useCallback(
    async (
      userId: string,
      sourceMappings: ManageableUserMappingRecord[],
      preferredOrganizationId?: string,
      nextMenus?: MenuRecord[],
    ) => {
      const menuList = nextMenus ?? menusRef.current

      if (!userId) {
        setOrganizations([])
        setSelectedOrganizationId("")
        setMappedMenuIds([])
        setPermissions(buildDefaultPermissions(menuList, []))
        return
      }

      setLoading(true)
      setError("")

      try {
        const userOrganizations = sourceMappings
          .filter((mapping) => mapping.userId === userId)
          .map((mapping) => ({
            ...mapping.organization,
            isDefault: mapping.isDefault,
          }))
        const nextOrganization =
          userOrganizations.find((organization) => organization.id === preferredOrganizationId)
          ?? userOrganizations.find((organization) => organization.isDefault)
          ?? userOrganizations[0]
          ?? null

        setOrganizations(userOrganizations)
        setSelectedOrganizationId(nextOrganization?.id ?? "")

        if (nextOrganization) {
          await loadOrganizationAccess(userId, nextOrganization.id, nextMenus)
        } else {
          setMappedMenuIds([])
          setPermissions(buildDefaultPermissions(menuList, []))
        }
      } catch (loadError) {
        const message = loadError instanceof Error ? loadError.message : "Unable to load user organizations."
        setError(message)
        toast.error(message)
      } finally {
        setLoading(false)
      }
    },
    [loadOrganizationAccess],
  )

  const loadWorkspace = useCallback(async () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")
    const storedUser = parseStoredAuthUser(window.localStorage.getItem("auth_user"))

    if (!apiUrl || !accessToken || !storedUser?.id) {
      setError("Please sign in again to manage menu permissions.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [nextUsers, menuResult] = await Promise.all([
        fetchManageableUserMappings({
          apiUrl,
          accessToken,
        }),
        fetchMenus({
          apiUrl,
          accessToken,
          page: 1,
          limit: 1000, // every menu: there are more than 100
        }),
      ])
      const editableMappings = nextUsers.filter((mapping) => mapping.userId !== storedUser.id)
      const userById = new Map<string, UserOption>()

      for (const mapping of editableMappings) {
        if (mapping.user && !userById.has(mapping.userId)) {
          userById.set(mapping.userId, {
            ...mapping.user,
            label: getUserLabel(mapping.user),
            value: mapping.user.id,
            role: mapping.role,
          })
        }
      }

      const editableUsers = [...userById.values()]
      // The requester, or nobody: never another user, who would get the permission by mistake.
      const nextUserId = (initialUserId ? editableUsers.find((user) => user.id === initialUserId) : editableUsers[0])?.id ?? ""
      if (initialUserId && !nextUserId) {
        setError("The user who asked for access was not found in your organizations. They may have been removed since. Choose a user yourself.")
      }

      setManageableMappings(editableMappings)
      setUsers(editableUsers)
      setMenus(menuResult.items)
      setSelectedUserId(nextUserId)

      if (nextUserId) {
        await loadUserOrganizations(
          nextUserId,
          editableMappings,
          nextUserId === initialUserId ? initialOrganizationId || readSelectedOrganizationId() : undefined,
          menuResult.items,
        )
      } else {
        setOrganizations([])
        setSelectedOrganizationId("")
        setMappedMenuIds([])
        setPermissions(buildDefaultPermissions(menuResult.items, []))
      }
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Unable to load menu permissions right now."
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [initialOrganizationId, initialUserId, loadUserOrganizations])

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      void loadWorkspace()
    }, 0)

    return () => window.clearTimeout(loadTimer)
  }, [loadWorkspace])

  async function handleUserChange(userId: string) {
    setSelectedUserId(userId)
    await loadUserOrganizations(userId, manageableMappingsRef.current)
  }

  async function handleOrganizationChange(organizationId: string) {
    setSelectedOrganizationId(organizationId)
    await loadOrganizationAccess(selectedUserId, organizationId)
  }

  function toggleMapping(menuId: string, value: boolean) {
    setMappedMenuIds((currentMenuIds) => {
      if (value) {
        return currentMenuIds.includes(menuId) ? currentMenuIds : [...currentMenuIds, menuId]
      }

      return currentMenuIds.filter((currentMenuId) => currentMenuId !== menuId)
    })

    if (!value) {
      setPermissions((currentPermissions) =>
        currentPermissions.map((permission) =>
          permission.menuId === menuId
            ? {
              ...permission,
              canView: false,
              canCreate: false,
              canUpdate: false,
              canDelete: false,
            }
            : permission,
        ),
      )
    }
  }

  function togglePermission(menuId: string, key: PermissionKey, value: boolean) {
    if (!mappedMenuIdSet.has(menuId)) {
      return
    }

    setPermissions((currentPermissions) =>
      currentPermissions.map((permission) =>
        permission.menuId === menuId
          ? {
            ...permission,
            [key]: value,
            canView: key !== "canView" && value ? true : key === "canView" ? value : permission.canView,
          }
          : permission,
      ),
    )
  }

  function resetMenuFilters() {
    setRequestedMenuOnly(false)
    setMenuSearch("")
    setMenuFilterMode("all")
  }

  async function handleSave() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL
    const accessToken = window.localStorage.getItem("access_token")

    if (!apiUrl || !accessToken) {
      toast.error("Please sign in again to save menu access.")
      return
    }

    if (!selectedUserId || !selectedOrganizationId) {
      toast.error("Select a user and organization before saving menu access.")
      return
    }

    setSaving(true)

    try {
      const nextMappedMenuIds = [...new Set(mappedMenuIds)]
      await saveMenuOrganizationMaps({
        apiUrl,
        accessToken,
        organizationId: selectedOrganizationId,
        menuIds: nextMappedMenuIds,
      })

      const savedPermissions = await saveMenuPermissions({
        apiUrl,
        accessToken,
        userId: selectedUserId,
        organizationId: selectedOrganizationId,
        // A company-based menu carries its companies ([] = all of the user's companies).
        permissions: permissions
          .filter((permission) => nextMappedMenuIds.includes(permission.menuId))
          .map((permission) =>
            companyLimits.scopedMenuIds.includes(permission.menuId)
              ? { ...permission, companyIds: companyLimits.limits[permission.menuId] ?? [] }
              : permission,
          ),
      })

      setMappedMenuIds(nextMappedMenuIds)
      setPermissions(buildDefaultPermissions(menus, savedPermissions))
      toast.success("Menu access saved successfully.")
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Unable to save menu access right now."
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
      <div className="p-4 text-slate-950 dark:text-white sm:p-6">
        <section className="rounded-[2rem] border border-slate-200/80 bg-white/80 p-6 shadow-2xl shadow-slate-200/60 dark:border-white/10 dark:bg-slate-950/75 dark:shadow-black/25">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.38em] text-violet-600 dark:text-violet-300">
                IAM Access
              </p>
              <h1 className="mt-3 text-3xl font-black tracking-[-0.03em] sm:text-4xl">
                User menu access
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-300">
                <PageScopeNote />
                Select a user first, choose one of their organizations, map the available menus to
                that organization, then grant the user view, create, update, and delete access.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => void loadWorkspace()}
              disabled={loading}
            >
              <RefreshCcw className={loading ? "animate-spin" : ""} />
              Refresh
            </Button>
          </div>

          <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                User
              </p>
              <Combobox
                open={userComboboxOpen}
                onOpenChange={setUserComboboxOpen}
                items={users}
                value={selectedUser}
                onValueChange={(user) => {
                  setUserComboboxOpen(false)
                  if (user) {
                    void handleUserChange(user.id)
                  }
                }}
                isItemEqualToValue={(item, value) => item.id === value.id}
              >
                <ComboboxInput
                  placeholder={loading ? "Loading users..." : "Search users"}
                  disabled={loading || users.length === 0}
                  className="mt-2 w-full text-xs"
                />
                <ComboboxContent className="overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.14)] ring-1 ring-slate-950/5 backdrop-blur dark:border-white/10 dark:bg-slate-950/95 dark:shadow-[0_18px_45px_rgba(0,0,0,0.38)]">
                  <div className="border-b border-slate-200/80 px-3 py-2.5 dark:border-white/10">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                      User
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                      Search and choose a user to load their organizations.
                    </p>
                  </div>
                  <ComboboxEmpty className="py-5 text-xs">
                    {loading ? "Loading users..." : "No users available."}
                  </ComboboxEmpty>
                  <ComboboxList className="px-2 py-2">
                    {(user) => (
                      <ComboboxItem
                        key={user.id}
                        value={user}
                        className="cursor-pointer px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        <UsersRound className="size-3 text-slate-400 dark:text-slate-500" />
                        {user.label}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                Organization
              </p>
              <Select
                value={selectedOrganizationId}
                onValueChange={(value) => void handleOrganizationChange(value)}
                disabled={!selectedUserId || organizations.length === 0}
              >
                <SelectTrigger className="mt-2 h-10 w-full rounded-xl bg-white dark:bg-slate-950">
                  <SelectValue placeholder="Select organization" />
                </SelectTrigger>
                <SelectContent>
                  {organizations.map((organization) => (
                    <SelectItem key={organization.id} value={organization.id}>
                      {organization.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
              <p className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="h-4 w-4" />
                Org scoped
              </p>
              <p className="mt-1 text-xs leading-5">
                Saved access applies only to this user and organization.
              </p>
            </div>
          </div>
        </section>

        {error ? (
          <section className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100">
            {error}
          </section>
        ) : null}

        {initialMenuName && !loading && isRequester ? (
          <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-950 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-100">
            <p className="min-w-0 flex-1 wrap-break-word">
              {requestedMenu ? (
                <>
                  <span className="font-bold">{selectedUser ? getUserLabel(selectedUser) : "This user"}</span> asked for View permission on{" "}
                  <span className="font-bold">{requestedMenu.menuName}</span>.{" "}
                  {mappedMenuIdSet.has(requestedMenu.id)
                    ? "View is ticked below. Add more permissions if needed, then press Save access; nothing is saved before that."
                    : "This organization does not have the menu: tick Map, then View, and press Save access."}
                </>
              ) : (
                <>The requested menu &quot;{initialMenuName}&quot; was not found. It may have been renamed since.</>
              )}
            </p>
            {requestedMenu && requestedMenuOnly ? (
              <Button type="button" variant="outline" className="rounded-full" onClick={resetMenuFilters}>
                Show all menus
              </Button>
            ) : null}
          </section>
        ) : null}

        <section className="mt-5 rounded-[1.75rem] border border-slate-200/80 bg-white/80 p-5 shadow-xl shadow-slate-200/50 dark:border-white/10 dark:bg-slate-950/75 dark:shadow-black/20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-black">Menu access matrix</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {selectedUser ? getUserLabel(selectedUser) : "No user"} in{" "}
                {selectedOrganization?.name || "no organization"} has {mappedMenuIds.length} mapped
                menu{mappedMenuIds.length === 1 ? "" : "s"}.
              </p>
            </div>
            <Button
              type="button"
              className="rounded-full"
              disabled={saving || loading || !selectedUserId || !selectedOrganizationId}
              onClick={() => void handleSave()}
            >
              {saving ? <Loader2 className="animate-spin" /> : <FileText />}
              Save access
            </Button>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
            <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={menuSearch}
                  onChange={(event) => {
                    setRequestedMenuOnly(false)
                    setMenuSearch(event.target.value)
                  }}
                  placeholder="Search menu by name, module, or description"
                  className="h-11 rounded-xl bg-white pl-9 dark:bg-slate-950"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["all", "mapped", "unmapped"] as MenuFilterMode[]).map((mode) => (
                  <Button
                    key={mode}
                    type="button"
                    variant={menuFilterMode === mode ? "default" : "outline"}
                    className="h-10 rounded-full capitalize"
                    onClick={() => {
                      setRequestedMenuOnly(false)
                      setMenuFilterMode(mode)
                    }}
                  >
                    {mode}
                  </Button>
                ))}
                {hasMenuFilters ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 rounded-full"
                    onClick={resetMenuFilters}
                  >
                    <X className="h-4 w-4" />
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="outline" className="rounded-full">
                Showing {filteredMenus.length} of {menus.length}
              </Badge>
              <Badge variant="secondary" className="rounded-full">
                {mappedMenuIds.length} mapped
              </Badge>
              <Badge variant="outline" className="rounded-full">
                {Math.max(menus.length - mappedMenuIds.length, 0)} unmapped
              </Badge>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 p-8 text-sm text-slate-500 dark:border-white/10">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading menu access
              </div>
            ) : !users.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
                <p className="font-bold">No users available.</p>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Add another user before assigning menu access.
                </p>
              </div>
            ) : !organizations.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
                <p className="font-bold">This user has no organizations.</p>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Map the user to an organization before assigning menu access.
                </p>
              </div>
            ) : !menus.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
                <p className="font-bold">No menu entries found.</p>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Create menu entries under App Config before assigning permissions.
                </p>
              </div>
            ) : !filteredMenus.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
                <p className="font-bold">No menu matches your search.</p>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Try another name/module or clear the menu filters.
                </p>
                <Button type="button" variant="outline" className="mt-4 rounded-full" onClick={resetMenuFilters}>
                  Clear filters
                </Button>
              </div>
            ) : (
              filteredMenus.map((menu) => {
                const permission = permissionByMenuId.get(menu.id)
                const isMapped = mappedMenuIdSet.has(menu.id)
                const isCompanyScoped = companyLimits.scopedMenuIds.includes(menu.id)

                return (
                  <article
                    key={menu.id}
                    className={cn(
                      "grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5 lg:grid-cols-[1fr_auto]",
                      isRequester && menu.id === requestedMenu?.id && "border-violet-400 ring-2 ring-violet-400/40 dark:border-violet-400/60",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-xs font-black text-white dark:bg-white dark:text-slate-950">
                          {getAuthInitials(menu.menuName)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate font-black">{menu.menuName}</h3>
                          <p className="truncate text-xs font-bold uppercase tracking-[0.16em] text-violet-700 dark:text-violet-300">
                            {getMenuModuleName(menu)}
                          </p>
                        </div>
                      </div>
                      {menu.description ? (
                        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                          {menu.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-100">
                        <Checkbox
                          checked={isMapped}
                          onCheckedChange={(checked) => toggleMapping(menu.id, Boolean(checked))}
                        />
                        Map
                      </label>
                      {PERMISSION_LABELS.map((item) => (
                        <label
                          key={item.key}
                          className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-white/10 dark:bg-slate-950"
                        >
                          <Checkbox
                            checked={Boolean(permission?.[item.key])}
                            disabled={!isMapped}
                            onCheckedChange={(checked) =>
                              togglePermission(menu.id, item.key, Boolean(checked))
                            }
                          />
                          {item.label}
                        </label>
                      ))}
                      {isCompanyScoped ? (
                        <div className="col-span-2 sm:col-span-5 sm:justify-self-end">
                          <MenuCompanyPicker
                            menuName={menu.menuName}
                            choices={companyLimits.choices}
                            value={companyLimits.limits[menu.id] ?? []}
                            disabled={!isMapped || !permission?.canView}
                            onChange={(companyIds) =>
                              setCompanyLimits((current) => ({ ...current, limits: { ...current.limits, [menu.id]: companyIds } }))
                            }
                          />
                        </div>
                      ) : null}
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </section>
      </div>
    </ScrollArea>
  )
}
