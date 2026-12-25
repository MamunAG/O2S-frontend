"use client"

import { useCallback, useMemo, useState } from "react"
import { useRouter } from "@/lib/navigation"
import { Ban, ThumbsDown } from "lucide-react"
import { toast } from "sonner"

import { AppConfirmDialog } from "@/components/app-confirm-dialog"
import { ModulePageHeader } from "@/components/module-page-header"
import { ScrollArea } from "@/components/ui/scroll-area"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import {
  PaymentDeletedSection,
  PaymentDeleteDialogs,
  PaymentPageSkeleton,
  RecentlyDeletedBanner,
} from "@/features/merchandising/payments/component/payment-common"
import { NO_ACCESS, usePaymentDocuments, type PaymentDocumentConfig } from "@/features/merchandising/payments/use-payment-documents"
import {
  emptyStepValues,
  NegotiationStepDialog,
  negotiationStepErrors,
  type NegotiationStepSpec,
  type NegotiationStepValues,
} from "@/features/merchandising/price-quotations/component/negotiation-step-dialog"

import {
  cancelBuyerEnquiry,
  createBuyerEnquiry,
  deleteBuyerEnquiry,
  downloadAttachment,
  fetchBuyerEnquiries,
  fetchBuyerEnquiry,
  loadBuyerOptions,
  loadCurrencyCodeOptions,
  loadSeasonOptions,
  loadStyleOptions,
  loseBuyerEnquiry,
  permanentlyDeleteBuyerEnquiry,
  reopenBuyerEnquiry,
  restoreBuyerEnquiry,
  saveBlob,
  updateBuyerEnquiry,
  uploadFile,
} from "./buyer-enquiry.api"
import {
  buildBuyerEnquiryPayload,
  dayOf,
  EMPTY_FILTERS,
  emptyFormValues,
  enquiryLabel,
  formatDay,
  formatQty,
  formErrors,
  recordToFormInfo,
  recordToFormValues,
  type AttachedFile,
  type BuyerEnquiryFilterValues,
  type BuyerEnquiryFormInfo,
  type BuyerEnquiryFormValues,
  type BuyerEnquiryRecord,
} from "./buyer-enquiry.types"
import { ActiveBuyerEnquiriesSection, enquirySteps, type BuyerEnquiryRowAction } from "./component/active-buyer-enquiries-section"
import { BuyerEnquiryFilters, type BuyerEnquiryFilterLoaders } from "./component/buyer-enquiry-filters"
import { BuyerEnquiryFormDialog, type BuyerEnquiryActions, type BuyerEnquiryLookups } from "./component/buyer-enquiry-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

/** Price Quotations' page: "Make quotation" opens it on a new quotation made from the enquiry. */
export const PRICE_QUOTATIONS_ROUTE = "/merchandising/production/orders/quotations"

const CONFIG: PaymentDocumentConfig<BuyerEnquiryRecord, BuyerEnquiryFilterValues, BuyerEnquiryFormValues, BuyerEnquiryFormInfo> = {
  menuName: "Buyer Enquiry",
  noun: "buyer enquiry",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchBuyerEnquiries,
  fetchOne: fetchBuyerEnquiry,
  create: createBuyerEnquiry,
  update: updateBuyerEnquiry,
  remove: deleteBuyerEnquiry,
  restore: restoreBuyerEnquiry,
  removePermanently: permanentlyDeleteBuyerEnquiry,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildBuyerEnquiryPayload,
  numberOf: (record) => record.enquiryNo ?? "",
}

type CloseStep = "lost" | "cancel"

/** What the step dialogs need of an enquiry: a list row or the editor's stored copy. */
type EnquirySnapshot = Pick<BuyerEnquiryRecord, "id" | "enquiryNo" | "enquiryDate" | "status" | "quotationCount">

function closeSpec(step: CloseStep, enquiry: EnquirySnapshot): NegotiationStepSpec {
  return step === "lost"
    ? {
        title: `Mark ${enquiry.enquiryNo ?? "the enquiry"} lost`,
        description: "বায়ার অর্ডার অন্য কোথাও দিয়েছে বা দাম নেয়নি: এনকোয়ারিটি Lost হবে, আর এর কোটেশন আর পাঠানো বা গ্রহণ করা যাবে না। কেন হারালেন লিখুন (দাম বেশি, সময় কম …)।",
        button: "Mark lost",
        icon: <ThumbsDown className="size-4 sm:size-3.5" />,
        dateLabel: "Lost On",
        dateMin: dayOf(enquiry.enquiryDate),
        noteLabel: "Reason",
        noteRequired: true,
      }
    : {
        title: `Cancel ${enquiry.enquiryNo ?? "the enquiry"}`,
        description: "বায়ার এনকোয়ারিটি তুলে নিয়েছে বা ভুল করে লেখা হয়েছে: এনকোয়ারিটি Cancelled হবে। কারণ লিখুন; দরকার হলে পরে Reopen করা যাবে।",
        button: "Cancel enquiry",
        icon: <Ban className="size-4 sm:size-3.5" />,
        destructive: true,
        dateLabel: "Cancelled On",
        dateMin: dayOf(enquiry.enquiryDate),
        noteLabel: "Reason",
        noteRequired: true,
      }
}

export function BuyerEnquiryWorkspace({ apiUrl }: { apiUrl: string }) {
  const router = useRouter()
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, reportError, triggerRefresh } = page

  const [closeTarget, setCloseTarget] = useState<{ step: CloseStep; enquiry: EnquirySnapshot } | null>(null)
  const [closeValues, setCloseValues] = useState<NegotiationStepValues>(() => emptyStepValues())
  const [reopenTarget, setReopenTarget] = useState<EnquirySnapshot | null>(null)
  const [stepWorking, setStepWorking] = useState(false)
  const [stepError, setStepError] = useState("")

  const loaders = useMemo<BuyerEnquiryFilterLoaders>(
    () => ({ buyer: (params) => loadBuyerOptions(ctx, params), season: (params) => loadSeasonOptions(ctx, params) }),
    [ctx],
  )

  const lookups = useMemo<BuyerEnquiryLookups>(
    () => ({
      buyer: (params) => loadBuyerOptions(ctx, params),
      currency: (params) => loadCurrencyCodeOptions(ctx, params),
      season: (params) => loadSeasonOptions(ctx, params),
      style: (params, buyerId) => loadStyleOptions(ctx, params, buyerId),
    }),
    [ctx],
  )

  const files = useMemo(
    () => ({
      onUploadFile: async (file: File): Promise<AttachedFile> => {
        const uploaded = await uploadFile(ctx, file)
        if (!uploaded?.id) throw new Error("The file was uploaded, but the API did not return it.")
        return { id: String(uploaded.id), name: uploaded.fileName || file.name }
      },
      onDownloadFile: (file: AttachedFile) => {
        downloadAttachment(ctx, file.id)
          .then((blob) => saveBlob(blob, file.name))
          .catch((caught: unknown) => reportError(caught, "The file could not be downloaded."))
      },
    }),
    [ctx, reportError],
  )

  // ---------- steps ----------

  const openClose = useCallback((step: CloseStep, enquiry: EnquirySnapshot) => {
    setCloseTarget({ step, enquiry })
    setCloseValues(emptyStepValues())
    setStepError("")
  }, [])

  const openReopen = useCallback((enquiry: EnquirySnapshot) => {
    setReopenTarget(enquiry)
    setStepError("")
  }, [])

  const makeQuotation = useCallback((id: string) => router.push(`${PRICE_QUOTATIONS_ROUTE}?fromEnquiry=${encodeURIComponent(id)}`), [router])

  function closeSteps() {
    setCloseTarget(null)
    setReopenTarget(null)
    setStepError("")
  }

  async function runStep(id: string, run: () => Promise<unknown>, done: string) {
    if (stepWorking) return
    setStepWorking(true)
    setStepError("")
    try {
      await run()
      toast.success(done)
      closeSteps()
      triggerRefresh()
      // A step changes the stored enquiry only, so an editor showing it reloads (its unsaved edits are lost).
      if (editor.open && editor.id === id) editor.openEdit(id)
    } catch (caught) {
      setStepError(reportError(caught, "Unable to complete this step right now."))
    } finally {
      setStepWorking(false)
    }
  }

  const activeCloseSpec = closeTarget ? closeSpec(closeTarget.step, closeTarget.enquiry) : null

  function confirmClose() {
    if (!closeTarget || !activeCloseSpec) return
    const problems = negotiationStepErrors(activeCloseSpec, closeValues)
    if (problems.length) {
      setStepError(problems.join(" "))
      return
    }
    const { step, enquiry } = closeTarget
    const body = { reason: closeValues.note.trim(), date: closeValues.date || null }
    if (step === "lost") void runStep(enquiry.id, () => loseBuyerEnquiry(ctx, enquiry.id, body), `Enquiry ${enquiry.enquiryNo ?? ""} marked lost.`)
    else void runStep(enquiry.id, () => cancelBuyerEnquiry(ctx, enquiry.id, body), `Enquiry ${enquiry.enquiryNo ?? ""} cancelled.`)
  }

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: BuyerEnquiryRecord, action: BuyerEnquiryRowAction) => {
      if (action === "open") openEdit(record.id)
      else if (action === "quote") makeQuotation(record.id)
      else if (action === "lost" || action === "cancel") openClose(action, record)
      else if (action === "reopen") openReopen(record)
      else setTarget(record)
    },
    [makeQuotation, openClose, openEdit, openReopen, setTarget],
  )

  const info = editor.info
  const editorEnquiry: EnquirySnapshot | null =
    editor.mode !== "create" && editor.id && info
      ? { id: editor.id, enquiryNo: info.enquiryNo, enquiryDate: editor.values.enquiryDate, status: info.status, quotationCount: info.quotationCount }
      : null
  const steps = enquirySteps(editorEnquiry, access ?? NO_ACCESS)
  const readOnly = editor.mode !== "create" && !steps.edit
  const editorActions: BuyerEnquiryActions =
    editorEnquiry && !editor.loading
      ? {
          onQuote: steps.quote ? () => makeQuotation(editorEnquiry.id) : undefined,
          onLost: steps.lost ? () => openClose("lost", editorEnquiry) : undefined,
          onCancel: steps.cancel ? () => openClose("cancel", editorEnquiry) : undefined,
          onReopen: steps.reopen ? () => openReopen(editorEnquiry) : undefined,
          onDelete: steps.delete
            ? () => removal.setTarget(list.records.find((record) => record.id === editorEnquiry.id) ?? (editorEnquiry as BuyerEnquiryRecord))
            : undefined,
        }
      : {}

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising sales"
      title="Buyer Enquiries"
      description="বায়ারের দামের অনুরোধ: কোন স্টাইল, কত পিস, Target Price ও কবের মধ্যে দাম দিতে হবে। এখান থেকে Price Quotation তৈরি হয়; কোটেশন পাঠালে এনকোয়ারি Quoted, বায়ার গ্রহণ করলে Won হয়।"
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
      createLabel="New enquiry"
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
                  title="Recently deleted buyer enquiry"
                  label={enquiryLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveBuyerEnquiriesSection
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
                title="Deleted Buyer Enquiries"
                noun="buyer enquiry"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <BuyerEnquiryFilters
                    idPrefix="filterDeletedEnquiry-"
                    filters={deleted.filters}
                    loaders={loaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Enquiry No"
                identity={(record) => ({ title: record.enquiryNo ?? "", subtitle: [record.buyerName, record.styleNos].filter(Boolean).join(" · ") })}
                dateHeader="Enquiry Date"
                date={(record) => formatDay(record.enquiryDate)}
                amountHeader="Qty"
                amount={(record) => formatQty(record.totalQuantity)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <BuyerEnquiryFormDialog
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
        files={files}
        configurationCtx={page.selectedOrganizationId && !readOnly ? ctx : undefined}
        onValuesChange={editor.setValues}
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <NegotiationStepDialog
        spec={activeCloseSpec}
        values={closeValues}
        working={stepWorking}
        error={stepError}
        onValuesChange={setCloseValues}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={confirmClose}
      />

      <AppConfirmDialog
        open={Boolean(reopenTarget)}
        title={`Reopen ${reopenTarget?.enquiryNo ?? "the enquiry"}`}
        description={[
          "এনকোয়ারিটি আবার চালু হবে: স্ট্যাটাস হবে এর কোটেশন অনুযায়ী (Open, Quoted বা Won), আর Lost / Cancel-এর কারণ মুছে যাবে।",
          stepError ? `(${stepError})` : "",
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel="Reopen"
        working={stepWorking}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={() =>
          reopenTarget && void runStep(reopenTarget.id, () => reopenBuyerEnquiry(ctx, reopenTarget.id), `Enquiry ${reopenTarget.enquiryNo ?? ""} reopened.`)
        }
      />

      <PaymentDeleteDialogs
        noun="buyer enquiry"
        deleteLabel={removal.target ? enquiryLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? enquiryLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে এর বায়ার, মুদ্রা, সিজন ও স্টাইল এখনো আছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
