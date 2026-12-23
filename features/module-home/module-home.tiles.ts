// The tiles of the Commercial and Quality home pages: counts from the screens' own O2S lists and filters, each opening
// its screen. A tile shows only to a user who sees that screen in the sidebar.

import {
  BadgeCheck,
  Container,
  Percent,
  Ship,
  Banknote,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileText,
  HandCoins,
  Landmark,
  Receipt,
  ShieldAlert,
  XCircle,
} from "lucide-react"

import type { ModuleHeroQuickAction } from "@/components/module-hero"

import type { HomeTile } from "./module-home"

const MERCH = "/merchandising"

/** The first day of this month (the device's), yyyy-MM-dd: "this month" filters are from it, half-open. */
function monthStart() {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, "0")
  return `${today.getFullYear()}-${month}-01`
}

export const COMMERCIAL_TILES: HomeTile[] = [
  {
    key: "export-lc",
    headline: true,
    label: "Export LCs",
    href: "/commercial/lc/export-lcs",
    icon: FileCheck2,
    main: { label: "open", path: `${MERCH}/export-lc/paginated-list`, query: { status: "OPEN" } },
    secondary: { label: "draft", path: `${MERCH}/export-lc/paginated-list`, query: { status: "DRAFT" } },
  },
  {
    key: "back-to-back-lc",
    label: "Back to Back LCs",
    href: "/commercial/lc/back-to-back-lcs",
    icon: Landmark,
    main: { label: "opened", path: `${MERCH}/back-to-back-lc/paginated-list`, query: { status: "OPENED" } },
    secondary: { label: "draft (waiting for the bank)", path: `${MERCH}/back-to-back-lc/paginated-list`, query: { status: "DRAFT" } },
  },
  {
    key: "commercial-invoice",
    headline: true,
    label: "Commercial Invoices",
    href: "/commercial/lc/commercial-invoices",
    icon: Receipt,
    tone: "amber",
    main: { label: "outstanding", path: `${MERCH}/commercial-invoice/paginated-list`, query: { outstandingOnly: true } },
    secondary: { label: "draft", path: `${MERCH}/commercial-invoice/paginated-list`, query: { status: "DRAFT" } },
  },
  {
    key: "proforma-invoice",
    label: "Proforma Invoices",
    href: "/commercial/lc/proforma-invoices",
    icon: FileText,
    main: { label: "not on a back-to-back L/C", path: `${MERCH}/proforma-invoice/paginated-list`, query: { onBackToBackLc: false } },
    secondary: { label: "in all", path: `${MERCH}/proforma-invoice/paginated-list` },
  },
  {
    key: "buyer-receipt",
    headline: true,
    label: "Buyer Receipts",
    href: "/commercial/payments/buyer-receipts",
    icon: HandCoins,
    tone: "emerald",
    main: { label: "this month", path: `${MERCH}/buyer-receipt/paginated-list`, query: () => ({ fromReceiptDate: monthStart() }) },
    secondary: { label: "in all", path: `${MERCH}/buyer-receipt/paginated-list` },
  },
  {
    key: "supplier-payment",
    label: "Supplier Payments",
    href: "/commercial/payments/supplier-payments",
    icon: Banknote,
    main: { label: "this month", path: `${MERCH}/supplier-payment/paginated-list`, query: () => ({ fromPaymentDate: monthStart() }) },
    secondary: { label: "in all", path: `${MERCH}/supplier-payment/paginated-list` },
  },
  {
    key: "claim-open",
    headline: true,
    label: "Claims",
    href: "/commercial/payments/claims",
    icon: ShieldAlert,
    tone: "amber",
    main: { label: "awaiting a decision", path: `${MERCH}/claim/paginated-list`, query: { status: "OPEN" } },
    secondary: { label: "agreed with a balance left", path: `${MERCH}/claim/paginated-list`, query: { outstandingOnly: true } },
  },
  {
    key: "bank",
    label: "Banks",
    href: "/commercial/masters/banks",
    icon: Landmark,
    main: { label: "banks", path: `${MERCH}/bank/paginated-list` },
  },
]

const INSPECTION_LIST = `${MERCH}/quality-inspection/paginated-list`

export const QUALITY_TILES: HomeTile[] = [
  {
    key: "inspection-draft",
    headline: true,
    label: "Draft inspections",
    href: "/quality/inspections",
    icon: ClipboardList,
    tone: "amber",
    main: { label: "not completed", path: INSPECTION_LIST, query: { status: "DRAFT" } },
  },
  {
    key: "inspection-month",
    headline: true,
    label: "Inspections this month",
    href: "/quality/inspections",
    icon: ClipboardCheck,
    main: { label: "this month", path: INSPECTION_LIST, query: () => ({ fromInspectionDate: monthStart() }) },
    secondary: { label: "in all", path: INSPECTION_LIST },
  },
  {
    key: "inspection-passed",
    headline: true,
    label: "Passed this month",
    href: "/quality/inspections",
    icon: BadgeCheck,
    tone: "emerald",
    main: { label: "passed", path: INSPECTION_LIST, query: () => ({ status: "COMPLETED", result: "PASS", fromInspectionDate: monthStart() }) },
  },
  {
    key: "inspection-failed",
    headline: true,
    label: "Failed this month",
    href: "/quality/inspections",
    icon: XCircle,
    tone: "rose",
    main: { label: "failed", path: INSPECTION_LIST, query: () => ({ status: "COMPLETED", result: "FAIL", fromInspectionDate: monthStart() }) },
    secondary: { label: "failed in all", path: INSPECTION_LIST, query: { status: "COMPLETED", result: "FAIL" } },
  },
]

/** The hero's quick actions (each only when the user sees its page in the sidebar). */
export const COMMERCIAL_ACTIONS: ModuleHeroQuickAction[] = [
  { label: "Export LCs", hint: "Open & amend", href: "/commercial/lc/export-lcs", icon: FileCheck2 },
  { label: "Proforma invoices", hint: "Supplier PIs", href: "/commercial/lc/proforma-invoices", icon: FileText },
  { label: "Back to back LCs", hint: "Against export LCs", href: "/commercial/lc/back-to-back-lcs", icon: Landmark },
  { label: "Commercial invoices", hint: "Issue & export", href: "/commercial/lc/commercial-invoices", icon: Receipt },
  { label: "Buyer receipts", hint: "Money received", href: "/commercial/payments/buyer-receipts", icon: HandCoins },
  { label: "Supplier payments", hint: "Money paid", href: "/commercial/payments/supplier-payments", icon: Banknote },
  { label: "Commission", hint: "Statement", href: "/commercial/payments/commission-statement", icon: Percent },
  { label: "Claims", hint: "Buyer claims", href: "/commercial/payments/claims", icon: ShieldAlert },
]

export const QUALITY_ACTIONS: ModuleHeroQuickAction[] = [
  { label: "Inspections", hint: "Inline, mid & final", href: "/quality/inspections", icon: ClipboardCheck },
  { label: "Shipments", hint: "Final inspection status", href: "/merchandising/production/orders/shipments", icon: Ship },
  { label: "Packing lists", hint: "Cartons & weights", href: "/merchandising/production/orders/packing-lists", icon: Container },
  { label: "Claims", hint: "Quality claims", href: "/commercial/payments/claims", icon: ShieldAlert },
]
