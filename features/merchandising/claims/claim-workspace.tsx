"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"

import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { ScrollArea } from "@/components/ui/scroll-area"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import {
  moneyIn,
  PaymentDeletedSection,
  PaymentDeleteDialogs,
  PaymentPageSkeleton,
  RecentlyDeletedBanner,
} from "@/features/merchandising/payments/component/payment-common"
import { NO_ACCESS, usePaymentDocuments, type PaymentDocumentConfig } from "@/features/merchandising/payments/use-payment-documents"

import {
  addClaimRecovery,
  agreeClaim,
  createClaim,
  deleteClaim,
  deleteClaimRecovery,
  downloadAttachment,
  fetchClaim,
  fetchClaims,
  loadBuyerOptions,
  loadCurrencyCodeOptions,
  loadInspectionOptions,
  loadInvoiceOptions,
  loadShipmentOptions,
  loadSupplierOptions,
  permanentlyDeleteClaim,
  rejectClaim,
  reopenClaim,
  restoreClaim,
  saveBlob,
  setClaimCompanyShare,
  updateClaim,
  updateClaimRecovery,
  uploadFile,
} from "./claim.api"
import {
  buildClaimPayload,
  claimLabel,
  claimTypeLabel,
  dayOf,
  EMPTY_FILTERS,
  emptyFormValues,
  formatDay,
  formErrors,
  recordToFormInfo,
  recordToFormValues,
  type AttachedFile,
  type ClaimFilterValues,
  type ClaimFormInfo,
  type ClaimFormValues,
  type ClaimRecord,
  type ClaimRecovery,
} from "./claim.types"
import { ActiveClaimsSection, claimSteps, type ClaimRowAction } from "./component/active-claims-section"
import {
  ClaimDecisionDialog,
  decisionBody,
  decisionErrors,
  decisionValuesFor,
  type ClaimDecisionMode,
  type ClaimDecisionTarget,
  type ClaimDecisionValues,
} from "./component/claim-decision-dialog"
import { ClaimFilters, type ClaimFilterLoaders } from "./component/claim-filters"
import { ClaimFormDialog, type ClaimActions, type ClaimLookups } from "./component/claim-form-dialog"
import {
  ClaimRecoveryDialog,
  recoveryBody,
  recoveryErrors,
  recoveryValuesFor,
  type ClaimRecoveryTarget,
  type ClaimRecoveryValues,
} from "./component/claim-recovery-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const CONFIG: PaymentDocumentConfig<ClaimRecord, ClaimFilterValues, ClaimFormValues, ClaimFormInfo> = {
  menuName: "Claim",
  noun: "claim",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchClaims,
  fetchOne: fetchClaim,
  create: createClaim,
  update: updateClaim,
  remove: deleteClaim,
  restore: restoreClaim,
  removePermanently: permanentlyDeleteClaim,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildClaimPayload,
  numberOf: (record) => record.claimNo ?? "",
}

/** What the step dialogs need of a claim: a list row or the editor's stored copy. */
type ClaimSnapshot = Pick<
  ClaimRecord,
  | "id"
  | "claimNo"
  | "claimDate"
  | "currencyCode"
  | "claimedAmount"
  | "agreedAmount"
  | "companyShareAmount"
  | "recoveredAmount"
  | "supplierId"
  | "supplierName"
  | "decidedDate"
  | "status"
  | "settledAmount"
  | "recoveryBalanceAmount"
>

const decisionTargetOf = (claim: ClaimSnapshot): ClaimDecisionTarget => ({
  id: claim.id,
  claimNo: claim.claimNo ?? "",
  claimDate: dayOf(claim.claimDate),
  currencyCode: claim.currencyCode ?? "",
  claimedAmount: claim.claimedAmount ?? 0,
  agreedAmount: claim.agreedAmount ?? 0,
  companyShareAmount: claim.companyShareAmount ?? 0,
  recoveredAmount: claim.recoveredAmount ?? 0,
  supplier: claim.supplierId ? { value: claim.supplierId, label: claim.supplierName || "" } : null,
})

const recoveryTargetOf = (claim: ClaimSnapshot, recovery: ClaimRecovery | null): ClaimRecoveryTarget => ({
  claimId: claim.id,
  claimNo: claim.claimNo ?? "",
  currencyCode: claim.currencyCode ?? "",
  supplierName: claim.supplierName ?? "",
  decidedDate: dayOf(claim.decidedDate),
  companyShareAmount: claim.companyShareAmount ?? 0,
  recoveredAmount: claim.recoveredAmount ?? 0,
  recovery,
})

const EMPTY_DECISION: ClaimDecisionValues = { agreedAmount: "", companyShareAmount: "", supplier: null, date: "", note: "" }
const EMPTY_RECOVERY: ClaimRecoveryValues = { recoveryDate: "", method: "DEBIT_NOTE", reference: "", amount: "", remarks: "" }

export function ClaimWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, reportError, triggerRefresh } = page

  const [decisionMode, setDecisionMode] = useState<ClaimDecisionMode | null>(null)
  const [decisionTarget, setDecisionTarget] = useState<ClaimDecisionTarget | null>(null)
  const [decisionValues, setDecisionValues] = useState<ClaimDecisionValues>(EMPTY_DECISION)
  const [recoveryTarget, setRecoveryTarget] = useState<ClaimRecoveryTarget | null>(null)
  const [recoveryValues, setRecoveryValues] = useState<ClaimRecoveryValues>(EMPTY_RECOVERY)
  const [reopenTarget, setReopenTarget] = useState<ClaimSnapshot | null>(null)
  const [removeRecovery, setRemoveRecovery] = useState<{ claim: ClaimSnapshot; recovery: ClaimRecovery } | null>(null)
  const [stepWorking, setStepWorking] = useState(false)
  const [stepError, setStepError] = useState("")

  const loaders = useMemo<ClaimFilterLoaders>(
    () => ({ buyer: (params) => loadBuyerOptions(ctx, params), supplier: (params) => loadSupplierOptions(ctx, params) }),
    [ctx],
  )

  const lookups = useMemo<ClaimLookups>(
    () => ({
      buyer: (params) => loadBuyerOptions(ctx, params),
      currency: (params) => loadCurrencyCodeOptions(ctx, params),
      supplier: (params) => loadSupplierOptions(ctx, params),
      invoice: (params, buyerId, currencyId) => loadInvoiceOptions(ctx, params, buyerId, currencyId),
      shipment: (params, buyerId) => loadShipmentOptions(ctx, params, buyerId),
      inspection: (params, buyerId) => loadInspectionOptions(ctx, params, buyerId),
    }),
    [ctx],
  )

  async function uploadClaimFile(file: File): Promise<AttachedFile> {
    const uploaded = await uploadFile(ctx, file)
    if (!uploaded?.id) throw new Error("The file was uploaded, but the API did not return it.")
    return { id: String(uploaded.id), name: uploaded.fileName || file.name }
  }

  async function downloadClaimFile(file: AttachedFile) {
    try {
      saveBlob(await downloadAttachment(ctx, file.id), file.name)
    } catch (caught) {
      reportError(caught, "The file could not be downloaded.")
    }
  }

  // ---------- steps ----------

  const openDecision = useCallback((mode: ClaimDecisionMode, claim: ClaimSnapshot) => {
    const target = decisionTargetOf(claim)
    setDecisionMode(mode)
    setDecisionTarget(target)
    setDecisionValues(decisionValuesFor(mode, target))
    setStepError("")
  }, [])

  const openRecovery = useCallback((claim: ClaimSnapshot, recovery: ClaimRecovery | null) => {
    const target = recoveryTargetOf(claim, recovery)
    setRecoveryTarget(target)
    setRecoveryValues(recoveryValuesFor(target))
    setStepError("")
  }, [])

  const openReopen = useCallback((claim: ClaimSnapshot) => {
    setReopenTarget(claim)
    setStepError("")
  }, [])

  function closeSteps() {
    setDecisionMode(null)
    setDecisionTarget(null)
    setRecoveryTarget(null)
    setReopenTarget(null)
    setRemoveRecovery(null)
    setStepError("")
  }

  /** Runs a step; the claim it answers is shown in the editor when the editor is open on it. */
  async function runStep(claimId: string, run: () => Promise<unknown>, done: string) {
    if (stepWorking) return
    setStepWorking(true)
    setStepError("")
    try {
      await run()
      toast.success(done)
      closeSteps()
      triggerRefresh()
      // A step changes the stored claim only, so an editor showing it reloads (an open claim's unsaved edits are lost).
      if (editor.open && editor.id === claimId) editor.openEdit(claimId)
    } catch (caught) {
      setStepError(reportError(caught, "Unable to complete this step right now."))
    } finally {
      setStepWorking(false)
    }
  }

  function confirmDecision() {
    if (!decisionMode || !decisionTarget) return
    const problems = decisionErrors(decisionMode, decisionTarget, decisionValues)
    if (problems.length) {
      setStepError(problems.join(" "))
      return
    }
    const body = decisionBody(decisionMode, decisionValues)
    const { id, claimNo } = decisionTarget
    if (decisionMode === "agree") void runStep(id, () => agreeClaim(ctx, id, body), `Claim ${claimNo} agreed.`)
    else if (decisionMode === "reject") void runStep(id, () => rejectClaim(ctx, id, body), `Claim ${claimNo} rejected.`)
    else void runStep(id, () => setClaimCompanyShare(ctx, id, body), `Company share of ${claimNo} saved.`)
  }

  function confirmRecovery() {
    if (!recoveryTarget) return
    const problems = recoveryErrors(recoveryTarget, recoveryValues)
    if (problems.length) {
      setStepError(problems.join(" "))
      return
    }
    const body = recoveryBody(recoveryValues)
    const { claimId, recovery } = recoveryTarget
    void runStep(
      claimId,
      () => (recovery ? updateClaimRecovery(ctx, claimId, recovery.id, body) : addClaimRecovery(ctx, claimId, body)),
      recovery ? "Recovery updated." : "Recovery recorded.",
    )
  }

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: ClaimRecord, action: ClaimRowAction) => {
      if (action === "open") openEdit(record.id)
      else if (action === "agree" || action === "reject" || action === "companyShare") openDecision(action, record)
      else if (action === "recovery") openRecovery(record, null)
      else if (action === "reopen") openReopen(record)
      else setTarget(record)
    },
    [openDecision, openEdit, openRecovery, openReopen, setTarget],
  )

  const info = editor.info
  const editorClaim: ClaimSnapshot | null =
    editor.mode !== "create" && editor.id && info
      ? {
          id: editor.id,
          claimNo: info.claimNo,
          claimDate: editor.values.claimDate,
          currencyCode: info.currencyCode,
          claimedAmount: info.claimedAmount,
          agreedAmount: info.agreedAmount,
          companyShareAmount: info.companyShareAmount,
          recoveredAmount: info.recoveredAmount,
          supplierId: info.supplierId,
          supplierName: info.supplierName,
          decidedDate: info.decidedDate,
          status: info.status,
          settledAmount: info.settledAmount,
          recoveryBalanceAmount: info.recoveryBalanceAmount,
        }
      : null
  const steps = claimSteps(editorClaim, access ?? NO_ACCESS)
  const readOnly = editor.mode !== "create" && !steps.edit
  const editorActions: ClaimActions =
    editorClaim && !editor.loading
      ? {
          onAgree: steps.agree ? () => openDecision("agree", editorClaim) : undefined,
          onReject: steps.reject ? () => openDecision("reject", editorClaim) : undefined,
          onCompanyShare: steps.companyShare ? () => openDecision("companyShare", editorClaim) : undefined,
          onReopen: steps.reopen ? () => openReopen(editorClaim) : undefined,
          onDelete: steps.delete
            ? () => removal.setTarget(list.records.find((record) => record.id === editorClaim.id) ?? (editorClaim as ClaimRecord))
            : undefined,
          onAddRecovery: steps.recovery ? () => openRecovery(editorClaim, null) : undefined,
          onEditRecovery: steps.companyShare ? (recovery) => openRecovery(editorClaim, recovery) : undefined,
          onDeleteRecovery: steps.companyShare ? (recovery) => setRemoveRecovery({ claim: editorClaim, recovery }) : undefined,
        }
      : {}

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Commercial payments"
      title="Claims"
      description="বায়ারের দাবি, চার্জব্যাক ও ডিসকাউন্ট (Quality, দেরিতে বা কম শিপমেন্ট, Air freight …): Open দাবি বায়ারের সাথে মীমাংসা হলে Agree, না হলে Reject। মীমাংসিত পরিমাণ বায়ার Buyer Receipt-এর deduction দিয়ে কাটে, আর কোম্পানির অংশ (Company Share) তার কাছ থেকে আদায় (Recovery) হিসেবে লেখা হয়।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${list.total}`, variant: "secondary" },
              { label: `Deleted ${deleted.total}` },
              ...(removal.recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={!problem && access?.canCreate ? editor.openCreate : undefined}
      createLabel="New claim"
    />
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className={PAGE_CLASS}>
          {starting ? (
            <PaymentPageSkeleton />
          ) : problem ? (
            <>
              {header}
              <LcEmptyState title={problem.title} description={problem.description} actionLabel={problem.actionLabel} onAction={triggerRefresh} />
            </>
          ) : (
            <>
              {header}

              {removal.recentlyDeleted && access?.canDelete ? (
                <RecentlyDeletedBanner
                  title="Recently deleted claim"
                  label={claimLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveClaimsSection
                data={list.records}
                meta={list.meta}
                loading={loading}
                page={list.page}
                limit={list.limit}
                filters={list.filters}
                loaders={loaders}
                access={access ?? NO_ACCESS}
                onFilterChange={list.setFilters}
                onPageChange={list.setPage}
                onLimitChange={list.setLimit}
                onAction={handleRowAction}
              />

              <PaymentDeletedSection
                title="Deleted Claims"
                noun="claim"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <ClaimFilters
                    idPrefix="filterDeletedClaim-"
                    filters={deleted.filters}
                    loaders={loaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Claim No"
                identity={(record) => ({
                  title: record.claimNo ?? "",
                  subtitle: [claimTypeLabel(record.claimType), record.buyerName].filter(Boolean).join(" · "),
                })}
                dateHeader="Claim Date"
                date={(record) => formatDay(record.claimDate)}
                amountHeader="Claimed"
                amount={(record) => moneyIn(record.currencyCode, record.claimedAmount)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <ClaimFormDialog
        open={editor.open}
        mode={editor.mode}
        onAddNew={access?.canCreate ? editor.openCreate : undefined}
        onEdit={editor.startEdit}
        readOnly={readOnly}
        loading={editor.loading}
        submitting={editor.submitting}
        values={editor.values}
        info={info}
        errors={editor.errors}
        lookups={lookups}
        actions={editorActions}
        configurationCtx={page.selectedOrganizationId && !readOnly ? ctx : undefined}
        onValuesChange={editor.setValues}
        onUploadFile={uploadClaimFile}
        onDownloadFile={(file) => void downloadClaimFile(file)}
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <ClaimDecisionDialog
        mode={decisionMode}
        target={decisionTarget}
        values={decisionValues}
        working={stepWorking}
        error={stepError}
        supplierLoader={loaders.supplier}
        onValuesChange={setDecisionValues}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={confirmDecision}
      />

      <ClaimRecoveryDialog
        target={recoveryTarget}
        values={recoveryValues}
        working={stepWorking}
        error={stepError}
        onValuesChange={setRecoveryValues}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={confirmRecovery}
      />

      <AppConfirmDialog
        open={Boolean(reopenTarget)}
        title={`Reopen ${reopenTarget?.claimNo ?? "the claim"}`}
        description={[
          "দাবিটি আবার Open হবে: মীমাংসা বা বাতিলের তথ্য (Agreed পরিমাণ, Company Share, নোট) মুছে যাবে, তথ্য বদলানো যাবে। কোনো Buyer Receipt এটি কেটে থাকলে বা কোম্পানি থেকে আদায় হয়ে থাকলে Reopen করা যাবে না।",
          stepError ? `(${stepError})` : "",
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel="Reopen"
        working={stepWorking}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={() => reopenTarget && void runStep(reopenTarget.id, () => reopenClaim(ctx, reopenTarget.id), `Claim ${reopenTarget.claimNo ?? ""} is open again.`)}
      />

      <AppConfirmDialog
        open={Boolean(removeRecovery)}
        title="Take the recovery back"
        description={[
          removeRecovery
            ? `${formatDay(removeRecovery.recovery.recoveryDate)}-এর ${moneyIn(removeRecovery.claim.currencyCode, removeRecovery.recovery.amount)} আদায়টি মুছে যাবে, আর কোম্পানির কাছে বাকি তত বাড়বে।`
            : "",
          stepError ? `(${stepError})` : "",
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel="Take back"
        destructive
        working={stepWorking}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={() =>
          removeRecovery &&
          void runStep(removeRecovery.claim.id, () => deleteClaimRecovery(ctx, removeRecovery.claim.id, removeRecovery.recovery.id), "Recovery taken back.")
        }
      />

      <PaymentDeleteDialogs
        noun="claim"
        deleteLabel={removal.target ? claimLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? claimLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে এর বায়ার, মুদ্রা, ইনভয়েস, শিপমেন্ট, ইন্সপেকশন ও কোম্পানি এখনো আছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}

