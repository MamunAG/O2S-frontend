"use client"

import { useMemo, useState } from "react"
import { Sprout } from "lucide-react"
import { toast } from "sonner"

import { AppActionButton } from "@/components/app-action-button"
import { StatutoryRulesSection, type StatutoryRuleFilters } from "./component/active-statutory-rules-section"
import { StatutoryRuleEntryForm } from "./component/statutory-rule-entry-form"
import { emptyRuleForm, ruleFormOf, rulePayload, type StatutoryRuleForm } from "./statutory-rules.types"
import { approveStatutoryRule, createStatutoryRule, listStatutoryRules, seedBangladeshRules } from "../operations/operations.service"
import type { StatutoryRuleRecord } from "../operations/operations.types"
import { HrConfirmDialog } from "../shared/hr-confirm-dialog"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

const EMPTY: StatutoryRuleRecord[] = []
const DRAFT_PAGE_SIZE = 5

function pageOf<T>(rows: T[], page: number, size: number) {
  return rows.slice((page - 1) * size, page * size)
}

export function StatutoryRulesWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const key = organizationId ? JSON.stringify([organizationId, refreshVersion]) : null
  const { data: records, loading } = useHrLoad(key, () => listStatutoryRules(context()), EMPTY, (caught) =>
    handleError(caught, "Unable to load statutory rules."),
  )
  const [filters, setFilters] = useState<StatutoryRuleFilters>({ search: "", reviewStatus: "" })
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [draftPage, setDraftPage] = useState(1)
  const rows = useMemo(() => {
    const term = filters.search.trim().toLowerCase()
    return records.filter(
      (item) =>
        (!filters.reviewStatus || (filters.reviewStatus === "APPROVED") === (item.reviewStatus === "APPROVED")) &&
        `${item.code} ${item.name} ${item.jurisdiction}`.toLowerCase().includes(term),
    )
  }, [filters, records])
  const drafts = useMemo(() => records.filter((item) => item.reviewStatus !== "APPROVED"), [records])

  const [open, setOpen] = useState(false)
  const [viewing, setViewing] = useState<StatutoryRuleRecord | null>(null)
  const [form, setForm] = useState<StatutoryRuleForm>(emptyRuleForm)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [seeding, setSeeding] = useState(false)
  const [target, setTarget] = useState<StatutoryRuleRecord | null>(null)
  const [approving, setApproving] = useState(false)

  /** The form for a new pack: empty, or the rules of a saved one (its next version). */
  function create(from?: StatutoryRuleRecord) {
    setForm(from ? ruleFormOf(from) : emptyRuleForm())
    setViewing(null)
    setError("")
    setOpen(true)
  }

  function view(item: StatutoryRuleRecord) {
    setForm(ruleFormOf(item))
    setViewing(item)
    setError("")
    setOpen(true)
  }

  async function submit() {
    const payload = rulePayload(form)
    if (typeof payload === "string") {
      setError(payload)
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const saved = await createStatutoryRule(context(), payload)
      toast.success("Statutory rule pack created as a draft.")
      // R32: the dialog stays open on the saved pack (packs are not edited)
      view(saved)
      triggerRefresh()
    } catch (caught) {
      setError(handleError(caught, "Unable to create the rule pack.", false))
    } finally {
      setSubmitting(false)
    }
  }

  async function seed() {
    setSeeding(true)
    try {
      const pack = await seedBangladeshRules(context())
      toast.success(
        pack.reviewStatus === "APPROVED"
          ? "The Bangladesh rules are already in the list and approved."
          : "Bangladesh rules are in the list as a draft. Have your accountant check them before approval.",
      )
      view(pack)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to add the Bangladesh rules.")
    } finally {
      setSeeding(false)
    }
  }

  async function approve() {
    if (!target) return
    setApproving(true)
    try {
      await approveStatutoryRule(context(), target.id)
      toast.success("Statutory rule pack approved and locked.")
      setTarget(null)
      triggerRefresh()
    } catch (caught) {
      handleError(caught, "Unable to approve the rule pack.")
    } finally {
      setApproving(false)
    }
  }

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="Statutory Rules"
        description="আয়কর আর প্রভিডেন্ট ফান্ডের হার, উৎস আর অনুমোদন; শুধু অনুমোদিত প্যাকই পেরোলে চলে।"
        badges={[
          { label: `${records.length} versions`, variant: "secondary" },
          { label: `${records.length - drafts.length} approved` },
          { label: `${drafts.length} awaiting review` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={() => create()}
        createLabel="New rule pack"
        actions={
          <AppActionButton icon={<Sprout />} loading={seeding} disabled={seeding} onClick={seed}>
            Seed Bangladesh defaults
          </AppActionButton>
        }
      />
      <StatutoryRulesSection
        kind="active"
        data={pageOf(rows, page, limit)}
        loading={loading}
        filters={filters}
        onFilterChange={(next) => {
          setFilters(next)
          setPage(1)
        }}
        page={page}
        totalPages={Math.max(1, Math.ceil(rows.length / limit))}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onView={view}
        onNewVersion={create}
        onApprove={setTarget}
      />
      <StatutoryRulesSection
        kind="secondary"
        data={pageOf(drafts, draftPage, DRAFT_PAGE_SIZE)}
        loading={loading}
        page={draftPage}
        totalPages={Math.max(1, Math.ceil(drafts.length / DRAFT_PAGE_SIZE))}
        onPageChange={setDraftPage}
        onView={view}
        onNewVersion={create}
        onApprove={setTarget}
      />
      <StatutoryRuleEntryForm
        open={open}
        viewing={viewing}
        form={form}
        submitting={submitting}
        error={error}
        onOpenChange={setOpen}
        onChange={setForm}
        onSubmit={submit}
        onAddNew={() => create()}
      />
      <HrConfirmDialog
        open={Boolean(target)}
        title="Approve statutory rule pack?"
        description="অনুমোদনের পর এই সংস্করণ লক হবে আর নতুন পেরোলে এর হার ধরে কর ও প্রভিডেন্ট ফান্ড কাটা হবে। হিসাবরক্ষক সংখ্যাগুলো যাচাই করেছেন কিনা নিশ্চিত করুন।"
        confirmLabel="Approve and lock"
        working={approving}
        onOpenChange={(next) => (next ? null : setTarget(null))}
        onConfirm={approve}
      />
    </HrWorkspaceLayout>
  )
}
