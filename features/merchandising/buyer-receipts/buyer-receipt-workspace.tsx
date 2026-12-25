"use client"

import { useCallback, useMemo, useState } from "react"

import type { AppComboboxLoadParams } from "@/components/app-combobox"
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

import { loadBankOptions } from "@/features/merchandising/banks/bank.options"
import {
  createBuyerReceipt,
  deleteBuyerReceipt,
  fetchBuyerReceipt,
  fetchBuyerReceipts,
  fetchReceiptInvoiceOptions,
  loadBuyerOptions,
  loadCurrencyCodeOptions,
  loadReceiptClaimOptions,
  permanentlyDeleteBuyerReceipt,
  restoreBuyerReceipt,
  updateBuyerReceipt,
} from "./buyer-receipt.api"
import {
  buildBuyerReceiptPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formatDay,
  formatMoney,
  formErrors,
  invoiceToLine,
  receiptLabel,
  recordToFormInfo,
  recordToFormValues,
  type BuyerReceiptFilterValues,
  type BuyerReceiptFormInfo,
  type BuyerReceiptFormValues,
  type BuyerReceiptInvoiceOption,
  type BuyerReceiptRecord,
} from "./buyer-receipt.types"
import { ActiveBuyerReceiptsSection, type BuyerReceiptRowAction } from "./component/active-buyer-receipts-section"
import { BuyerReceiptFilters, type BuyerReceiptFilterLoaders } from "./component/buyer-receipt-filters"
import { BuyerReceiptFormDialog } from "./component/buyer-receipt-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const CONFIG: PaymentDocumentConfig<BuyerReceiptRecord, BuyerReceiptFilterValues, BuyerReceiptFormValues, BuyerReceiptFormInfo> = {
  menuName: "Buyer Receipt",
  noun: "buyer receipt",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchBuyerReceipts,
  fetchOne: fetchBuyerReceipt,
  create: createBuyerReceipt,
  update: updateBuyerReceipt,
  remove: deleteBuyerReceipt,
  restore: restoreBuyerReceipt,
  removePermanently: permanentlyDeleteBuyerReceipt,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildBuyerReceiptPayload,
  numberOf: (record) => record.receiptNo ?? "",
}

const INVOICE_COLUMNS: PaymentPickerColumn<BuyerReceiptInvoiceOption>[] = [
  { id: "invoice", header: "Invoice", width: 150, render: (row) => row.invoiceNo || "-" },
  { id: "date", header: "Date", width: 100, render: (row) => formatDay(row.invoiceDate) },
  { id: "shipment", header: "Shipment", width: 130, render: (row) => row.shipmentNo || "-" },
  { id: "lc", header: "Export L/C", width: 140, render: (row) => row.lcNo || "-" },
  { id: "amount", header: "Invoice Amt", width: 120, align: "right", render: (row) => formatMoney(row.invoiceAmount) },
  { id: "settled", header: "Settled", width: 110, align: "right", title: "Received + deductions on other live receipts", render: (row) => formatMoney(row.settledAmount) },
  { id: "balance", header: "Outstanding", width: 120, align: "right", render: (row) => formatMoney(row.balanceAmount) },
]

export function BuyerReceiptWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal } = page
  // The dialog's bank pickers: the organization's active banks.
  const bankLoader = useCallback((params: AppComboboxLoadParams) => loadBankOptions(ctx, params), [ctx])
  const [pickerOpen, setPickerOpen] = useState(false)

  const loaders = useMemo<BuyerReceiptFilterLoaders>(
    () => ({ buyer: (params) => loadBuyerOptions(ctx, params), currency: (params) => loadCurrencyCodeOptions(ctx, params) }),
    [ctx],
  )

  // A line's Claim: the buyer's agreed claims in the currency; the receipt being edited leaves its own deductions out.
  const editingReceiptId = page.editor.id
  const claimLoader = useCallback(
    (params: AppComboboxLoadParams, buyerId: string, currencyId: string) =>
      loadReceiptClaimOptions(ctx, { buyerId, currencyId, claimNo: params.query, buyerReceiptId: editingReceiptId }),
    [ctx, editingReceiptId],
  )

  const buyerId = editor.values.buyer?.value ?? ""
  const currencyId = editor.values.currency?.value ?? ""
  const editingId = editor.id
  const fetchInvoices = useCallback(
    (query: string) => fetchReceiptInvoiceOptions(ctx, { buyerId, currencyId, invoiceNo: query, buyerReceiptId: editingId }),
    [buyerId, ctx, currencyId, editingId],
  )
  const existingKeys = useMemo(() => new Set(editor.values.lines.map((line) => line.key)), [editor.values.lines])

  const readOnly = editor.mode !== "create" && !access?.canUpdate
  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: BuyerReceiptRecord, action: BuyerReceiptRowAction) => {
      if (action === "open") openEdit(record.id)
      else setTarget(record)
    },
    [openEdit, setTarget],
  )

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Commercial payments"
      title="Buyer Receipts"
      description="বায়ারের কাছ থেকে আসা টাকা (রেমিট্যান্স): এক কারেন্সিতে পাওয়া অর্থ তার Issued কমার্শিয়াল ইনভয়েসগুলোর মধ্যে ভাগ করে লিখুন; ছাড় বা কম পাওয়া অংশ deduction হিসেবে। ব্যাংক চার্জ বাদে যা জমা হলো সেটাই Net Credited; ইনভয়েসের বাকি (outstanding) এখান থেকেই কমে।"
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
                  title="Recently deleted buyer receipt"
                  label={receiptLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveBuyerReceiptsSection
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
                title="Deleted Buyer Receipts"
                noun="buyer receipt"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <BuyerReceiptFilters
                    idPrefix="filterDeletedBuyerReceipt-"
                    filters={deleted.filters}
                    loaders={loaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Receipt No"
                identity={(record) => ({ title: record.receiptNo ?? "", subtitle: record.buyerName ?? "" })}
                dateHeader="Receipt Date"
                date={(record) => formatDay(record.receiptDate)}
                amount={(record) => moneyIn(record.currencyCode, record.totalReceived)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <BuyerReceiptFormDialog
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
        claimLoader={claimLoader}
        configurationCtx={page.selectedOrganizationId && !readOnly ? ctx : undefined}
        onValuesChange={editor.setValues}
        onAddInvoices={() => setPickerOpen(true)}
        onDelete={
          editor.mode !== "create" && access?.canDelete && editor.id
            ? () => {
                const id = editor.id
                const shown = list.records.find((record) => record.id === id)
                removal.setTarget(shown ?? ({ id, receiptNo: editor.info?.receiptNo, buyerName: editor.values.buyer?.label } as BuyerReceiptRecord))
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
          title="Add invoices"
          description={`${editor.values.buyer?.label ?? ""}-এর Issued কমার্শিয়াল ইনভয়েস (${editor.values.currency?.label ?? ""})। যেগুলোর টাকা এসেছে সেগুলো বেছে নিন; Received শুরুতে বাকি পুরো অঙ্ক থাকবে, দরকার হলে বদলান।`}
          searchLabel="Invoice No"
          searchPlaceholder="Search invoice number"
          gridId="buyer-receipt-invoice-picker"
          columns={INVOICE_COLUMNS}
          rowKey={(row) => row.commercialInvoiceId}
          hasBalance={(row) => row.balanceAmount > 0}
          existingKeys={existingKeys}
          fetchRows={fetchInvoices}
          emptyText="No issued invoices of this buyer in this currency."
          addLabel="Add invoices"
          onOpenChange={setPickerOpen}
          onAdd={(rows) => editor.setValues((current) => ({ ...current, lines: [...current.lines, ...rows.map(invoiceToLine)] }))}
        />
      ) : null}

      <PaymentDeleteDialogs
        noun="buyer receipt"
        deleteLabel={removal.target ? receiptLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? receiptLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে প্রতিটি ইনভয়েসে এখনো যথেষ্ট বাকি আছে কি না; অন্য রিসিট সেটা নিয়ে থাকলে ফেরানো যাবে না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
