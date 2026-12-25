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
import { ActiveSupplierPaymentsSection, type SupplierPaymentRowAction } from "./component/active-supplier-payments-section"
import { SupplierPaymentFilters, type SupplierPaymentFilterLoaders } from "./component/supplier-payment-filters"
import { SupplierPaymentFormDialog } from "./component/supplier-payment-form-dialog"
import {
  createSupplierPayment,
  deleteSupplierPayment,
  fetchPaymentPiOptions,
  fetchSupplierPayment,
  fetchSupplierPayments,
  loadCurrencyCodeOptions,
  loadPaymentBtbOptions,
  loadSupplierOptions,
  permanentlyDeleteSupplierPayment,
  restoreSupplierPayment,
  updateSupplierPayment,
} from "./supplier-payment.api"
import {
  buildSupplierPaymentPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formatDay,
  formatMoney,
  formErrors,
  methodLabel,
  paymentLabel,
  piToLine,
  recordToFormInfo,
  recordToFormValues,
  type SupplierPaymentFilterValues,
  type SupplierPaymentFormInfo,
  type SupplierPaymentFormValues,
  type SupplierPaymentPiOption,
  type SupplierPaymentRecord,
} from "./supplier-payment.types"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const CONFIG: PaymentDocumentConfig<SupplierPaymentRecord, SupplierPaymentFilterValues, SupplierPaymentFormValues, SupplierPaymentFormInfo> = {
  menuName: "Supplier Payment",
  noun: "supplier payment",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchSupplierPayments,
  fetchOne: fetchSupplierPayment,
  create: createSupplierPayment,
  update: updateSupplierPayment,
  remove: deleteSupplierPayment,
  restore: restoreSupplierPayment,
  removePermanently: permanentlyDeleteSupplierPayment,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildSupplierPaymentPayload,
  numberOf: (record) => record.paymentNo ?? "",
}

const PI_COLUMNS: PaymentPickerColumn<SupplierPaymentPiOption>[] = [
  { id: "supplierPi", header: "Supplier PI", width: 150, render: (row) => row.supplierPiNo || "-" },
  { id: "piNo", header: "PI No", width: 110, render: (row) => row.piNo || "-" },
  { id: "date", header: "PI Date", width: 100, render: (row) => formatDay(row.piDate) },
  { id: "wo", header: "Work Orders", width: 150, render: (row) => row.woNos || "-" },
  { id: "btb", header: "BTB L/C", width: 110, render: (row) => row.backToBackLcNo || "-" },
  { id: "amount", header: "PI Amount", width: 110, align: "right", render: (row) => formatMoney(row.piAmount) },
  { id: "paid", header: "Paid", width: 100, align: "right", title: "Paid by the other live payments", render: (row) => formatMoney(row.paidAmount) },
  { id: "balance", header: "Payable", width: 110, align: "right", render: (row) => formatMoney(row.balanceAmount) },
]

export function SupplierPaymentWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal } = page
  // The dialog's bank pickers: the organization's active banks.
  const bankLoader = useCallback((params: AppComboboxLoadParams) => loadBankOptions(ctx, params), [ctx])
  const [pickerOpen, setPickerOpen] = useState(false)

  const filterLoaders = useMemo<SupplierPaymentFilterLoaders>(
    () => ({ supplier: (params) => loadSupplierOptions(ctx, params), currency: (params) => loadCurrencyCodeOptions(ctx, params) }),
    [ctx],
  )

  const supplierId = editor.values.supplier?.value ?? ""
  const currencyId = editor.values.currency?.value ?? ""
  const atMaturity = editor.values.paymentMethod === "BTB_LC_MATURITY"
  const backToBackLcId = atMaturity ? (editor.values.backToBackLc?.value ?? "") : ""
  const editingId = editor.id

  const formLoaders = useMemo(
    () => ({ ...filterLoaders, btb: (params: Parameters<SupplierPaymentFilterLoaders["supplier"]>[0]) => loadPaymentBtbOptions(ctx, params, supplierId) }),
    [ctx, filterLoaders, supplierId],
  )

  const fetchPis = useCallback(
    (query: string) => fetchPaymentPiOptions(ctx, { supplierId, currencyId, backToBackLcId, piNo: query, supplierPaymentId: editingId }),
    [backToBackLcId, ctx, currencyId, editingId, supplierId],
  )
  const existingKeys = useMemo(() => new Set(editor.values.lines.map((line) => line.key)), [editor.values.lines])

  const readOnly = editor.mode !== "create" && !access?.canUpdate
  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: SupplierPaymentRecord, action: SupplierPaymentRowAction) => {
      if (action === "open") openEdit(record.id)
      else setTarget(record)
    },
    [openEdit, setTarget],
  )

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Commercial payments"
      title="Supplier Payments"
      description="সাপ্লায়ারকে দেওয়া টাকা: এক কারেন্সিতে দেওয়া অর্থ তার প্রোফর্মা ইনভয়েস (PI)-গুলোর মধ্যে ভাগ করে লিখুন। পদ্ধতি bank transfer, cheque, cash অথবা BTB L/C maturity; maturity পেমেন্ট একটি ব্যাক-টু-ব্যাক L/C-র PI-গুলোর জন্য। যে PI-তে পেমেন্ট আছে সেটি আর বদলানো যায় না।"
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
      createLabel="New payment"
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
                  title="Recently deleted supplier payment"
                  label={paymentLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveSupplierPaymentsSection
                data={list.records}
                meta={list.meta}
                loading={loading}
                page={list.page}
                limit={list.limit}
                filters={list.filters}
                loaders={filterLoaders}
                access={access ?? NO_ACCESS}
                onFilterChange={list.setFilters}
                onPageChange={list.setPage}
                onLimitChange={list.setLimit}
                onAction={handleRowAction}
              />

              <PaymentDeletedSection
                title="Deleted Supplier Payments"
                noun="supplier payment"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <SupplierPaymentFilters
                    idPrefix="filterDeletedSupplierPayment-"
                    filters={deleted.filters}
                    loaders={filterLoaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Payment No"
                identity={(record) => ({ title: record.paymentNo ?? "", subtitle: [record.supplierName, methodLabel(record.paymentMethod)].filter(Boolean).join(" · ") })}
                dateHeader="Payment Date"
                date={(record) => formatDay(record.paymentDate)}
                amount={(record) => moneyIn(record.currencyCode, record.totalAmount)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <SupplierPaymentFormDialog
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
        loaders={formLoaders}
        configurationCtx={page.selectedOrganizationId && !readOnly ? ctx : undefined}
        onValuesChange={editor.setValues}
        onAddPis={() => setPickerOpen(true)}
        onDelete={
          editor.mode !== "create" && access?.canDelete && editor.id
            ? () => {
                const id = editor.id
                const shown = list.records.find((record) => record.id === id)
                removal.setTarget(shown ?? ({ id, paymentNo: editor.info?.paymentNo, supplierName: editor.values.supplier?.label } as SupplierPaymentRecord))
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
          title="Add proforma invoices"
          description={
            atMaturity
              ? `${editor.values.backToBackLc?.label ?? ""} ব্যাক-টু-ব্যাক L/C-র PI-গুলো। যেগুলোর টাকা দেওয়া হলো সেগুলো বেছে নিন; Amount শুরুতে পুরো payable থাকবে, দরকার হলে বদলান।`
              : `${editor.values.supplier?.label ?? ""}-এর প্রোফর্মা ইনভয়েস (${editor.values.currency?.label ?? ""})। যেগুলোর টাকা দেওয়া হলো সেগুলো বেছে নিন; Amount শুরুতে পুরো payable থাকবে, দরকার হলে বদলান।`
          }
          searchLabel="PI No"
          searchPlaceholder="Search supplier PI or PI number"
          gridId="supplier-payment-pi-picker"
          columns={PI_COLUMNS}
          rowKey={(row) => row.proformaInvoiceId}
          hasBalance={(row) => row.balanceAmount > 0}
          existingKeys={existingKeys}
          fetchRows={fetchPis}
          emptyText={atMaturity ? "This back-to-back L/C has no PIs left to pay." : "No proforma invoices of this supplier in this currency."}
          addLabel="Add PIs"
          onOpenChange={setPickerOpen}
          onAdd={(rows) => editor.setValues((current) => ({ ...current, lines: [...current.lines, ...rows.map(piToLine)] }))}
        />
      ) : null}

      <PaymentDeleteDialogs
        noun="supplier payment"
        deleteLabel={removal.target ? paymentLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? paymentLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে প্রতিটি PI-তে এখনো যথেষ্ট payable আছে কি না; অন্য পেমেন্ট সেটা নিয়ে থাকলে ফেরানো যাবে না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
