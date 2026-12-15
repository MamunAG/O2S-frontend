"use client"

import { useMemo, useState } from "react"
import { Loader2, Sprout } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { StatutoryRulesSection, type StatutoryRuleFilters } from "./component/active-statutory-rules-section"
import {
  EMPTY_STATUTORY_RULE,
  StatutoryRuleEntryForm,
  type StatutoryRuleFormValues,
} from "./component/statutory-rule-entry-form"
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
  const [values, setValues] = useState<StatutoryRuleFormValues>(EMPTY_STATUTORY_RULE)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [seeding, setSeeding] = useState(false)
  const [target, setTarget] = useState<StatutoryRuleRecord | null>(null)
  const [approving, setApproving] = useState(false)

  async function submit() {
    if (!values.code.trim() || !values.name.trim() || !values.jurisdiction.trim() || !values.effectiveFrom || !values.sourceUrl.trim()) {
      setError("Code, name, jurisdiction, effective-from date, and source URL are required.")
      return
    }
    let rules: unknown
    try {
      rules = JSON.parse(values.rules)
    } catch {
      setError("Rules must be a valid JSON object.")
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const saved = await createStatutoryRule(context(), {
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        jurisdiction: values.jurisdiction.trim().toUpperCase(),
        effectiveFrom: values.effectiveFrom,
        effectiveTo: values.effectiveTo || null,
        rules,
        sourceUrl: values.sourceUrl.trim(),
        sourcePublishedAt: values.sourcePublishedAt || null,
      })
      toast.success("Statutory rule pack created as a draft.")
      // R32: the dialog stays open on the saved pack (packs are not edited)
      setViewing(saved)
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
      await seedBangladeshRules(context())
      toast.success("Bangladesh default rule pack added for legal review.")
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
        description="দেশভিত্তিক বেতনের আইনি নিয়ম-প্যাকের সংস্করণ, উৎস, যাচাই আর লক রাখুন।"
        badges={[
          { label: `${records.length} versions`, variant: "secondary" },
          { label: `${records.length - drafts.length} approved` },
          { label: `${drafts.length} awaiting review` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={() => {
          setValues(EMPTY_STATUTORY_RULE)
          setViewing(null)
          setError("")
          setOpen(true)
        }}
        createLabel="New rule pack"
        actions={
          <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={seeding} onClick={seed}>
            {seeding ? <Loader2 className="size-3.5 animate-spin" /> : <Sprout className="size-3.5" />}
            Seed Bangladesh defaults
          </Button>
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
        onView={(item) => {
          setViewing(item)
          setError("")
          setOpen(true)
        }}
        onApprove={setTarget}
      />
      <StatutoryRulesSection
        kind="secondary"
        data={pageOf(drafts, draftPage, DRAFT_PAGE_SIZE)}
        loading={loading}
        page={draftPage}
        totalPages={Math.max(1, Math.ceil(drafts.length / DRAFT_PAGE_SIZE))}
        onPageChange={setDraftPage}
        onView={(item) => {
          setViewing(item)
          setError("")
          setOpen(true)
        }}
        onApprove={setTarget}
      />
      <StatutoryRuleEntryForm
        open={open}
        viewing={viewing}
        values={values}
        submitting={submitting}
        error={error}
        onOpenChange={setOpen}
        onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
        onSubmit={submit}
      />
      <HrConfirmDialog
        open={Boolean(target)}
        title="Approve statutory rule pack?"
        description="অনুমোদনের পর এই সংস্করণ লক হয়ে যাবে। উৎস আর নিয়মের আইনি যাচাই শেষ হয়েছে কিনা নিশ্চিত করুন।"
        confirmLabel="Approve and lock"
        working={approving}
        onOpenChange={(next) => (next ? null : setTarget(null))}
        onConfirm={approve}
      />
    </HrWorkspaceLayout>
  )
}
