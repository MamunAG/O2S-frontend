"use client"

import { useCallback, useMemo } from "react"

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
  createVendorProfile,
  deleteVendorProfile,
  downloadAttachment,
  fetchCertificateOptions,
  fetchVendorProfile,
  fetchVendorProfiles,
  loadBuyerOptions,
  loadVendorSupplierOptions,
  permanentlyDeleteVendorProfile,
  restoreVendorProfile,
  saveBlob,
  updateVendorProfile,
  uploadFile,
} from "./vendor-profile.api"
import {
  approvalStatusLabel,
  buildVendorProfilePayload,
  complianceLabel,
  EMPTY_FILTERS,
  emptyFormValues,
  formatDay,
  formErrors,
  recordToFormInfo,
  recordToFormValues,
  vendorLabel,
  type AttachedFile,
  type VendorProfileFilterValues,
  type VendorProfileFormInfo,
  type VendorProfileFormValues,
  type VendorProfileRecord,
} from "./vendor-profile.types"
import { ActiveVendorProfilesSection, type VendorProfileRowAction } from "./component/active-vendor-profiles-section"
import { VendorProfileFilters } from "./component/vendor-profile-filters"
import { VendorProfileFormDialog, type VendorProfileLookups } from "./component/vendor-profile-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

/** Vendor Profiles' page (Company Quotations links each offer's company to it). */
export const VENDOR_PROFILES_ROUTE = "/merchandising/production/sourcing/vendors"

const CONFIG: PaymentDocumentConfig<VendorProfileRecord, VendorProfileFilterValues, VendorProfileFormValues, VendorProfileFormInfo> = {
  menuName: "Vendor Profile",
  noun: "vendor profile",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchVendorProfiles,
  fetchOne: fetchVendorProfile,
  create: createVendorProfile,
  update: updateVendorProfile,
  remove: deleteVendorProfile,
  restore: restoreVendorProfile,
  removePermanently: permanentlyDeleteVendorProfile,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildVendorProfilePayload,
  numberOf: (record) => record.supplierName ?? "",
}

export function VendorProfileWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, reportError, triggerRefresh } = page

  const lookups = useMemo<VendorProfileLookups>(
    () => ({
      supplier: (params) => loadVendorSupplierOptions(ctx, params),
      buyer: (params) => loadBuyerOptions(ctx, params),
      certificateNames: () => fetchCertificateOptions(ctx),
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

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: VendorProfileRecord, action: VendorProfileRowAction) => {
      if (action === "open") openEdit(record.id)
      else setTarget(record)
    },
    [openEdit, setTarget],
  )

  const readOnly = editor.mode !== "create" && !access?.canUpdate
  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising sourcing"
      title="Vendor Profiles"
      description="যেসব কোম্পানিতে অর্ডার দেওয়া হয় তাদের ক্যাপাসিটি, পণ্যের ধরন, অনুমোদন, রেটিং, আর অডিট (BSCI, WRAP, Sedex, Accord) ও সার্টিফিকেটের মেয়াদ; মেয়াদ শেষ বা ৬০ দিনের মধ্যে শেষ হলে Compliance-এ দেখা যায়।"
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
      createLabel="New profile"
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
                  title="Recently deleted vendor profile"
                  label={vendorLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveVendorProfilesSection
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
                title="Deleted Vendor Profiles"
                noun="vendor profile"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <VendorProfileFilters
                    idPrefix="filterDeletedVendor-"
                    filters={deleted.filters}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Vendor"
                identity={(record) => ({ title: record.supplierName ?? "", subtitle: record.productCategories ?? "" })}
                dateHeader="Next Expiry"
                date={(record) => (record.nextExpiryDate ? formatDay(record.nextExpiryDate) : complianceLabel(record.complianceStatus))}
                amountHeader="Approval"
                amount={(record) => approvalStatusLabel(record.approvalStatus)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <VendorProfileFormDialog
        open={editor.open}
        mode={editor.mode}
        onAddNew={access?.canCreate ? editor.openCreate : undefined}
        onEdit={editor.startEdit}
        readOnly={readOnly}
        loading={editor.loading}
        submitting={editor.submitting}
        values={editor.values}
        info={editor.info}
        errors={editor.errors}
        lookups={lookups}
        files={files}
        onValuesChange={editor.setValues}
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <PaymentDeleteDialogs
        noun="vendor profile"
        deleteLabel={removal.target ? vendorLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? vendorLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে সাপ্লায়ার এখনো আছে কি না, আর তার অন্য কোনো প্রোফাইল তৈরি হয়ে গেছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
