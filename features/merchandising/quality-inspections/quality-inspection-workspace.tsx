"use client"

import { useCallback, useMemo, useState } from "react"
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
  completeQualityInspection,
  createQualityInspection,
  deleteQualityInspection,
  downloadAttachment,
  downloadQualityInspectionPdf,
  fetchDefectOptions,
  fetchOrderQuantity,
  fetchQualityInspection,
  fetchQualityInspections,
  fileSafe,
  loadBuyerOptions,
  loadColorOptions,
  loadJobOptions,
  loadJobPoOptions,
  loadShipmentOptions,
  loadStyleOptions,
  permanentlyDeleteQualityInspection,
  reopenQualityInspection,
  restoreQualityInspection,
  saveBlob,
  updateQualityInspection,
  uploadFile,
} from "./quality-inspection.api"
import {
  buildQualityInspectionPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formatDay,
  formErrors,
  inspectionLabel,
  inspectionTypeLabel,
  recordToFormInfo,
  recordToFormValues,
  type AttachedFile,
  type QualityInspectionFilterValues,
  type QualityInspectionFormInfo,
  type QualityInspectionFormValues,
  type QualityInspectionRecord,
} from "./quality-inspection.types"
import {
  ActiveQualityInspectionsSection,
  foundText,
  inspectionSteps,
  type QualityInspectionRowAction,
} from "./component/active-quality-inspections-section"
import { QualityInspectionCompleteDialog, type CompleteChoice, type CompleteTarget } from "./component/quality-inspection-complete-dialog"
import { QualityInspectionFilters, type QualityInspectionFilterLoaders } from "./component/quality-inspection-filters"
import { QualityInspectionFormDialog, type QualityInspectionActions, type QualityInspectionLookups } from "./component/quality-inspection-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const CONFIG: PaymentDocumentConfig<QualityInspectionRecord, QualityInspectionFilterValues, QualityInspectionFormValues, QualityInspectionFormInfo> = {
  menuName: "Quality Inspection",
  noun: "quality inspection",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchQualityInspections,
  fetchOne: fetchQualityInspection,
  create: createQualityInspection,
  update: updateQualityInspection,
  remove: deleteQualityInspection,
  restore: restoreQualityInspection,
  removePermanently: permanentlyDeleteQualityInspection,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildQualityInspectionPayload,
  numberOf: (record) => record.inspectionNo ?? "",
}

type StepTarget = CompleteTarget & { status?: string | null }

export function QualityInspectionWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, reportError, triggerRefresh } = page

  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [completeTarget, setCompleteTarget] = useState<StepTarget | null>(null)
  const [completeChoice, setCompleteChoice] = useState<CompleteChoice>("")
  const [reopenTarget, setReopenTarget] = useState<StepTarget | null>(null)
  const [stepWorking, setStepWorking] = useState(false)
  const [stepError, setStepError] = useState("")

  const loaders = useMemo<QualityInspectionFilterLoaders>(
    () => ({ buyer: (params) => loadBuyerOptions(ctx, params), style: (params) => loadStyleOptions(ctx, params) }),
    [ctx],
  )

  const lookups = useMemo<QualityInspectionLookups>(
    () => ({
      buyer: (params) => loadBuyerOptions(ctx, params),
      style: (params, buyerId) => loadStyleOptions(ctx, params, buyerId),
      job: (params, buyerId, styleId) => loadJobOptions(ctx, params, buyerId, styleId),
      po: (params, jobId, styleId) => loadJobPoOptions(ctx, params, jobId, styleId),
      color: (params, query) => loadColorOptions(ctx, params, query),
      shipment: (params, query) => loadShipmentOptions(ctx, params, query),
      defectNames: () => fetchDefectOptions(ctx, ""),
      orderQuantity: (query) => fetchOrderQuantity(ctx, query),
    }),
    [ctx],
  )

  const downloadPdf = useCallback(
    async (record: Pick<QualityInspectionRecord, "id" | "inspectionNo">) => {
      setDownloadingId(record.id)
      try {
        const blob = await downloadQualityInspectionPdf(ctx, record.id)
        saveBlob(blob, `quality-inspection-${fileSafe(record.inspectionNo)}.pdf`)
        toast.success("Inspection report downloaded.")
      } catch (caught) {
        reportError(caught, "The inspection report could not be downloaded.")
      } finally {
        setDownloadingId(null)
      }
    },
    [ctx, reportError],
  )

  async function uploadReportFile(file: File): Promise<AttachedFile> {
    const uploaded = await uploadFile(ctx, file)
    if (!uploaded?.id) throw new Error("The file was uploaded, but the API did not return it.")
    return { id: String(uploaded.id), name: uploaded.fileName || file.name }
  }

  async function downloadReportFile(file: AttachedFile) {
    try {
      saveBlob(await downloadAttachment(ctx, file.id), file.name)
    } catch (caught) {
      reportError(caught, "The file could not be downloaded.")
    }
  }

  // ---------- complete / reopen ----------

  const openComplete = useCallback((target: StepTarget) => {
    setCompleteTarget(target)
    setCompleteChoice("")
    setStepError("")
  }, [])

  const openReopen = useCallback((target: StepTarget) => {
    setReopenTarget(target)
    setStepError("")
  }, [])

  function closeSteps() {
    setCompleteTarget(null)
    setReopenTarget(null)
    setStepError("")
  }

  async function runStep(kind: "complete" | "reopen") {
    const target = kind === "complete" ? completeTarget : reopenTarget
    if (!target || stepWorking) return
    setStepWorking(true)
    setStepError("")
    try {
      if (kind === "complete") {
        await completeQualityInspection(ctx, target.id, completeChoice || null)
        toast.success(`Inspection ${target.inspectionNo ?? ""} completed.`)
      } else {
        await reopenQualityInspection(ctx, target.id)
        toast.success(`Inspection ${target.inspectionNo ?? ""} is a draft again.`)
      }
      closeSteps()
      triggerRefresh()
      // The step changes the stored inspection only, so an editor showing it reloads (unsaved edits there are lost).
      if (editor.open && editor.id === target.id) editor.openEdit(target.id)
    } catch (caught) {
      setStepError(reportError(caught, "Unable to complete this step right now."))
    } finally {
      setStepWorking(false)
    }
  }

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: QualityInspectionRecord, action: QualityInspectionRowAction) => {
      if (action === "open") openEdit(record.id)
      else if (action === "pdf") void downloadPdf(record)
      else if (action === "complete") openComplete(record)
      else if (action === "reopen") openReopen(record)
      else setTarget(record)
    },
    [downloadPdf, openComplete, openEdit, openReopen, setTarget],
  )

  const info = editor.info
  const steps = inspectionSteps(info?.status, access ?? NO_ACCESS)
  const readOnly = editor.mode !== "create" && (!access?.canUpdate || info?.status === "COMPLETED")
  const editorTarget: StepTarget | null =
    editor.mode !== "create" && editor.id && info
      ? {
          id: editor.id,
          inspectionNo: info.inspectionNo,
          styleNo: editor.values.style?.label,
          status: info.status,
          aqlResult: info.aqlResult,
          criticalFound: info.criticalFound,
          majorFound: info.majorFound,
          minorFound: info.minorFound,
          sampleSize: info.sampleSize,
        }
      : null
  const editorActions: QualityInspectionActions =
    editorTarget && !editor.loading
      ? {
          onComplete: steps.complete ? () => openComplete(editorTarget) : undefined,
          onReopen: steps.reopen ? () => openReopen(editorTarget) : undefined,
          onPdf: () => void downloadPdf(editorTarget),
          downloading: downloadingId === editorTarget.id,
          onDelete: steps.delete ? () => removal.setTarget(list.records.find((record) => record.id === editorTarget.id) ?? (editorTarget as QualityInspectionRecord)) : undefined,
        }
      : {}

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Quality"
      title="Quality Inspections"
      description="টপ বারে বাছা কোম্পানির পণ্যের Inline, Mid-line (DUPRO) ও Final ইন্সপেকশন: লট ও স্যাম্পল সাইজ, AQL-এর accept সংখ্যা এবং পাওয়া Critical / Major / Minor ডিফেক্ট লিখে Complete করলে ফলাফল Pass বা Fail হয়। Final ইন্সপেকশনের ফলাফল শিপমেন্টে দেখা যায়; রিপোর্ট PDF হিসেবে নামানো যায়।"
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
      createLabel="New inspection"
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
                  title="Recently deleted quality inspection"
                  label={inspectionLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveQualityInspectionsSection
                data={list.records}
                meta={list.meta}
                loading={loading}
                page={list.page}
                limit={list.limit}
                filters={list.filters}
                loaders={loaders}
                access={access ?? NO_ACCESS}
                downloadingId={downloadingId}
                onFilterChange={list.setFilters}
                onPageChange={list.setPage}
                onLimitChange={list.setLimit}
                onAction={handleRowAction}
              />

              <PaymentDeletedSection
                title="Deleted Quality Inspections"
                noun="quality inspection"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <QualityInspectionFilters
                    idPrefix="filterDeletedQualityInspection-"
                    filters={deleted.filters}
                    loaders={loaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Inspection No"
                identity={(record) => ({
                  title: record.inspectionNo ?? "",
                  subtitle: [inspectionTypeLabel(record.inspectionType), record.buyerName, record.styleNo].filter(Boolean).join(" · "),
                })}
                dateHeader="Inspection Date"
                date={(record) => formatDay(record.inspectionDate)}
                amountHeader="Defects Found"
                amount={(record) => foundText(record)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <QualityInspectionFormDialog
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
        onUploadFile={uploadReportFile}
        onDownloadFile={(file) => void downloadReportFile(file)}
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <QualityInspectionCompleteDialog
        target={completeTarget}
        choice={completeChoice}
        working={stepWorking}
        error={stepError}
        unsavedNote={
          editor.open && editor.id === completeTarget?.id
            ? "ফর্মে সেভ না করা পরিবর্তন থাকলে আগে Update করুন; Complete সেভ করা তথ্যের উপর হয়।"
            : undefined
        }
        onChoiceChange={setCompleteChoice}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={() => void runStep("complete")}
      />

      <AppConfirmDialog
        open={Boolean(reopenTarget)}
        title={`Reopen ${reopenTarget?.inspectionNo ?? "the inspection"}`}
        description={[
          "ইন্সপেকশনটি আবার Draft হবে: ফলাফল মুছে যাবে, তথ্য ও ডিফেক্ট বদলানো যাবে, পরে আবার Complete করতে হবে। Final ইন্সপেকশন হলে ততক্ষণ শিপমেন্টে এর ফলাফল গোনা হবে না।",
          stepError ? `(${stepError})` : "",
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel="Reopen"
        working={stepWorking}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={() => void runStep("reopen")}
      />

      <PaymentDeleteDialogs
        noun="quality inspection"
        deleteLabel={removal.target ? inspectionLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? inspectionLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে এর বায়ার, স্টাইল, জব ও শিপমেন্ট এখনো আছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
