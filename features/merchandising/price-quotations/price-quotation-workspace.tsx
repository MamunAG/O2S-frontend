"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "@/lib/navigation"
import { Check, MessageSquareReply, Send, Tags, ThumbsDown } from "lucide-react"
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
  acceptPriceQuotation,
  addPriceQuotationRound,
  clearPriceQuotationCounter,
  counterPriceQuotation,
  createPriceQuotation,
  deletePriceQuotation,
  deletePriceQuotationRound,
  fetchPriceQuotation,
  fetchPriceQuotations,
  fetchQuotationFromEnquiry,
  loadBuyerOptions,
  loadCostingOptions,
  loadCurrencyCodeOptions,
  loadDeliveryTermOptions,
  loadEnquiryOptions,
  loadPaymentTermOptions,
  loadStyleOptions,
  permanentlyDeletePriceQuotation,
  rejectPriceQuotation,
  reopenPriceQuotation,
  restorePriceQuotation,
  sendPriceQuotation,
  updatePriceQuotation,
} from "./price-quotation.api"
import {
  buildPriceQuotationPayload,
  dayOf,
  EMPTY_FILTERS,
  emptyFormValues,
  formatDay,
  formErrors,
  isBlankLine,
  quotationLabel,
  recordToFormInfo,
  recordToFormValues,
  type PriceQuotationFilterValues,
  type PriceQuotationFormInfo,
  type PriceQuotationFormValues,
  type PriceQuotationRecord,
  type PriceQuotationRound,
} from "./price-quotation.types"
import { ActivePriceQuotationsSection, quotationSteps, type PriceQuotationRowAction } from "./component/active-price-quotations-section"
import {
  emptyStepValues,
  NegotiationStepDialog,
  negotiationStepErrors,
  stepLinePrices,
  type NegotiationStepLine,
  type NegotiationStepSpec,
  type NegotiationStepValues,
} from "./component/negotiation-step-dialog"
import { PriceQuotationFilters, type PriceQuotationFilterLoaders } from "./component/price-quotation-filters"
import { PriceQuotationFormDialog, type PriceQuotationActions, type PriceQuotationLookups } from "./component/price-quotation-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

export const PRICE_QUOTATIONS_ROUTE = "/merchandising/production/orders/quotations"
/** Job Entry's page: "Create job" opens it on a new job made from the accepted quotation. */
const JOB_ENTRY_ROUTE = "/merchandising/production/orders/purchase-order"

const CONFIG: PaymentDocumentConfig<PriceQuotationRecord, PriceQuotationFilterValues, PriceQuotationFormValues, PriceQuotationFormInfo> = {
  menuName: "Price Quotation",
  noun: "price quotation",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchPriceQuotations,
  fetchOne: fetchPriceQuotation,
  create: createPriceQuotation,
  update: updatePriceQuotation,
  remove: deletePriceQuotation,
  restore: restorePriceQuotation,
  removePermanently: permanentlyDeletePriceQuotation,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildPriceQuotationPayload,
  numberOf: (record) => record.quotationNo ?? "",
}

type Step = "send" | "counter" | "offer" | "accept" | "reject"

/** The latest round's offer day, and its counter day when countered. */
function lastDays(record: PriceQuotationRecord) {
  const latest = record.rounds?.[0]
  return { offer: dayOf(latest?.offerDate), counter: dayOf(latest?.counterDate) }
}

function stepLines(record: PriceQuotationRecord, price: (line: NegotiationStepLine) => string): NegotiationStepLine[] {
  // The buyer's counter on the latest round (a correction shows it again).
  const latestCounter = new Map((record.rounds?.[0]?.lines ?? []).map((line) => [line.priceQuotationDetailId, line.counterPrice ?? null]))
  return (record.details ?? []).map((line) => {
    const base: NegotiationStepLine = {
      id: line.id,
      styleNo: line.styleNo || "-",
      description: line.description ?? "",
      quantity: line.quantity,
      offerPrice: line.quotedPrice || null,
      counterPrice: latestCounter.get(line.id) ?? line.lastCounterPrice ?? null,
      price: "",
    }
    return { ...base, price: price(base) }
  })
}

function stepSpec(step: Step, record: PriceQuotationRecord): NegotiationStepSpec {
  const no = record.quotationNo ?? "the quotation"
  const days = lastDays(record)
  switch (step) {
    case "send":
      return {
        title: `Send ${no} to the buyer`,
        description: "কোটেশনটি বায়ারকে পাঠানো হলো ধরে নিয়ে Round 1 লেখা হবে, লাইনের এখনকার দামগুলো প্রথম অফার হবে। এরপর লাইন আর বদলানো যাবে না; দাম বদলাতে New offer দিন।",
        button: "Send",
        icon: <Send className="size-4 sm:size-3.5" />,
        dateLabel: "Sent On",
        dateMin: dayOf(record.quotationDate),
        noteLabel: "Note",
      }
    case "counter":
      return {
        title: record.status === "COUNTERED" ? `Correct the buyer's counter on ${no}` : `Record the buyer's counter on ${no}`,
        description: "বায়ার শেষ অফারের জবাবে যে দাম বলেছে তা লিখুন। যে লাইনে বায়ার দাম বলেনি সেটি খালি রাখুন; অন্তত একটি লাইনে দাম লাগবে। আবার লিখলে আগের কাউন্টার ঠিক করা হয়।",
        button: "Save counter",
        icon: <MessageSquareReply className="size-4 sm:size-3.5" />,
        dateLabel: "Counter Date",
        dateMin: days.offer,
        noteLabel: "Buyer's Note",
        referenceLabel: "Buyer's Reference",
        priceHeader: "Counter Price",
        priceHint: "খালি = এই লাইনে বায়ার পাল্টা দাম দেয়নি।",
      }
    case "offer":
      return {
        title: `New offer on ${no}`,
        description: "বায়ারের কাউন্টারের জবাবে নতুন দাম দিন: একটি নতুন রাউন্ড তৈরি হবে আর লাইনের Quoted দাম বদলাবে। যে লাইনের দাম বদলাচ্ছে না সেটি খালি রাখুন।",
        button: "Send offer",
        icon: <Tags className="size-4 sm:size-3.5" />,
        dateLabel: "Offer Date",
        dateMin: days.counter || days.offer,
        noteLabel: "Note",
        priceHeader: "New Offer",
        priceHint: "খালি = এই লাইনের আগের দাম থাকবে।",
      }
    case "accept":
      return {
        title: `Buyer accepted ${no}`,
        description: "বায়ার কোটেশন গ্রহণ করেছে: প্রতি লাইনের Agreed দাম ঠিক করুন (শুরুতে বায়ারের শেষ কাউন্টার, না থাকলে আমাদের অফার)। এনকোয়ারি Won হবে, আর Create job দিয়ে এই দামে Job তৈরি করা যাবে।",
        button: "Accept",
        icon: <Check className="size-4 sm:size-3.5" />,
        dateLabel: "Accepted On",
        dateMin: days.offer,
        noteLabel: "Note",
        priceHeader: "Agreed Price",
        priceRequired: true,
      }
    case "reject":
      return {
        title: `Buyer rejected ${no}`,
        description: "বায়ার এই কোটেশন নেয়নি: কারণ লিখুন (দাম বেশি, ডেলিভারির সময় …)। দরকার হলে পরে Reopen করা যাবে।",
        button: "Reject",
        icon: <ThumbsDown className="size-4 sm:size-3.5" />,
        destructive: true,
        dateLabel: "Rejected On",
        dateMin: days.offer,
        noteLabel: "Reason",
        noteRequired: true,
      }
  }
}

function stepValues(step: Step, record: PriceQuotationRecord): NegotiationStepValues {
  const fixed = (value: number | null) => (value == null ? "" : String(value))
  if (step === "counter") {
    const latest = record.rounds?.[0]
    const correcting = record.status === "COUNTERED" && latest?.counterDate
    return {
      ...emptyStepValues(stepLines(record, (line) => (correcting ? fixed(line.counterPrice) : ""))),
      ...(correcting ? { date: dayOf(latest.counterDate), note: latest.counterNote ?? "", reference: latest.counterReference ?? "" } : {}),
    }
  }
  if (step === "offer") return emptyStepValues(stepLines(record, () => ""))
  if (step === "accept") return emptyStepValues(stepLines(record, (line) => fixed(line.counterPrice ?? line.offerPrice)))
  return emptyStepValues()
}

type ConfirmTarget =
  | { kind: "reopen"; record: Pick<PriceQuotationRecord, "id" | "quotationNo" | "status"> }
  | { kind: "takeBackRound" | "takeBackCounter"; id: string; quotationNo: string; round: PriceQuotationRound }
  | { kind: "fill" }

export function PriceQuotationWorkspace({ apiUrl, fromEnquiry }: { apiUrl: string; fromEnquiry?: string }) {
  const router = useRouter()
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, reportError, triggerRefresh } = page

  const [step, setStep] = useState<{ step: Step; record: PriceQuotationRecord } | null>(null)
  const [stepValuesState, setStepValuesState] = useState<NegotiationStepValues>(() => emptyStepValues())
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null)
  const [stepWorking, setStepWorking] = useState(false)
  const [stepError, setStepError] = useState("")

  const loaders = useMemo<PriceQuotationFilterLoaders>(
    () => ({ buyer: (params) => loadBuyerOptions(ctx, params), enquiry: (params, buyerId) => loadEnquiryOptions(ctx, params, buyerId) }),
    [ctx],
  )

  const lookups = useMemo<PriceQuotationLookups>(
    () => ({
      buyer: (params) => loadBuyerOptions(ctx, params),
      currency: (params) => loadCurrencyCodeOptions(ctx, params),
      paymentTerm: (params) => loadPaymentTermOptions(ctx, params),
      deliveryTerm: (params) => loadDeliveryTermOptions(ctx, params),
      enquiry: (params, buyerId) => loadEnquiryOptions(ctx, params, buyerId),
      style: (params, buyerId) => loadStyleOptions(ctx, params, buyerId),
      costing: (params, styleId) => loadCostingOptions(ctx, params, styleId),
    }),
    [ctx],
  )

  // ---------- a new quotation from a buyer enquiry (Buyer Enquiries' "Make quotation": ?fromEnquiry=<id>) ----------

  const fromEnquiryHandled = useRef(false)
  const { openCreate, setValues: setEditorValues } = editor
  useEffect(() => {
    if (!fromEnquiry || starting || problem || !access || fromEnquiryHandled.current) return
    fromEnquiryHandled.current = true
    // The link is used once: the address goes back to the plain page.
    router.replace(PRICE_QUOTATIONS_ROUTE)
    if (!access.canCreate) {
      toast.error("You do not have permission to create price quotations.")
      return
    }
    fetchQuotationFromEnquiry(ctx, fromEnquiry)
      .then((record) => {
        openCreate()
        setEditorValues(recordToFormValues(record))
      })
      .catch((caught: unknown) => reportError(caught, "Unable to make a quotation from the enquiry."))
  }, [access, ctx, fromEnquiry, openCreate, problem, reportError, router, setEditorValues, starting])

  // ---------- steps ----------

  /** Loads the quotation as it is now (lines and rounds), then opens the step. */
  const openStep = useCallback(
    (next: Step, id: string) => {
      setStepError("")
      fetchPriceQuotation(ctx, id)
        .then((record) => {
          setStep({ step: next, record })
          setStepValuesState(stepValues(next, record))
        })
        .catch((caught: unknown) => reportError(caught, "Unable to load the price quotation."))
    },
    [ctx, reportError],
  )

  const createJob = useCallback((id: string) => router.push(`${JOB_ENTRY_ROUTE}?fromQuotation=${encodeURIComponent(id)}`), [router])

  function closeSteps() {
    setStep(null)
    setConfirmTarget(null)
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

  const activeSpec = step ? stepSpec(step.step, step.record) : null

  function confirmStep() {
    if (!step || !activeSpec) return
    const problems = negotiationStepErrors(activeSpec, stepValuesState)
    const prices = stepLinePrices(stepValuesState)
    if (step.step === "counter" && prices.length === 0) problems.push("Give the buyer's counter price for at least one line.")
    if (step.step === "offer" && prices.length === 0) problems.push("Give a new price for at least one line.")
    if (problems.length) {
      setStepError(problems.join(" "))
      return
    }
    const { id } = step.record
    const no = step.record.quotationNo ?? ""
    const date = stepValuesState.date || null
    const note = stepValuesState.note.trim() || null
    switch (step.step) {
      case "send":
        void runStep(id, () => sendPriceQuotation(ctx, id, { date, note }), `Quotation ${no} sent.`)
        break
      case "counter":
        void runStep(
          id,
          () =>
            counterPriceQuotation(ctx, id, {
              counterDate: date,
              counterNote: note,
              counterReference: stepValuesState.reference.trim() || null,
              lines: prices.map((line) => ({ priceQuotationDetailId: line.id, counterPrice: line.price })),
            }),
          `The buyer's counter on ${no} is saved.`,
        )
        break
      case "offer":
        void runStep(
          id,
          () => addPriceQuotationRound(ctx, id, { offerDate: date, offerNote: note, lines: prices.map((line) => ({ priceQuotationDetailId: line.id, offerPrice: line.price })) }),
          `New offer on ${no} sent.`,
        )
        break
      case "accept":
        void runStep(
          id,
          () => acceptPriceQuotation(ctx, id, { date, note, lines: prices.map((line) => ({ id: line.id, agreedPrice: line.price })) }),
          `Quotation ${no} accepted.`,
        )
        break
      case "reject":
        void runStep(id, () => rejectPriceQuotation(ctx, id, { date, note }), `Quotation ${no} rejected.`)
        break
    }
  }

  // ---------- lines from the picked enquiry (a draft) ----------

  async function fillFromEnquiry() {
    const enquiryId = editor.values.enquiry?.value
    if (!enquiryId) return
    setConfirmTarget(null)
    try {
      const record = await fetchQuotationFromEnquiry(ctx, enquiryId)
      const filled = recordToFormValues(record)
      setEditorValues((current) => ({
        ...current,
        currency: current.currency ?? filled.currency,
        buyerReference: current.buyerReference || filled.buyerReference,
        lines: filled.lines,
      }))
      toast.success(`${filled.lines.length} line(s) filled from ${editor.values.enquiry?.label ?? "the enquiry"}.`)
    } catch (caught) {
      reportError(caught, "Unable to read the enquiry's lines.")
    }
  }

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: PriceQuotationRecord, action: PriceQuotationRowAction) => {
      if (action === "open") openEdit(record.id)
      else if (action === "createJob") createJob(record.id)
      else if (action === "reopen") {
        setStepError("")
        setConfirmTarget({ kind: "reopen", record })
      } else if (action === "delete") setTarget(record)
      else openStep(action, record.id)
    },
    [createJob, openEdit, openStep, setTarget],
  )

  const info = editor.info
  const editorRecord =
    editor.mode !== "create" && editor.id && info ? { id: editor.id, quotationNo: info.quotationNo, status: info.status, jobNos: info.jobNos } : null
  const steps = quotationSteps(editorRecord, access ?? NO_ACCESS)
  // A decided quotation (or a user without Update) is read only; a sent one keeps its header editable.
  const readOnly = editor.mode !== "create" && !steps.edit
  const editorActions: PriceQuotationActions =
    editorRecord && !editor.loading
      ? {
          onSend: steps.send ? () => openStep("send", editorRecord.id) : undefined,
          onCounter: steps.counter ? () => openStep("counter", editorRecord.id) : undefined,
          onOffer: steps.offer ? () => openStep("offer", editorRecord.id) : undefined,
          onAccept: steps.accept ? () => openStep("accept", editorRecord.id) : undefined,
          onReject: steps.reject ? () => openStep("reject", editorRecord.id) : undefined,
          onCreateJob: steps.createJob ? () => createJob(editorRecord.id) : undefined,
          onReopen: steps.reopen
            ? () => {
                setStepError("")
                setConfirmTarget({ kind: "reopen", record: editorRecord })
              }
            : undefined,
          onDelete: steps.delete
            ? () => removal.setTarget(list.records.find((record) => record.id === editorRecord.id) ?? (editorRecord as unknown as PriceQuotationRecord))
            : undefined,
          onTakeBackRound: steps.takeBackRound
            ? (round) => {
                setStepError("")
                setConfirmTarget({ kind: "takeBackRound", id: editorRecord.id, quotationNo: editorRecord.quotationNo, round })
              }
            : undefined,
          onTakeBackCounter: steps.takeBackCounter
            ? (round) => {
                setStepError("")
                setConfirmTarget({ kind: "takeBackCounter", id: editorRecord.id, quotationNo: editorRecord.quotationNo, round })
              }
            : undefined,
          onFillFromEnquiry: steps.send ? () => askFill() : undefined,
        }
      : editor.mode === "create"
        ? { onFillFromEnquiry: () => askFill() }
        : {}

  function askFill() {
    // Typed lines are replaced only after asking.
    if (editor.values.lines.some((line) => !isBlankLine(line))) setConfirmTarget({ kind: "fill" })
    else void fillFromEnquiry()
  }

  function confirmDialog() {
    if (!confirmTarget) return
    if (confirmTarget.kind === "fill") void fillFromEnquiry()
    else if (confirmTarget.kind === "reopen") {
      const { id, quotationNo } = confirmTarget.record
      void runStep(id, () => reopenPriceQuotation(ctx, id), `Quotation ${quotationNo ?? ""} reopened.`)
    } else if (confirmTarget.kind === "takeBackRound") {
      const { id, quotationNo, round } = confirmTarget
      void runStep(id, () => deletePriceQuotationRound(ctx, id, round.id ?? ""), `Round ${round.roundNo} of ${quotationNo} taken back.`)
    } else {
      const { id, quotationNo, round } = confirmTarget
      void runStep(id, () => clearPriceQuotationCounter(ctx, id, round.id ?? ""), `The buyer's counter on ${quotationNo} taken back.`)
    }
  }

  const confirmText = (() => {
    if (!confirmTarget) return { title: "", description: "", label: "", destructive: false }
    if (confirmTarget.kind === "fill")
      return {
        title: "Replace the lines",
        description: "এখনকার স্টাইল লাইনগুলো মুছে এনকোয়ারির লাইন বসানো হবে (প্রতি স্টাইলের সর্বশেষ কস্টিং Cost হিসেবে)। লেখা দাম হারিয়ে যাবে।",
        label: "Replace lines",
        destructive: true,
      }
    if (confirmTarget.kind === "reopen")
      return {
        title: `Reopen ${confirmTarget.record.quotationNo ?? "the quotation"}`,
        description:
          "কোটেশনটি আবার বায়ারের সাথে আলোচনায় ফিরবে (Sent বা Countered): সিদ্ধান্ত ও Agreed দাম মুছে যাবে। এর থেকে Job তৈরি হয়ে থাকলে আগে Job থেকে কোটেশন সরাতে হবে।",
        label: "Reopen",
        destructive: false,
      }
    if (confirmTarget.kind === "takeBackRound")
      return {
        title: `Take back round ${confirmTarget.round.roundNo}`,
        description:
          confirmTarget.round.roundNo === 1
            ? "Round 1 মুছে যাবে আর কোটেশন আবার Draft হবে (লাইন ও দাম বদলানো যাবে)।"
            : "শেষ অফারটি মুছে যাবে; আগের রাউন্ডের দামগুলো আবার Quoted হবে, আর বায়ারের সেই রাউন্ডের কাউন্টার আবার খোলা থাকবে।",
        label: "Take back",
        destructive: true,
      }
    return {
      title: `Take back the counter on round ${confirmTarget.round.roundNo}`,
      description: "বায়ারের এই কাউন্টার মুছে যাবে, আর কোটেশন আবার Sent হবে (বায়ারের জবাবের অপেক্ষায়)।",
      label: "Take back",
      destructive: true,
    }
  })()

  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising sales"
      title="Price Quotations"
      description="বায়ারকে দেওয়া দাম ও দর-কষাকষি: খসড়া কোটেশন Send করলে Round 1, বায়ারের কাউন্টারের পর New offer, শেষে Accept (Agreed দাম, এনকোয়ারি Won) বা Reject। গৃহীত কোটেশন থেকে Create job দিয়ে Job Entry খোলে।"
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
                  title="Recently deleted price quotation"
                  label={quotationLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActivePriceQuotationsSection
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
                title="Deleted Price Quotations"
                noun="price quotation"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <PriceQuotationFilters
                    idPrefix="filterDeletedQuotation-"
                    filters={deleted.filters}
                    loaders={loaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Quotation No"
                identity={(record) => ({ title: record.quotationNo ?? "", subtitle: [record.buyerName, record.styleNos].filter(Boolean).join(" · ") })}
                dateHeader="Quotation Date"
                date={(record) => formatDay(record.quotationDate)}
                amountHeader="Quoted"
                amount={(record) => moneyIn(record.currencyCode, record.quotedValue)}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <PriceQuotationFormDialog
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
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <NegotiationStepDialog
        spec={activeSpec}
        values={stepValuesState}
        working={stepWorking}
        error={stepError}
        onValuesChange={setStepValuesState}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={confirmStep}
      />

      <AppConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmText.title}
        description={[confirmText.description, stepError ? `(${stepError})` : ""].filter(Boolean).join(" ")}
        confirmLabel={confirmText.label}
        destructive={confirmText.destructive}
        working={stepWorking}
        onOpenChange={(open) => {
          if (!open) closeSteps()
        }}
        onConfirm={confirmDialog}
      />

      <PaymentDeleteDialogs
        noun="price quotation"
        deleteLabel={removal.target ? quotationLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? quotationLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে এর বায়ার, মুদ্রা, এনকোয়ারি, শর্ত, স্টাইল ও কস্টিং এখনো আছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
