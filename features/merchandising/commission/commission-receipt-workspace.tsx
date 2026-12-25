"use client"

import { useCallback, useMemo, useState } from "react"

import { ModulePageHeader } from "@/components/module-page-header"
import { ScrollArea } from "@/components/ui/scroll-area"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import {
  moneyIn,
  PaymentDeletedSection,
  PaymentDeleteDialogs,
  PaymentPageSkeleton,
  PaymentPickerDialog,
  RecentlyDeletedBanner,
  type PaymentPickerColumn,
} from "@/features/merchandising/payments/component/payment-common"
import { NO_ACCESS, usePaymentDocuments, type PaymentDocumentConfig } from "@/features/merchandising/payments/use-payment-documents"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
import { loadBankOptions } from "@/features/merchandising/banks/bank.options"
import {
  createCommissionReceipt,
  deleteCommissionReceipt,
  fetchCommissionOpenLines,
  fetchCommissionReceipt,
  fetchCommissionReceipts,
  loadBuyerOptions,
  loadCurrencyCodeOptions,
  loadSupplierOptions,
  permanentlyDeleteCommissionReceipt,
  restoreCommissionReceipt,
  updateCommissionReceipt,
} from "./commission.api"
import {
  buildReceiptPayload,
  EMPTY_RECEIPT_FILTERS,
  emptyReceiptValues,
  formatDay,
  formatMoney,
  payerLabel,
  rateText,
  receiptErrors,
  receiptLabel,
  recordToReceiptInfo,
  recordToReceiptValues,
  statementRowKey,
  statementRowToLine,
  type CommissionReceiptFilterValues,
  type CommissionReceiptFormInfo,
  type CommissionReceiptFormValues,
  type CommissionReceiptRecord,
  type CommissionStatementRow,
} from "./commission.types"
import { ActiveCommissionReceiptsSection, type CommissionReceiptRowAction } from "./component/active-commission-receipts-section"
import { CommissionReceiptFilters, type CommissionReceiptFilterLoaders } from "./component/commission-receipt-filters"
import { CommissionReceiptFormDialog } from "./component/commission-receipt-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const CONFIG: PaymentDocumentConfig<CommissionReceiptRecord, CommissionReceiptFilterValues, CommissionReceiptFormValues, CommissionReceiptFormInfo> = {
  menuName: "Commission",
  noun: "commission receipt",
  emptyFilters: EMPTY_RECEIPT_FILTERS,
  emptyValues: emptyReceiptValues,
  fetchList: fetchCommissionReceipts,
  fetchOne: fetchCommissionReceipt,
  create: createCommissionReceipt,
  update: updateCommissionReceipt,
  remove: deleteCommissionReceipt,
  restore: restoreCommissionReceipt,
  removePermanently: permanentlyDeleteCommissionReceipt,
  toValues: recordToReceiptValues,
  toInfo: recordToReceiptInfo,
  validate: receiptErrors,
  payload: buildReceiptPayload,
  numberOf: (record) => record.receiptNo ?? "",
}

const LINE_COLUMNS: PaymentPickerColumn<CommissionStatementRow>[] = [
  { id: "job", header: "Job", width: 120, render: (row) => row.jobNo || "-" },
  { id: "po", header: "PO", width: 110, render: (row) => row.poNo || "-" },
  { id: "style", header: "Style", width: 110, render: (row) => row.styleNo || "-" },
  { id: "buyer", header: "Buyer", width: 130, render: (row) => row.buyerName || "-" },
  { id: "rate", header: "Rate", width: 100, render: (row) => rateText(row.commissionType, row.commissionRate, row.currencyCode) },
  { id: "invoiced", header: "Invoiced", width: 110, align: "right", render: (row) => formatMoney(row.invoicedAmount) },
  { id: "earned", header: "Earned", width: 100, align: "right", render: (row) => formatMoney(row.earnedAmount) },
  { id: "received", header: "Received", width: 100, align: "right", title: "Received on the other live receipts", render: (row) => formatMoney(row.receivedAmount) },
  { id: "balance", header: "Due", width: 100, align: "right", render: (row) => formatMoney(row.balanceAmount) },
]

export function CommissionReceiptWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal } = page
  // The dialog's bank pickers: the organization's active banks.
  const bankLoader = useCallback((params: AppComboboxLoadParams) => loadBankOptions(ctx, params), [ctx])
  const [pickerOpen, setPickerOpen] = useState(false)

  const loaders = useMemo<CommissionReceiptFilterLoaders>(
    () => ({
      buyer: (params) => loadBuyerOptions(ctx, params),
      supplier: (params) => loadSupplierOptions(ctx, params),
      currency: (params) => loadCurrencyCodeOptions(ctx, params),
    }),
    [ctx],
  )

  const payerType = editor.values.payerType
  const buyerId = payerType === "BUYER" ? (editor.values.buyer?.value ?? "") : ""
  const currencyId = editor.values.currency?.value ?? ""
  const editingId = editor.id
  const fetchLines = useCallback(
    (query: string) => fetchCommissionOpenLines(ctx, { payerType, buyerId, currencyId, jobNo: query, commissionReceiptId: editingId }),
    [buyerId, ctx, currencyId, editingId, payerType],
  )
  const existingKeys = useMemo(() => new Set(editor.values.lines.map((line) => line.key)), [editor.values.lines])

  const readOnly = editor.mode !== "create" && !access?.canUpdate
  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: CommissionReceiptRecord, action: CommissionReceiptRowAction) => {
      if (action === "open") openEdit(record.id)
      else setTarget(record)
    },
    [openEdit, setTarget],
  )

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())
  const payerName = payerType === "BUYER" ? editor.values.buyer?.label : editor.values.supplier?.label

  const header = (
    <ModulePageHeader
      eyebrow="Commercial payments"
      title="Commission Receipts"
      description="পাওয়া কমিশন: বায়ার নিজে বা কোম্পানি (সাপ্লায়ার হিসেবে রাখা) যে কমিশন দিল, তা Commission Statement-এর জব, PO ও স্টাইলের সারিগুলোর মধ্যে ভাগ করে লিখুন। এখানে লেখা টাকাই স্টেটমেন্টের Received ও Balance হয়।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${list.total}`, variant: "secondary" },
              { label: `Deleted ${deleted.total}` },
              ...(removal.recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={page.triggerRefresh}
      onCreate={!problem && access?.canCreate ? editor.openCreate : undefined}
      createLabel="New receipt"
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
              <LcEmptyState title={problem.title} description={problem.description} actionLabel={problem.actionLabel} onAction={page.triggerRefresh} />
            </>
          ) : (
            <>
              {header}

              {removal.recentlyDeleted && access?.canDelete ? (
                <RecentlyDeletedBanner
                  title="Recently deleted commission receipt"
                  label={receiptLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveCommissionReceiptsSection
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
                title="Deleted Commission Receipts"
                noun="commission receipt"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <CommissionReceiptFilters
                    idPrefix="filterDeletedCommissionReceipt-"
                    filters={deleted.filters}
                    loaders={loaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_RECEIPT_FILTERS)}
                  />
                }
                identityHeader="Receipt No"
                identity={(record) => ({ title: record.receiptNo ?? "", subtitle: [record.payerName, payerLabel(record.payerType)].filter(Boolean).join(" · ") })}
                dateHeader="Receipt Date"
                date={(record) => formatDay(record.receiptDate)}
                amount={(record) => moneyIn(record.currencyCode, record.totalAmount)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <CommissionReceiptFormDialog
        bankLoader={bankLoader}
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
        loaders={loaders}
        configurationCtx={page.selectedOrganizationId && !readOnly ? ctx : undefined}
        onValuesChange={editor.setValues}
        onAddLines={() => setPickerOpen(true)}
        onDelete={
          editor.mode !== "create" && access?.canDelete && editor.id
            ? () => {
                const id = editor.id
                const shown = list.records.find((record) => record.id === id)
                removal.setTarget(shown ?? ({ id, receiptNo: editor.info?.receiptNo, payerName } as CommissionReceiptRecord))
              }
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      {pickerOpen ? (
        <PaymentPickerDialog
          title="Add commission lines"
          description={`${payerName ?? ""} (${payerLabel(payerType)})-এর কাছে বাকি কমিশন, ${editor.values.currency?.label ?? ""}-এ। যেগুলো পাওয়া গেল সেগুলো বেছে নিন; Amount শুরুতে পুরো বাকি থাকবে, দরকার হলে বদলান।`}
          searchLabel="Job No"
          searchPlaceholder="Search job number"
          gridId="commission-receipt-line-picker"
          columns={LINE_COLUMNS}
          rowKey={statementRowKey}
          hasBalance={(row) => row.balanceAmount > 0}
          existingKeys={existingKeys}
          fetchRows={fetchLines}
          emptyText="Nothing is due from this payer in this currency."
          addLabel="Add lines"
          onOpenChange={setPickerOpen}
          onAdd={(rows) => editor.setValues((current) => ({ ...current, lines: [...current.lines, ...rows.map(statementRowToLine)] }))}
        />
      ) : null}

      <PaymentDeleteDialogs
        noun="commission receipt"
        deleteLabel={removal.target ? receiptLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? receiptLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে প্রতিটি সারিতে এখনো যথেষ্ট কমিশন বাকি আছে কি না; অন্য রিসিট সেটা নিয়ে থাকলে ফেরানো যাবে না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
