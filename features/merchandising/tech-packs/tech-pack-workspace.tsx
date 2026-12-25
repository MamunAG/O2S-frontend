"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"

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
  approveTechPack,
  createTechPack,
  deleteTechPack,
  downloadAttachment,
  downloadTechPackFile,
  fetchTechPack,
  fetchTechPackPomOptions,
  fetchTechPacks,
  fetchTechPackStyleSizes,
  loadTechPackStyleOptions,
  permanentlyDeleteTechPack,
  restoreTechPack,
  saveBlob,
  updateTechPack,
  uploadFile,
} from "./tech-pack.api"
import {
  buildTechPackPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formErrors,
  recordToFormInfo,
  recordToFormValues,
  styleLabel,
  unitLabel,
  type AttachedFile,
  type TechPackFilterValues,
  type TechPackFormInfo,
  type TechPackFormValues,
  type TechPackRecord,
} from "./tech-pack.types"
import { ActiveTechPacksSection, techPackStatusText, type TechPackRowAction } from "./component/active-tech-packs-section"
import { emptyApproveValues, TechPackApproveDialog, type TechPackApproveTarget, type TechPackApproveValues } from "./component/tech-pack-approve-dialog"
import { TechPackFilters } from "./component/tech-pack-filters"
import { TechPackFormDialog, type TechPackActions, type TechPackLookups } from "./component/tech-pack-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const CONFIG: PaymentDocumentConfig<TechPackRecord, TechPackFilterValues, TechPackFormValues, TechPackFormInfo> = {
  menuName: "Tech Pack",
  noun: "tech pack",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchTechPacks,
  fetchOne: fetchTechPack,
  create: createTechPack,
  update: updateTechPack,
  remove: deleteTechPack,
  restore: restoreTechPack,
  removePermanently: permanentlyDeleteTechPack,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildTechPackPayload,
  numberOf: (record) => record.styleNo ?? "",
}

const fileSafe = (text?: string | null) => (text || "style").replace(/[^A-Za-z0-9._-]+/g, "-")

export function TechPackWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, reportError, triggerRefresh } = page

  const [downloading, setDownloading] = useState<{ id: string; kind: "pdf" | "excel" } | null>(null)
  const [approveTarget, setApproveTarget] = useState<TechPackApproveTarget | null>(null)
  const [approveValues, setApproveValues] = useState<TechPackApproveValues>(emptyApproveValues)
  const [approveWorking, setApproveWorking] = useState(false)
  const [approveError, setApproveError] = useState("")

  const lookups = useMemo<TechPackLookups>(
    () => ({
      style: (params) => loadTechPackStyleOptions(ctx, params),
      styleSizes: (styleId) => fetchTechPackStyleSizes(ctx, styleId),
      pomOptions: () => fetchTechPackPomOptions(ctx),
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

  const download = useCallback(
    async (record: Pick<TechPackRecord, "id" | "styleNo">, kind: "pdf" | "excel") => {
      setDownloading({ id: record.id, kind })
      try {
        const blob = await downloadTechPackFile(ctx, record.id, kind)
        saveBlob(blob, `tech-pack-${fileSafe(record.styleNo)}.${kind === "pdf" ? "pdf" : "xlsx"}`)
        toast.success(kind === "pdf" ? "Measurement spec PDF downloaded." : "Measurement spec workbook downloaded.")
      } catch (caught) {
        reportError(caught, "The measurement spec could not be downloaded.")
      } finally {
        setDownloading(null)
      }
    },
    [ctx, reportError],
  )

  const openApprove = useCallback((target: TechPackApproveTarget) => {
    setApproveTarget(target)
    setApproveValues(emptyApproveValues())
    setApproveError("")
  }, [])

  async function confirmApprove() {
    const target = approveTarget
    if (!target || approveWorking) return
    setApproveWorking(true)
    setApproveError("")
    try {
      await approveTechPack(ctx, target.id, {
        date: approveValues.date || null,
        buyerApprovedByName: approveValues.buyerApprovedByName.trim() || null,
        note: approveValues.note.trim() || null,
      })
      toast.success(`Tech pack ${target.styleNo ?? ""} approved.`)
      setApproveTarget(null)
      triggerRefresh()
      // The approval changes the stored tech pack only, so an editor showing it reloads (unsaved edits there are lost).
      if (editor.open && editor.id === target.id) editor.openEdit(target.id)
    } catch (caught) {
      setApproveError(reportError(caught, "Unable to approve the tech pack right now."))
    } finally {
      setApproveWorking(false)
    }
  }

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: TechPackRecord, action: TechPackRowAction) => {
      if (action === "open") openEdit(record.id)
      else if (action === "approve") openApprove(record)
      else if (action === "pdf" || action === "excel") void download(record, action)
      else setTarget(record)
    },
    [download, openApprove, openEdit, setTarget],
  )

  const info = editor.info
  const readOnly = editor.mode !== "create" && !access?.canUpdate
  const editorTarget = editor.mode !== "create" && editor.id && info && !editor.loading ? { id: editor.id, styleNo: info.styleNo } : null
  const savedPoms = editorTarget ? list.records.find((record) => record.id === editorTarget.id)?.pomCount ?? editor.values.poms.length : 0
  const editorActions: TechPackActions = editorTarget
    ? {
        onApprove: access?.canUpdate && info?.status !== "APPROVED" && savedPoms > 0 ? () => openApprove(editorTarget) : undefined,
        onPdf: savedPoms > 0 ? () => void download(editorTarget, "pdf") : undefined,
        onExcel: savedPoms > 0 ? () => void download(editorTarget, "excel") : undefined,
        downloading: downloading?.id === editorTarget.id ? downloading.kind : null,
      }
    : {}

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising samples"
      title="Tech Packs"
      description="প্রতিটি স্টাইলের মেজারমেন্ট স্পেক: পয়েন্ট অফ মেজার, টলারেন্স ও সাইজ অনুযায়ী মাপ (বেস সাইজ থেকে গ্রেডিং), কনস্ট্রাকশন / ফেব্রিক / ট্রিমস নোট আর টেক প্যাক ফাইল; বায়ার অনুমোদনের পর প্রতিটি বদল রিভিশন হিসেবে থাকে। PDF ও Excel নামানো যায়।"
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
      createLabel="New tech pack"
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
                  title="Recently deleted tech pack"
                  label={styleLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveTechPacksSection
                data={list.records}
                meta={list.meta}
                loading={loading}
                page={list.page}
                limit={list.limit}
                filters={list.filters}
                access={access ?? NO_ACCESS}
                onFilterChange={list.setFilters}
                onPageChange={list.setPage}
                onLimitChange={list.setLimit}
                onAction={handleRowAction}
              />

              <PaymentDeletedSection
                title="Deleted Tech Packs"
                noun="tech pack"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <TechPackFilters
                    idPrefix="filterDeletedTechPack-"
                    filters={deleted.filters}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Style"
                identity={(record) => ({ title: record.styleNo ?? "", subtitle: [record.buyerName, record.styleName].filter(Boolean).join(" · ") })}
                dateHeader="Status"
                date={(record) => techPackStatusText(record.status, record.revisionNo)}
                amountHeader="Points"
                amount={(record) => `${record.pomCount} · ${unitLabel(record.measurementUnit)}`}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <TechPackFormDialog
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
        files={files}
        actions={editorActions}
        onValuesChange={editor.setValues}
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <TechPackApproveDialog
        target={approveTarget}
        values={approveValues}
        working={approveWorking}
        error={approveError}
        unsavedNote={
          approveTarget && editor.open && editor.id === approveTarget.id && !readOnly
            ? "সেভ করা স্পেকই অনুমোদিত হবে; ফর্মে সেভ না করা পরিবর্তন থাকলে আগে সেভ করুন, অনুমোদনের পর ফর্মটি আবার লোড হবে।"
            : undefined
        }
        onValuesChange={setApproveValues}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null)
        }}
        onConfirm={() => void confirmApprove()}
      />

      <PaymentDeleteDialogs
        noun="tech pack"
        deleteLabel={removal.target ? styleLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? styleLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে স্টাইল এখনো আছে কি না, আর সেই স্টাইলের অন্য কোনো টেক প্যাক তৈরি হয়ে গেছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
