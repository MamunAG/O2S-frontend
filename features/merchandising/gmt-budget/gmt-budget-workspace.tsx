"use client"

// GMT Budget list: one row per PO + style of the organization's jobs (GET gmt-budget/po-style-list), DONE when it
// has a budget, NOT DONE when it has none, with the budget's approval status. Ported from ClickERP's gmt-budget.index;
// the look is this app's. A budget is submitted for approval from its row menu or editor (document type "gmt-budget"),
// and is locked while it waits, once approved or rejected.

import { useCallback, useEffect, useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { ClipboardCheck, Eye, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { APP_AUDIT_COLUMN_CLASS_NAMES, AppAuditLines, appAuditColumns } from "@/components/app-audit-columns"
import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { AppDataFilterForm, FILTER_DEBOUNCE_MS } from "@/components/app-data-filter-form"
import { AppDataSection } from "@/components/app-data-section"
import { AppDatePicker } from "@/components/app-date-picker"
import { ModulePageHeader } from "@/components/module-page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { DocumentApprovalDialog } from "@/features/approvals/component/document-approval-dialog"
import { documentStatusClassName, documentStatusLabel, isApprovalLocked } from "@/features/approvals/approvals.utils"
import { fetchCurrentMenuPermission } from "@/features/iam/menu-permissions/menu-permission.service"
import { endSession, parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedOrganizationId, SELECTED_ORGANIZATION_CHANGED_EVENT } from "@/lib/organization-selection"
import { cn } from "@/lib/utils"

import { INPUT_CLASS, LookupCombobox, formatDate, formatNumber } from "../gmt-costing/component/gmt-ui"
import { loadBuyerOptions, loadStyleOptions, type ApiContext } from "../gmt-costing/gmt-costing.api"
import type { AccessRules, Option, PageMeta } from "../gmt-costing/gmt-costing.types"
import { deleteGmtBudget, fetchPoStyleList, loadPoOptions, type PoStyleFilters } from "./gmt-budget.api"
import { GMT_BUDGET_DOCUMENT_TYPE, type PoStyleRow } from "./gmt-budget.types"
import { GmtBudgetFormDialog, type BudgetSeed, type GmtBudgetDialogMode } from "./component/gmt-budget-form-dialog"

/** The API's menu name (GmtBudgetEndpoints.menuName). */
export const GMT_BUDGET_MENU_NAME = "Create Budget"

const NO_ACCESS: AccessRules = { canView: false, canCreate: false, canUpdate: false, canDelete: false }
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"
const ALL = "__all__"
// Block-level: an inline date button leaves descender space under it, and Reset would sit lower than it.
const DATE_FILTER_CLASS = `${INPUT_CLASS} flex`
const CELL_TEXT_CLASS = "truncate text-xs text-slate-700 dark:text-slate-200"

// Fixed widths: the table grows to their sum and scrolls inside its card.
const COLUMN_CLASS_NAMES: Record<string, string> = {
  ...APP_AUDIT_COLUMN_CLASS_NAMES,
  sl: "h-8 w-14 py-1",
  status: "h-8 w-28 py-1",
  approval: "h-8 w-28 py-1",
  buyer: "h-8 w-40 py-1",
  style: "h-8 w-44 py-1",
  po: "h-8 w-40 py-1",
  delivery: "h-8 w-28 py-1",
  budgetName: "h-8 w-48 py-1",
  budgetDate: "h-8 w-28 py-1",
  costing: "h-8 w-40 py-1",
  fob: "h-8 w-28 py-1",
  commission: "h-8 w-28 py-1",
  balance: "h-8 w-28 py-1",
  // pinned to the right at every width, so the row menu is always in reach
  actions: "sticky right-0 z-10 h-8 w-10 border-l border-slate-200/70 bg-white py-1 dark:border-white/10 dark:bg-slate-950",
}

type Filters = {
  buyer: Option | null
  style: Option | null
  po: Option | null
  status: "" | "true" | "false"
  approvalStatus: string
  fromDeliveryDate: string
  toDeliveryDate: string
  fromBudgetDate: string
  toBudgetDate: string
}

// the list opens on Budget Done, as ClickERP's (DEFAULT_STATUS)
const DEFAULT_FILTERS: Filters = {
  buyer: null,
  style: null,
  po: null,
  status: "true",
  approvalStatus: "",
  fromDeliveryDate: "",
  toDeliveryDate: "",
  fromBudgetDate: "",
  toBudgetDate: "",
}

const APPROVAL_FILTER_OPTIONS = [
  { value: ALL, label: "All approvals" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "APPROVED", label: "Approved" },
  { value: "RETURNED", label: "Returned" },
  { value: "REJECTED", label: "Rejected" },
]

/** desktop search rules: delivery dates only with no style / PO picked; budget dates only for Done without a style. */
function toQuery(f: Filters): PoStyleFilters {
  const noStyleOrPo = !f.style && !f.po
  return {
    buyerId: f.buyer?.value,
    styleId: f.style?.value,
    poId: f.po?.value,
    isBudgetDone: f.status,
    approvalStatus: f.status === "false" ? "" : f.approvalStatus,
    fromDeliveryDate: noStyleOrPo ? f.fromDeliveryDate : "",
    toDeliveryDate: noStyleOrPo ? f.toDeliveryDate : "",
    fromBudgetDate: f.status === "true" && !f.style ? f.fromBudgetDate : "",
    toBudgetDate: f.status === "true" && !f.style ? f.toBudgetDate : "",
  }
}

type Editor = { mode: GmtBudgetDialogMode; id: string | null; seed: BudgetSeed | null; key: number }

function ApprovalBadge({ row, className, onClick }: { row: PoStyleRow; className: string; onClick?: () => void }) {
  if (!row.budgetId) return <span className="text-xs text-slate-400">--</span>
  const badge = (
    <Badge variant="outline" className={cn(className, documentStatusClassName(row.approvalStatus))}>
      {documentStatusLabel(row.approvalStatus)}
    </Badge>
  )
  if (!onClick) return badge
  return (
    <button type="button" onClick={onClick} title="Open the approval" className="rounded-full">
      {badge}
    </button>
  )
}

export function GmtBudgetWorkspace({ apiUrl }: { apiUrl: string }) {
  const [organizationId, setOrganizationId] = useState(() => (typeof window === "undefined" ? "" : readSelectedOrganizationId()))
  const [access, setAccess] = useState<AccessRules | null>(null)
  const [accessError, setAccessError] = useState("")
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [rows, setRows] = useState<PoStyleRow[]>([])
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [error, setError] = useState("")
  const [loadedKey, setLoadedKey] = useState("")
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [approvalFor, setApprovalFor] = useState<PoStyleRow | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PoStyleRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  const ctx: ApiContext = useMemo(() => ({ apiUrl, organizationId }), [apiUrl, organizationId])

  const handleAuthFailure = useCallback((message: string) => {
    const lower = message.toLowerCase()
    if (!lower.includes("session expired") && !lower.includes("unauthorized")) return false
    endSession()
    return true
  }, [])

  const reportError = useCallback(
    (caught: unknown, fallback: string) => {
      const message = caught instanceof Error ? caught.message : fallback
      if (!handleAuthFailure(message)) toast.error(message)
      return message
    },
    [handleAuthFailure],
  )

  useEffect(() => {
    function onChange(event: Event) {
      const next = event instanceof CustomEvent ? event.detail?.organizationId : readSelectedOrganizationId()
      setOrganizationId(next || "")
      setPage(1)
    }
    window.addEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(SELECTED_ORGANIZATION_CHANGED_EVENT, onChange)
  }, [])

  useEffect(() => {
    let active = true
    async function load() {
      const token = window.localStorage.getItem("access_token")
      if (!token) {
        handleAuthFailure("Your session expired. Please sign in again.")
        return
      }
      if (parseStoredAuthUser(window.localStorage.getItem("auth_user"))?.role === "admin") {
        setAccess({ canView: true, canCreate: true, canUpdate: true, canDelete: true })
        return
      }
      try {
        const permission = await fetchCurrentMenuPermission({ apiUrl, accessToken: token, organizationId: organizationId || undefined, menuName: GMT_BUDGET_MENU_NAME })
        if (active) setAccess(permission)
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "Unable to load your GMT budget access."
        if (!handleAuthFailure(message) && active) {
          setAccess(NO_ACCESS)
          setAccessError(message)
        }
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [apiUrl, handleAuthFailure, organizationId])

  const requestKey = JSON.stringify([organizationId, filters, page, limit, refreshVersion])
  const loading = Boolean(access?.canView && organizationId) && loadedKey !== requestKey

  useEffect(() => {
    if (!access?.canView || !organizationId) return
    let active = true
    fetchPoStyleList(ctx, page, limit, toQuery(filters))
      .then((result) => {
        if (!active) return
        setRows(result?.items ?? [])
        setMeta(result?.meta ?? null)
        setError("")
      })
      .catch((caught) => active && setError(reportError(caught, "Unable to load the PO / style list.")))
      .finally(() => active && setLoadedKey(requestKey))
    return () => {
      active = false
    }
  }, [access?.canView, ctx, filters, limit, organizationId, page, reportError, requestKey])

  const refresh = useCallback(() => setRefreshVersion((v) => v + 1), [])
  const open = useCallback(
    (mode: GmtBudgetDialogMode, id: string | null, seed: BudgetSeed | null = null) => setEditor({ mode, id, seed, key: Date.now() }),
    [],
  )
  const changeFilters = useCallback((next: Filters) => {
    setFilters(next)
    setPage(1)
  }, [])

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteGmtBudget(ctx, deleteTarget.budgetId)
      toast.success(`The budget of ${deleteTarget.po} · ${deleteTarget.style} was deleted.`)
      setDeleteTarget(null)
      refresh()
    } catch (caught) {
      reportError(caught, "Unable to delete the GMT budget.")
    } finally {
      setDeleting(false)
    }
  }

  const canCreate = Boolean(access?.canCreate)
  const canUpdate = Boolean(access?.canUpdate)
  const canDelete = Boolean(access?.canDelete)

  const actions = useCallback(
    (row: PoStyleRow) => {
      // Locked while it waits for a decision, once approved or rejected (the API refuses the update: 409).
      const locked = isApprovalLocked(row.approvalStatus)
      const deletable = row.approvalStatus !== "SUBMITTED" && row.approvalStatus !== "APPROVED"
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon-sm" className="size-7 rounded-full">
              <MoreHorizontal className="size-3.5" />
              <span className="sr-only">Open actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {row.budgetId ? (
              <>
                <DropdownMenuItem onSelect={() => open("view", row.budgetId)}>
                  <Eye className="size-3.5" /> View
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setApprovalFor(row)}>
                  <ClipboardCheck className="size-3.5" /> Approval
                </DropdownMenuItem>
                {canUpdate && !locked ? (
                  <DropdownMenuItem onSelect={() => open("edit", row.budgetId)}>
                    <Pencil className="size-3.5" /> Edit
                  </DropdownMenuItem>
                ) : null}
                {canDelete && deletable ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleteTarget(row)}>
                      <Trash2 className="size-3.5" /> Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </>
            ) : canCreate ? (
              <DropdownMenuItem
                onSelect={() => open("create", null, { buyerId: row.buyerId, buyer: row.buyer, styleId: row.styleId, style: row.style, poId: row.poId, po: row.po })}
              >
                <Plus className="size-3.5" /> Create budget
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem disabled>No budget yet</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
    [canCreate, canDelete, canUpdate, open],
  )

  const columns = useMemo<ColumnDef<PoStyleRow>[]>(() => {
    const text = (id: string, header: string, value: (row: PoStyleRow) => string): ColumnDef<PoStyleRow> => ({
      id,
      header,
      cell: ({ row }) => <p className={CELL_TEXT_CLASS}>{value(row.original)}</p>,
    })
    const number = (id: string, header: string, value: (row: PoStyleRow) => number): ColumnDef<PoStyleRow> => ({
      id,
      header: () => <p className="text-right">{header}</p>,
      cell: ({ row }) => (
        <p className={`${CELL_TEXT_CLASS} text-right tabular-nums`}>{row.original.budgetId ? formatNumber(value(row.original), 2) : "--"}</p>
      ),
    })
    return [
      {
        id: "sl",
        header: "SL",
        cell: ({ row }) => <span className="text-xs tabular-nums text-slate-700 dark:text-slate-200">{(page - 1) * limit + row.index + 1}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={row.original.budgetId ? "secondary" : "outline"} className="rounded-full px-2 py-0 text-[11px]">
            {row.original.status || (row.original.budgetId ? "DONE" : "NOT DONE")}
          </Badge>
        ),
      },
      {
        id: "approval",
        header: "Approval",
        cell: ({ row }) => (
          <ApprovalBadge row={row.original} className="rounded-full px-2 py-0 text-[11px]" onClick={() => setApprovalFor(row.original)} />
        ),
      },
      text("buyer", "Buyer", (r) => r.buyer || "--"),
      {
        id: "style",
        header: "Style",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className={CELL_TEXT_CLASS}>{row.original.style}</p>
            {row.original.styleName ? <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{row.original.styleName}</p> : null}
          </div>
        ),
      },
      {
        id: "po",
        header: "PO",
        cell: ({ row }) =>
          row.original.budgetId ? (
            <button
              type="button"
              className="block w-full truncate text-left text-xs font-semibold text-slate-950 hover:underline dark:text-slate-50"
              onClick={() => open(canUpdate && !isApprovalLocked(row.original.approvalStatus) ? "edit" : "view", row.original.budgetId)}
            >
              {row.original.po}
            </button>
          ) : (
            <p className={CELL_TEXT_CLASS}>{row.original.po}</p>
          ),
      },
      text("delivery", "First Delivery", (r) => formatDate(r.firstDeliveryDate)),
      text("budgetName", "Budget", (r) => r.budgetName || "--"),
      text("budgetDate", "Budget Date", (r) => formatDate(r.budgetDate)),
      text("costing", "GMT Costing", (r) => r.costingNo || "--"),
      number("fob", "Total FOB ($)", (r) => r.totalFob),
      number("commission", "Buying Comm. %", (r) => r.buyingCommission),
      number("balance", "Balance ($)", (r) => r.balanceValue),
      ...appAuditColumns<PoStyleRow>(),
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => <div className="pr-1 text-right">{actions(row.original)}</div>,
      },
    ]
  }, [actions, canUpdate, limit, open, page])

  const pageSummary = useMemo(() => {
    if (!meta || meta.total === 0) return "No PO / style found"
    const start = (meta.page - 1) * meta.limit + 1
    return `Showing ${start}-${Math.min(meta.page * meta.limit, meta.total)} of ${meta.total}`
  }, [meta])

  const buyerId = filters.buyer?.value
  const styleId = filters.style?.value
  const loadBuyers = useCallback((p: AppComboboxLoadParams) => loadBuyerOptions(ctx, p), [ctx])
  const loadStyles = useCallback((p: AppComboboxLoadParams) => loadStyleOptions(ctx, p, buyerId), [buyerId, ctx])
  const loadPos = useCallback((p: AppComboboxLoadParams) => loadPoOptions(ctx, p, buyerId, styleId), [buyerId, ctx, styleId])

  const deliveryDisabled = Boolean(filters.style || filters.po)
  const budgetDateDisabled = filters.status !== "true" || Boolean(filters.style)
  const dateField = (id: string, label: string, key: "fromDeliveryDate" | "toDeliveryDate" | "fromBudgetDate" | "toBudgetDate", disabled: boolean) => ({
    id,
    label,
    kind: "custom" as const,
    control: (
      <AppDatePicker
        id={id}
        disabled={disabled}
        value={filters[key]}
        onValueChange={(value) => changeFilters({ ...filters, [key]: value })}
        className={DATE_FILTER_CLASS}
      />
    ),
  })

  const problem = accessError && !access?.canView ? accessError : access && !access.canView ? "You do not have permission to view GMT budgets." : ""

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className={PAGE_CLASS}>
          <ModulePageHeader
            eyebrow="Costing & budget"
            title="GMT Budget"
            description="স্টাইলের GMT কস্টিং PO-তে বসিয়ে বাজেট তৈরি, পর্যালোচনা ও অনুমোদনের জন্য পাঠান।"
            badges={problem ? [] : [{ label: `Total ${meta?.total ?? rows.length}`, variant: "secondary" }]}
            onRefresh={refresh}
            onCreate={!problem && canCreate ? () => open("create", null) : undefined}
            createLabel="New GMT budget"
          />

          {problem ? (
            <Card>
              <CardContent className="p-6 text-sm text-destructive">{problem}</CardContent>
            </Card>
          ) : null}
          {error ? (
            <Card>
              <CardContent className="p-6 text-sm text-destructive">{error}</CardContent>
            </Card>
          ) : null}

          {access?.canView ? (
            <AppDataSection
              data={rows}
              columns={columns}
              loading={loading}
              getRowId={(r) => `${r.poId}-${r.styleId}`}
              pageSummary={pageSummary}
              page={page}
              totalPages={meta?.totalPages ?? 1}
              pageSize={limit}
              pageSizeOptions={[5, 10, 25, 50]}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setLimit(size)
                setPage(1)
              }}
              leadingColumnIds={["sl", "status"]}
              columnClassNames={COLUMN_CLASS_NAMES}
              columnResizeStorageKey="gmt-budget-list"
              emptyState={<p className="p-8 text-center text-sm text-slate-500">No PO and style match the filters.</p>}
              renderMobileItem={(r) => (
                <article className="rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {r.po} · {r.style}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
                        {r.buyer}
                        {r.budgetName ? ` · ${r.budgetName}` : ""}
                      </p>
                    </div>
                    {actions(r)}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge variant={r.budgetId ? "secondary" : "outline"} className="rounded-full">
                      {r.status}
                    </Badge>
                    {r.budgetId ? <ApprovalBadge row={r} className="rounded-full px-3 py-1" onClick={() => setApprovalFor(r)} /> : null}
                    {r.budgetId ? (
                      <Badge variant="outline" className="rounded-full">
                        FOB {formatNumber(r.totalFob, 2)}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <AppAuditLines record={r} />
                  </div>
                </article>
              )}
              filters={
                <AppDataFilterForm
                  fields={[
                    {
                      id: "budgetFilterBuyer",
                      label: "Buyer",
                      kind: "custom",
                      control: (
                        <LookupCombobox
                          id="budgetFilterBuyer"
                          value={filters.buyer ? filters.buyer.value : null}
                          label={filters.buyer?.label ?? ""}
                          loadItems={loadBuyers}
                          placeholder="All buyers"
                          inputClassName={INPUT_CLASS}
                          onChange={(o) => changeFilters({ ...filters, buyer: o, style: null, po: null })}
                        />
                      ),
                    },
                    {
                      id: "budgetFilterStyle",
                      label: "Style",
                      kind: "custom",
                      control: (
                        <LookupCombobox
                          key={buyerId ?? "any"}
                          id="budgetFilterStyle"
                          value={filters.style ? filters.style.value : null}
                          label={filters.style?.label ?? ""}
                          loadItems={loadStyles}
                          placeholder="All styles"
                          inputClassName={INPUT_CLASS}
                          onChange={(o) => changeFilters({ ...filters, style: o, po: null })}
                        />
                      ),
                    },
                    {
                      id: "budgetFilterPo",
                      label: "PO",
                      kind: "custom",
                      control: (
                        <LookupCombobox
                          key={`${buyerId}-${styleId}`}
                          id="budgetFilterPo"
                          value={filters.po ? filters.po.value : null}
                          label={filters.po?.label ?? ""}
                          loadItems={loadPos}
                          placeholder="All POs"
                          inputClassName={INPUT_CLASS}
                          onChange={(o) => changeFilters({ ...filters, po: o })}
                        />
                      ),
                    },
                    {
                      id: "budgetFilterStatus",
                      label: "Status",
                      kind: "select",
                      value: filters.status || ALL,
                      options: [
                        { value: "true", label: "Budget done" },
                        { value: "false", label: "Budget not done" },
                        { value: ALL, label: "All" },
                      ],
                      onValueChange: (v) => changeFilters({ ...filters, status: v === ALL ? "" : (v as "true" | "false") }),
                    },
                    {
                      id: "budgetFilterApproval",
                      label: "Approval",
                      kind: "select",
                      value: filters.approvalStatus || ALL,
                      placeholder: "All approvals",
                      options: APPROVAL_FILTER_OPTIONS,
                      onValueChange: (v) => changeFilters({ ...filters, approvalStatus: v === ALL ? "" : v }),
                    },
                    dateField("budgetFilterDelFrom", "Delivery From", "fromDeliveryDate", deliveryDisabled),
                    dateField("budgetFilterDelTo", "Delivery To", "toDeliveryDate", deliveryDisabled),
                    dateField("budgetFilterFrom", "Budget Date From", "fromBudgetDate", budgetDateDisabled),
                    dateField("budgetFilterTo", "Budget Date To", "toBudgetDate", budgetDateDisabled),
                  ]}
                  debounceMs={FILTER_DEBOUNCE_MS}
                  onReset={() => changeFilters(DEFAULT_FILTERS)}
                />
              }
            />
          ) : null}
        </div>
      </ScrollArea>

      {editor ? (
        <GmtBudgetFormDialog
          key={editor.key}
          mode={editor.mode}
          budgetId={editor.id}
          seed={editor.seed}
          ctx={ctx}
          access={access ?? NO_ACCESS}
          onAuthFailure={handleAuthFailure}
          onOpenChange={(isOpen) => {
            if (!isOpen) setEditor(null)
          }}
          onSaved={() => refresh()}
          onAddNew={canCreate ? () => open("create", null) : undefined}
          onOpenBudget={(id) => open(canUpdate ? "edit" : "view", id)}
          onApprovalChanged={refresh}
        />
      ) : null}

      {approvalFor?.budgetId ? (
        <DocumentApprovalDialog
          ctx={ctx}
          documentType={GMT_BUDGET_DOCUMENT_TYPE}
          documentId={approvalFor.budgetId}
          documentLabel={`GMT Budget · ${approvalFor.budgetName || `${approvalFor.po} · ${approvalFor.style}`}`}
          approvalStatus={approvalFor.approvalStatus}
          canSubmit={canUpdate}
          onOpenChange={(isOpen) => {
            if (!isOpen) setApprovalFor(null)
          }}
          onChanged={refresh}
        />
      ) : null}

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete GMT budget?"
        description={`The budget of ${deleteTarget?.po ?? ""} · ${deleteTarget?.style ?? ""} and all its rows will be deleted permanently. A budget a booking was made from cannot be deleted.`}
        confirmLabel="Delete"
        destructive
        working={deleting}
        onOpenChange={(isOpen) => !isOpen && setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
