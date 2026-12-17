// Where each part of the home page leads: the screens of lib/module-navigation.ts. A link shows only when its screen is in
// the user's menus (useHomeAccess's `canOpen`), so nobody is sent to a page they cannot open.

import {
  Activity,
  BadgeCheck,
  BadgeDollarSign,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileStack,
  FlaskConical,
  HandCoins,
  Landmark,
  MessageSquareText,
  Settings2,
  ShieldCheck,
  Ship,
  Shirt,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import type { ModuleNavigationItem } from "@/lib/module-navigation"

type ModuleKey = ModuleNavigationItem["key"]

export const MODULE_LOOK: Record<ModuleKey, { icon: LucideIcon; label: string; chip: string }> = {
  merchandising: {
    icon: Shirt,
    label: "Merchandising",
    chip: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20",
  },
  commercial: {
    icon: Landmark,
    label: "Commercial",
    chip: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  },
  quality: {
    icon: BadgeCheck,
    label: "Quality",
    chip: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  },
  "hr-payroll": {
    icon: Users,
    label: "HR & Payroll",
    chip: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/20",
  },
  "app-config": {
    icon: Settings2,
    label: "App Config",
    chip: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15",
  },
  iam: {
    icon: ShieldCheck,
    label: "IAM",
    chip: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
  },
}

/** The order modules are shown in: the order-to-ship flow first, the setup last. */
export const MODULE_ORDER: ModuleKey[] = ["merchandising", "commercial", "quality", "hr-payroll", "app-config", "iam"]

/** The module of an attention item or an audit event (the API's module names). */
export function moduleKeyOf(name?: string | null): ModuleKey | null {
  switch ((name ?? "").toUpperCase().replace(/[^A-Z]/g, "")) {
    case "MERCHANDISING":
      return "merchandising"
    case "COMMERCIAL":
      return "commercial"
    case "QUALITY":
      return "quality"
    case "HRPAYROLL":
      return "hr-payroll"
    case "APPCONFIG":
      return "app-config"
    case "IAM":
      return "iam"
    default:
      return null
  }
}

const MERCH = "/merchandising/production"

export const PAGE = {
  buyers: "/merchandising/masters/buyers",
  styles: "/merchandising/masters/styles",
  suppliers: "/app-config/data/suppliers",
  materials: "/app-config/data/materials",
  companies: "/app-config/core/company",
  exchangeRates: "/app-config/data/exchange-rates",
  employees: "/hr-payroll/employee",
  users: "/iam/identity/users",
  enquiries: `${MERCH}/orders/enquiries`,
  quotations: `${MERCH}/orders/quotations`,
  jobs: `${MERCH}/orders/purchase-order`,
  orderStatus: `${MERCH}/orders/status`,
  workOrders: `${MERCH}/orders/work-orders`,
  samples: `${MERCH}/orders/samples`,
  approvals: `${MERCH}/orders/approvals`,
  techPacks: `${MERCH}/orders/tech-packs`,
  shipments: `${MERCH}/orders/shipments`,
  tna: `${MERCH}/tna`,
  vendors: `${MERCH}/sourcing/vendors`,
  companyQuotations: `${MERCH}/sourcing/company-quotations`,
  merchDashboard: "/merchandising/dashboard",
  exportLcs: "/commercial/lc/export-lcs",
  backToBackLcs: "/commercial/lc/back-to-back-lcs",
  proformaInvoices: "/commercial/lc/proforma-invoices",
  commercialInvoices: "/commercial/lc/commercial-invoices",
  buyerReceipts: "/commercial/payments/buyer-receipts",
  supplierPayments: "/commercial/payments/supplier-payments",
  claims: "/commercial/payments/claims",
  inspections: "/quality/inspections",
  attendance: "/hr-payroll/attendance",
  leaveApplications: "/hr-payroll/leave?view=applications",
  leaveApprovals: "/hr-payroll/leave?view=approvals",
  payrollRuns: "/hr-payroll/payroll-runs",
  accessRequests: "/iam/access/organization-requests",
} as const

/** The overview's record counts (HomeCount.key). */
export const COUNT_LINKS: Record<string, { href: string; icon: LucideIcon }> = {
  buyers: { href: PAGE.buyers, icon: Users },
  styles: { href: PAGE.styles, icon: Shirt },
  suppliers: { href: PAGE.suppliers, icon: Landmark },
  materials: { href: PAGE.materials, icon: FileStack },
  companies: { href: PAGE.companies, icon: Settings2 },
  employees: { href: PAGE.employees, icon: UserRound },
  members: { href: PAGE.users, icon: ShieldCheck },
}

/** The pipeline's stages (HomeStage.key). */
export const STAGE_LINKS: Record<string, string> = {
  enquiries: PAGE.enquiries,
  quotations: PAGE.quotations,
  jobs: PAGE.jobs,
  samples: PAGE.samples,
  approvals: PAGE.approvals,
  techPacks: PAGE.techPacks,
  shipments: PAGE.shipments,
}

/** What needs doing (HomeAttentionItem.key, plus the TNA item the Merchandising Dashboard gives). */
export const ATTENTION_LINKS: Record<string, string> = {
  shipmentsOverdue: PAGE.shipments,
  shipmentsDue: PAGE.shipments,
  samplesOverdue: PAGE.samples,
  approvalsOverdue: PAGE.approvals,
  enquiriesOverdue: PAGE.enquiries,
  quotationsExpired: PAGE.quotations,
  exportLcExpiring: PAGE.exportLcs,
  invoicesDraft: PAGE.commercialInvoices,
  claimsOpen: PAGE.claims,
  inspectionsFailed: PAGE.inspections,
  workOrdersUnacknowledged: PAGE.workOrders,
  workOrdersDraft: PAGE.workOrders,
  companyQuotationsOverdue: PAGE.companyQuotations,
  certificatesExpired: PAGE.vendors,
  certificatesExpiring: PAGE.vendors,
  leavePending: PAGE.leaveApprovals,
  payrollReview: PAGE.payrollRuns,
  payrollLock: PAGE.payrollRuns,
  payrollFailed: PAGE.payrollRuns,
  accessRequests: PAGE.accessRequests,
  tnaOverdue: PAGE.merchDashboard,
}

export type QuickAction = { label: string; hint: string; href: string; icon: LucideIcon; module: ModuleKey }

/** The jobs people start from the home page, in the order-to-ship flow; only the ones whose screen the user has. */
export const QUICK_ACTIONS: QuickAction[] = [
  { label: "Buyer enquiry", hint: "Log a buyer's request", href: PAGE.enquiries, icon: MessageSquareText, module: "merchandising" },
  { label: "Price quotation", hint: "Quote and negotiate", href: PAGE.quotations, icon: BadgeDollarSign, module: "merchandising" },
  { label: "Job entry", hint: "Enter an order and its POs", href: PAGE.jobs, icon: ClipboardList, module: "merchandising" },
  { label: "Sample", hint: "Send samples for approval", href: PAGE.samples, icon: FlaskConical, module: "merchandising" },
  { label: "Work order", hint: "Order from a supplier", href: PAGE.workOrders, icon: FileStack, module: "merchandising" },
  { label: "TNA", hint: "Track time and action", href: PAGE.tna, icon: CalendarClock, module: "merchandising" },
  { label: "Order status", hint: "Follow production", href: PAGE.orderStatus, icon: Activity, module: "merchandising" },
  { label: "Shipment", hint: "Plan and book a shipment", href: PAGE.shipments, icon: Ship, module: "merchandising" },
  { label: "Inspection", hint: "Inline, mid or final", href: PAGE.inspections, icon: ClipboardCheck, module: "quality" },
  { label: "Export L/C", hint: "Open and amend L/Cs", href: PAGE.exportLcs, icon: FileCheck2, module: "commercial" },
  { label: "Buyer receipt", hint: "Record money received", href: PAGE.buyerReceipts, icon: HandCoins, module: "commercial" },
  { label: "Attendance", hint: "Punches and days", href: PAGE.attendance, icon: CalendarCheck, module: "hr-payroll" },
  { label: "Apply for leave", hint: "Your leave applications", href: PAGE.leaveApplications, icon: CalendarPlus, module: "hr-payroll" },
  { label: "Payroll", hint: "Calculate, review, lock", href: PAGE.payrollRuns, icon: Wallet, module: "hr-payroll" },
]
