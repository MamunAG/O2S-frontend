"use client"

import { useCallback, useMemo, useState } from "react"
import { Ban } from "lucide-react"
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
  cancelCompanyQuotation,
  createCompanyQuotation,
  deleteCompanyQuotation,
  downloadAttachment,
  fetchCompanyQuotation,
  fetchCompanyQuotations,
  fetchQuotationOrderQuantity,
  fetchVendorSummary,
  loadBuyerOptions,
  loadCurrencyCodeOptions,
  loadQuotationJobOptions,
  loadStyleOptions,
  loadSupplierOptions,
  permanentlyDeleteCompanyQuotation,
  reopenCompanyQuotation,
  restoreCompanyQuotation,
  saveBlob,
  selectCompanyOffer,
  updateCompanyQuotation,
  uploadFile,
} from "./company-quotation.api"
import {
  buildCompanyQuotationPayload,
  dayOf,
  EMPTY_FILTERS,
  emptyFormValues,
  formatDay,
  formatQty,
  formErrors,
  known,
  offerLabel,
  quotationLabel,
  recordToFormInfo,
  recordToFormValues,
  type AttachedFile,
  type CompanyQuotationFilterValues,
  type CompanyQuotationFormInfo,
  type CompanyQuotationFormValues,
  type CompanyQuotationRecord,
} from "./company-quotation.types"
import { ActiveCompanyQuotationsSection, quotationSteps, type CompanyQuotationRowAction } from "./component/active-company-quotations-section"
import { CompanyQuotationFilters, type CompanyQuotationFilterLoaders } from "./component/company-quotation-filters"
import { CompanyQuotationFormDialog, type CompanyQuotationActions, type CompanyQuotationLookups } from "./component/company-quotation-form-dialog"
import {
  emptySelectValues,
  CompanyQuotationSelectDialog,
  selectErrors,
  type SelectTarget,
  type SelectValues,
} from "./component/company-quotation-select-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

/** Company Quotations' page (Order Placement links its quotation picker to it). */
export const COMPANY_QUOTATIONS_ROUTE = "/merchandising/production/sourcing/company-quotations"

const CONFIG: PaymentDocumentConfig<CompanyQuotationRecord, CompanyQuotationFilterValues, CompanyQuotationFormValues, CompanyQuotationFormInfo> = {
  menuName: "Company Quotation",
  noun: "company quotation",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchCompanyQuotations,
  fetchOne: fetchCompanyQuotation,
  create: createCompanyQuotation,
  update: updateCompanyQuotation,
  remove: deleteCompanyQuotation,
  restore: restoreCompanyQuotation,
  removePermanently: permanentlyDeleteCompanyQuotation,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildCompanyQuotationPayload,
  numberOf: (record) => record.quotationNo ?? "",
}

/** What the step dialogs need of a quotation: a list row or the editor's stored copy. */
type QuotationSnapshot = SelectTarget & Pick<CompanyQuotationRecord, "status" | "offerCount" | "orderPlacementCount">

function snapshotOf(record: CompanyQuotationRecord): QuotationSnapshot {
  return {
    id: record.id,
    quotationNo: record.quotationNo ?? "",
    requestDate: dayOf(record.requestDate),
    status: record.status,
    offerCount: record.offerCount,
    orderPlacementCount: record.orderPlacementCount,
    offers: (record.offers ?? [])
      .filter((offer) => (offer.fobPrice ?? 0) > 0 || (offer.cmPerDzn ?? 0) > 0)
      .map((offer) => ({ id: offer.id, label: offerLabel(offer), disabled: offer.vendorApprovalStatus === "SUSPENDED" })),
  }
}

function cancelSpec(quotation: QuotationSnapshot): NegotiationStepSpec {
  return {
    title: `Cancel ${quotation.quotationNo || "the quotation"}`,
    description: "স্টাইলটির জন্য আর কোম্পানি খোঁজা হবে না (বায়ার অর্ডার দেয়নি, বা ভুল করে তৈরি): কোটেশনটি Cancelled হবে। কারণ লিখুন; দরকার হলে পরে Reopen করা যাবে।",
    button: "Cancel quotation",
    icon: <Ban className="size-4 sm:size-3.5" />,
    destructive: true,
    dateLabel: "Cancelled On",
    dateMin: quotation.requestDate,
    noteLabel: "Reason",
    noteRequired: true,
  }
}

export function CompanyQuotationWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, reportError, triggerRefresh } = page

  const [selectTarget, setSelectTarget] = useState<QuotationSnapshot | null>(null)
  const [selectValues, setSelectValues] = useState<SelectValues>(() => emptySelectValues())
  const [cancelTarget, setCancelTarget] = useState<QuotationSnapshot | null>(null)
  const [cancelValues, setCancelValues] = useState<NegotiationStepValues>(() => emptyStepValues())
  const [reopenTarget, setReopenTarget] = useState<QuotationSnapshot | null>(null)
  const [stepWorking, setStepWorking] = useState(false)
  const [stepError, setStepError] = useState("")

  const loaders = useMemo<CompanyQuotationFilterLoaders>(
    () => ({
      buyer: (params) => loadBuyerOptions(ctx, params),
      style: (params) => loadStyleOptions(ctx, params),
      supplier: (params) => loadSupplierOptions(ctx, params),
    }),
    [ctx],
  )

  const lookups = useMemo<CompanyQuotationLookups>(
    () => ({
      buyer: (params) => loadBuyerOptions(ctx, params),
      currency: (params) => loadCurrencyCodeOptions(ctx, params),
      supplier: (params) => loadSupplierOptions(ctx, params),
      style: (params, buyerId) => loadStyleOptions(ctx, params, buyerId),
      job: (params, buyerId, styleId) => loadQuotationJobOptions(ctx, params, buyerId, styleId),
      orderQuantity: (jobId, styleId) => fetchQuotationOrderQuantity(ctx, jobId, styleId),
      vendorSummary: (supplierId) => fetchVendorSummary(ctx, supplierId),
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

  const openSelect = useCallback((quotation: QuotationSnapshot, offerId?: string) => {
    const usable = quotation.offers.filter((offer) => !offer.disabled)
    setSelectTarget(quotation)
    setSelectValues(emptySelectValues(offerId ?? (usable.length === 1 ? usable[0].id : "")))
    setStepError("")
  }, [])

  const openCancel = useCallback((quotation: QuotationSnapshot) => {
    setCancelTarget(quotation)
    setCancelValues(emptyStepValues())
    setStepError("")
  }, [])

  const openReopen = useCallback((quotation: QuotationSnapshot) => {
    setReopenTarget(quotation)
    setStepError("")
  }, [])

  function closeSteps() {
    setSelectTarget(null)
    setCancelTarget(null)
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
      // A step changes the stored quotation only, so an editor showing it reloads (its unsaved edits are lost).
      if (editor.open && editor.id === id) editor.openEdit(id)
    } catch (caught) {
      setStepError(reportError(caught, "Unable to complete this step right now."))
    } finally {
      setStepWorking(false)
    }
  }

  function confirmSelect() {
    if (!selectTarget) return
    const problems = selectErrors(selectTarget, selectValues)
    if (problems.length) {
      setStepError(problems.join(" "))
      return
    }
    const target = selectTarget
    const body = { offerId: selectValues.offerId, date: selectValues.date || null, note: selectValues.note.trim() || null }
    void runStep(target.id, () => selectCompanyOffer(ctx, target.id, body), `Offer selected on ${target.quotationNo}.`)
  }

  const activeCancelSpec = cancelTarget ? cancelSpec(cancelTarget) : null

  function confirmCancel() {
    if (!cancelTarget || !activeCancelSpec) return
    const problems = negotiationStepErrors(activeCancelSpec, cancelValues)
    if (problems.length) {
      setStepError(problems.join(" "))
      return
    }
    const target = cancelTarget
    const body = { reason: cancelValues.note.trim(), date: cancelValues.date || null }
    void runStep(target.id, () => cancelCompanyQuotation(ctx, target.id, body), `Quotation ${target.quotationNo} cancelled.`)
  }

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: CompanyQuotationRecord, action: CompanyQuotationRowAction) => {
      if (action === "open") openEdit(record.id)
      else if (action === "select") openSelect(snapshotOf(record))
      else if (action === "cancel") openCancel(snapshotOf(record))
      else if (action === "reopen") openReopen(snapshotOf(record))
      else setTarget(record)
    },
    [openCancel, openEdit, openReopen, openSelect, setTarget],
  )

  const info = editor.info
  const editorQuotation: QuotationSnapshot | null =
    editor.mode !== "create" && editor.id && info
      ? {
          id: editor.id,
          quotationNo: info.quotationNo,
          requestDate: editor.values.requestDate,
          status: info.status,
          orderPlacementCount: info.orderPlacementCount,
          offerCount: editor.values.offers.filter((offer) => offer.id).length,
          offers: editor.values.offers
            .filter((offer) => offer.id && ((known(offer.fobPrice) ?? 0) > 0 || (known(offer.cmPerDzn) ?? 0) > 0))
            .map((offer) => ({
              id: offer.id,
              label: offerLabel({ supplierName: offer.supplier?.label, fobPrice: known(offer.fobPrice), cmPerDzn: known(offer.cmPerDzn) }),
              disabled: offer.vendor?.approvalStatus === "SUSPENDED",
            })),
        }
      : null
  const steps = quotationSteps(editorQuotation, access ?? NO_ACCESS)
  const readOnly = editor.mode !== "create" && !steps.edit
  const editorActions: CompanyQuotationActions =
    editorQuotation && !editor.loading
      ? {
          onSelect: steps.select ? (offerId?: string) => openSelect(editorQuotation, offerId) : undefined,
          onCancel: steps.cancel ? () => openCancel(editorQuotation) : undefined,
          onReopen: steps.reopen ? () => openReopen(editorQuotation) : undefined,
          onDelete: steps.delete
            ? () => removal.setTarget(list.records.find((record) => record.id === editorQuotation.id) ?? ({ id: editorQuotation.id, quotationNo: editorQuotation.quotationNo } as CompanyQuotationRecord))
            : undefined,
        }
      : {}

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising sourcing"
      title="Company Quotations"
      description="একটি স্টাইলের দাম কয়েকটি কোম্পানির কাছে চেয়ে অফারগুলো পাশাপাশি তুলনা (FOB, CM, লিড টাইম, ভেন্ডরের রেটিং ও কমপ্লায়েন্স) করে একটি বাছাই করা; বাছাই করা কোটেশন Order Placement-এ কোম্পানি ও দাম দেয়।"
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
      createLabel="New quotation"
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
                  title="Recently deleted company quotation"
                  label={quotationLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveCompanyQuotationsSection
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
                title="Deleted Company Quotations"
                noun="company quotation"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <CompanyQuotationFilters
                    idPrefix="filterDeletedCompanyQuotation-"
                    filters={deleted.filters}
                    loaders={loaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Quotation No"
                identity={(record) => ({ title: record.quotationNo ?? "", subtitle: [record.styleNo, record.buyerName].filter(Boolean).join(" · ") })}
                dateHeader="Request Date"
                date={(record) => formatDay(record.requestDate)}
                amountHeader="Qty"
                amount={(record) => formatQty(record.quantity)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <CompanyQuotationFormDialog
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
        onError={reportError}
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <CompanyQuotationSelectDialog
        target={selectTarget}
        values={selectValues}
        working={stepWorking}
        error={stepError}
        onValuesChange={setSelectValues}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={confirmSelect}
      />

      <NegotiationStepDialog
        spec={activeCancelSpec}
        values={cancelValues}
        working={stepWorking}
        error={stepError}
        onValuesChange={setCancelValues}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={confirmCancel}
      />

      <AppConfirmDialog
        open={Boolean(reopenTarget)}
        title={`Reopen ${reopenTarget?.quotationNo || "the quotation"}`}
        description={[
          "কোটেশনটি আবার Open হবে: বাছাই করা অফার বা বাতিলের কারণ মুছে যাবে, আর অফার যোগ / বদল করে আবার বাছাই করা যাবে।",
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
          reopenTarget && void runStep(reopenTarget.id, () => reopenCompanyQuotation(ctx, reopenTarget.id), `Quotation ${reopenTarget.quotationNo} reopened.`)
        }
      />

      <PaymentDeleteDialogs
        noun="company quotation"
        deleteLabel={removal.target ? quotationLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? quotationLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে এর বায়ার, স্টাইল, জব, মুদ্রা ও অফারের কোম্পানিগুলো এখনো আছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
