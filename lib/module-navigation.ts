export type ModuleLeafItem = {
  label: string
  href: string
  description?: string
  permissionMenuName?: string
  /** Shown to the selected organization's admins whatever their menu grants (the IAM screens they manage). */
  organizationAdmins?: boolean
}

export type ModuleNavItem = ModuleLeafItem & {
  children?: ModuleNavItem[]
}

export type ModuleGroup = {
  label: string
  description?: string
  items: ModuleNavItem[]
}

export type ModuleNavigationItem = {
  key: "app-config" | "hr-payroll" | "merchandising" | "commercial" | "quality" | "iam"
  label: string
  href: string
  description: string
  groups: ModuleGroup[]
}

export type NavigationPermissionRecord = {
  canView: boolean
  menu?: {
    menuName?: string | null
    moduleEntry?: {
      moduleName?: string | null
    } | null
  } | null
}

export const MODULE_NAVIGATION: ModuleNavigationItem[] = [
  {
    key: "app-config",
    label: "App Config",
    href: "/app-config",
    description: "Global configuration, identity settings, and platform setup.",
    groups: [
      {
        label: "Core",
        description: "Primary application controls.",
        items: [
          // {
          //   label: "General settings",
          //   href: "/app-config/core/general",
          //   description: "Organization name, locale, and default system rules.",
          //   children: [
          //     {
          //       label: "Organization profile",
          //       href: "/app-config/core/general/organization-profile",
          //     },
          //     {
          //       label: "Locale defaults",
          //       href: "/app-config/core/general/locale-defaults",
          //     },
          //     {
          //       label: "Fiscal calendar",
          //       href: "/app-config/core/general/fiscal-calendar",
          //     },
          //   ],
          // },
          {
            label: "Company Setup",
            href: "/app-config/core/company",
            description: "Create and manage company records.",
            permissionMenuName: "Company Setup",
          },
          {
            label: "Module",
            href: "/app-config/core/module-entry",
            description: "Create and manage application module entries.",
          },
          {
            label: "Menu",
            href: "/app-config/core/menu",
            description:
              "Create and manage organization-specific menu entries.",
          },
        ],
      },
      {
        label: "Data",
        description: "Reference data for the platform.",
        items: [
          {
            label: "Country Setup",
            href: "/app-config/data/countries",
            permissionMenuName: "Country Setup",
          },
          {
            label: "Currency Setup",
            href: "/app-config/data/currencies",
            permissionMenuName: "Currency Setup",
          },
          {
            label: "Exchange Rates",
            href: "/app-config/data/exchange-rates",
            permissionMenuName: "Exchange Rates",
          },
          {
            label: "Unit Setup",
            href: "/app-config/data/units",
            permissionMenuName: "Unit Setup",
          },
          {
            label: "Supplier Entry",
            href: "/app-config/data/suppliers",
            permissionMenuName: "Supplier Entry",
          },
          {
            label: "Material Group Entry",
            href: "/app-config/data/material-groups",
            permissionMenuName: "Material Group Entry",
          },
          {
            label: "Material Entry",
            href: "/app-config/data/materials",
            permissionMenuName: "Material Entry",
          },
        ],
      },
      // {
      //   label: "Integrations",
      //   description: "External services and delivery channels.",
      //   items: [
      //     {
      //       label: "Email",
      //       href: "/app-config/integrations/email",
      //       children: [
      //         { label: "SMTP", href: "/app-config/integrations/email/smtp" },
      //         { label: "Templates", href: "/app-config/integrations/email/templates" },
      //       ],
      //     },
      //     {
      //       label: "Storage",
      //       href: "/app-config/integrations/storage",
      //       children: [
      //         { label: "Uploads", href: "/app-config/integrations/storage/uploads" },
      //         { label: "Media", href: "/app-config/integrations/storage/media" },
      //       ],
      //     },
      //     {
      //       label: "Dummy settings",
      //       href: "/app-config/integrations/dummy-settings",
      //       description: "Temporary placeholder submenu for layout testing.",
      //       children: [
      //         {
      //           label: "Dummy child A",
      //           href: "/app-config/integrations/dummy-settings/dummy-child-a",
      //         },
      //         {
      //           label: "Dummy child B",
      //           href: "/app-config/integrations/dummy-settings/dummy-child-b",
      //         },
      //       ],
      //     },
      //   ],
      // },
    ],
  },
  {
    key: "merchandising",
    label: "Merchandising",
    href: "/merchandising",
    description: "Product planning, sourcing, and production operations.",
    groups: [
      {
        label: "Masters",
        description: "Foundational product attributes.",
        items: [
          {
            label: "Core",
            href: "",
            children: [
              {
                label: "Buyer Setup",
                href: "/merchandising/masters/buyers",
                permissionMenuName: "Buyer Setup",
              },
              {
                label: "Merchandiser Teams",
                href: "/merchandising/masters/merchandiser-teams",
                // The page and its API check the O2S menu "Merchandiser Team" (MerchandiserTeamEndpoints.menuName).
                permissionMenuName: "Merchandiser Team",
              },
              {
                label: "Brand Setup",
                href: "/merchandising/masters/brands",
                permissionMenuName: "Brand Setup",
              },
              {
                label: "Buyer Department Setup",
                href: "/merchandising/masters/buyer-departments",
                permissionMenuName: "Buyer Department Setup",
              },
              {
                label: "Season Setup",
                href: "/merchandising/masters/seasons",
                permissionMenuName: "Season Setup",
              },
              {
                label: "Style Setup",
                href: "/merchandising/masters/styles",
                permissionMenuName: "Style Setup",
              },
              {
                label: "GMT Cost Scope Setup",
                href: "/merchandising/masters/gmt-cost-scopes",
                permissionMenuName: "GMT Cost Scope Setup",
              },
              {
                label: "GMT Part Setup",
                href: "/merchandising/masters/gmt-parts",
                permissionMenuName: "GMT Part Setup",
              },
              {
                label: "Fabric Source Setup",
                href: "/merchandising/masters/fabric-sources",
                permissionMenuName: "Fabric Source Setup",
              },
              {
                label: "Special Treatment Setup",
                href: "/merchandising/masters/special-treatments",
                permissionMenuName: "Special Treatment Setup",
              },
              {
                label: "Delivery Term Setup",
                href: "/merchandising/masters/delivery-terms",
                permissionMenuName: "Delivery Term Setup",
              },
              {
                label: "Sample Type Setup",
                href: "/merchandising/masters/sample-types",
                permissionMenuName: "Sample Type Setup",
              },
              {
                label: "Ship Mode Setup",
                href: "/merchandising/masters/ship-modes",
                permissionMenuName: "Ship Mode Setup",
              },
              {
                label: "Port of Loading Setup",
                href: "/merchandising/masters/ports-of-loading",
                permissionMenuName: "Port of Loading Setup",
              },
              {
                label: "Port of Discharge Setup",
                href: "/merchandising/masters/ports-of-discharge",
                permissionMenuName: "Port of Discharge Setup",
              },
              {
                label: "Forwarder Setup",
                href: "/merchandising/masters/forwarders",
                permissionMenuName: "Forwarder Setup",
              },
              {
                label: "Payment Term Setup",
                href: "/merchandising/masters/payment-terms",
                permissionMenuName: "Payment Term Setup",
              },
              {
                label: "Technical Sheet Entry",
                href: "/merchandising/masters/technical-sheets",
                permissionMenuName: "Technical Sheet Entry",
              },
              {
                label: "Color Setup",
                href: "/merchandising/masters/colors",
                permissionMenuName: "Color Setup",
              },
              {
                label: "Size Setup",
                href: "/merchandising/masters/sizes",
                permissionMenuName: "Size Setup",
              },
              {
                label: "Embellishment",
                href: "/merchandising/masters/embellishments",
                permissionMenuName: "Embellishment",
              },
            ],
          },
        ],
      },

      // {
      //   label: "Sourcing",
      //   description: "Buyers, styles, and costing.",
      //   items: [
      //     {
      //       label: "Buyers",
      //       href: "/merchandising/sourcing/buyers",
      //       children: [
      //         { label: "Contacts", href: "/merchandising/sourcing/buyers/contacts" },
      //         { label: "Regions", href: "/merchandising/sourcing/buyers/regions" },
      //       ],
      //     },
      //     {
      //       label: "Styles",
      //       href: "/merchandising/sourcing/styles",
      //       children: [
      //         { label: "Tech packs", href: "/merchandising/sourcing/styles/tech-packs" },
      //         { label: "Samples", href: "/merchandising/sourcing/styles/samples" },
      //       ],
      //     },
      //     {
      //       label: "Cost sheets",
      //       href: "/merchandising/sourcing/cost-sheets",
      //       children: [
      //         { label: "BOM", href: "/merchandising/sourcing/cost-sheets/bom" },
      //         { label: "Pricing", href: "/merchandising/sourcing/cost-sheets/pricing" },
      //       ],
      //     },
      //   ],
      // },
      {
        label: "Production",
        description: "Orders, tracking, and execution.",
        items: [
          {
            label: "Enquiries & Quotations",
            href: "/merchandising/production/enquiries-quotations",
            children: [
              {
                label: "Buyer Enquiries",
                href: "/merchandising/production/orders/enquiries",
                // The page and its API check the O2S menu "Buyer Enquiry" (BuyerEnquiryEndpoints.menuName).
                permissionMenuName: "Buyer Enquiry",
              },
              {
                label: "Price Quotations",
                href: "/merchandising/production/orders/quotations",
                // The page and its API check the O2S menu "Price Quotation" (PriceQuotationEndpoints.menuName).
                permissionMenuName: "Price Quotation",
              },
            ],
          },
          {
            label: "Sourcing",
            href: "/merchandising/production/sourcing",
            children: [
              {
                label: "Vendor Profiles",
                href: "/merchandising/production/sourcing/vendors",
                // The page and its API check the O2S menu "Vendor Profile" (VendorProfileEndpoints.menuName).
                permissionMenuName: "Vendor Profile",
              },
              {
                label: "Company Quotations",
                href: "/merchandising/production/sourcing/company-quotations",
                // The page and its API check the O2S menu "Company Quotation" (CompanyQuotationEndpoints.menuName).
                permissionMenuName: "Company Quotation",
              },
            ],
          },
          {
            label: "Costing & Budget",
            href: "/merchandising/production/costing-budget",
            children: [
              {
                label: "GMT Costing",
                href: "/merchandising/production/costing-budget/gmt-costing",
                permissionMenuName: "GMT Costing",
              },
              {
                label: "Booking",
                href: "/merchandising/production/costing-budget/booking",
                permissionMenuName: "Booking",
              },
              {
                label: "GMT Budget",
                href: "/merchandising/production/costing-budget/gmt-budget",
                permissionMenuName: "GMT Budget",
              },
            ],
          },
          {
            label: "Orders",
            href: "/merchandising/production/orders",
            children: [
              {
                label: "Job Entry",
                href: "/merchandising/production/orders/purchase-order",
                permissionMenuName: "Job Entry",
              },
              {
                label: "Order Placement",
                href: "/merchandising/production/orders/order-placement",
                permissionMenuName: "Order Placement",
              },
              {
                label: "Work Orders",
                href: "/merchandising/production/orders/work-orders",
                // The page and its API check the O2S menu "Work Order" (WorkOrderEndpoints.menuName).
                permissionMenuName: "Work Order",
              },
              {
                label: "Status",
                href: "/merchandising/production/orders/status",
                // The page and its API check the O2S menu "Order Status" (OrderStatusEndpoints.menuName).
                permissionMenuName: "Order Status",
              },
            ],
          },
          {
            label: "Samples & Approvals",
            href: "/merchandising/production/samples-approvals",
            children: [
              {
                label: "Tech Packs",
                href: "/merchandising/production/orders/tech-packs",
                // The page and its API check the O2S menu "Tech Pack" (TechPackEndpoints.menuName).
                permissionMenuName: "Tech Pack",
              },
              {
                label: "Sample Management",
                href: "/merchandising/production/orders/samples",
                permissionMenuName: "Sample Management",
              },
              {
                label: "Approvals",
                href: "/merchandising/production/orders/approvals",
                permissionMenuName: "Approvals",
              },
            ],
          },
          {
            label: "Shipping",
            href: "/merchandising/production/shipping",
            children: [
              {
                label: "Shipments",
                href: "/merchandising/production/orders/shipments",
                // The page and its API check the O2S menu "Shipment" (ShipmentEndpoints.menuName).
                permissionMenuName: "Shipment",
              },
              {
                label: "Packing Lists",
                href: "/merchandising/production/orders/packing-lists",
                // The page and its API check the O2S menu "Packing List" (PackingListEndpoints.menuName).
                permissionMenuName: "Packing List",
              },
            ],
          },
          {
            label: "TNA",
            href: "/merchandising/production/tna",
            // The page and its API check the O2S menu "TNA" (TnaEndpoints.menuName), not "TNA Task".
            permissionMenuName: "TNA",
          },
          //     {
          //       label: "Dummy merchandising",
          //       href: "/merchandising/production/dummy-merchandising",
          //       description: "Temporary placeholder submenu for menu depth testing.",
          //       children: [
          //         {
          //           label: "Dummy child A",
          //           href: "/merchandising/production/dummy-merchandising/dummy-child-a",
          //         },
          //         {
          //           label: "Dummy child B",
          //           href: "/merchandising/production/dummy-merchandising/dummy-child-b",
          //         },
          //       ],
          //     },
        ],
      },
      {
        label: "Monitoring",
        description: "Operational history and accountability.",
        items: [
          {
            label: "Dashboard",
            href: "/merchandising/dashboard",
            description: "Order book, shipments pending, TNA delays, samples and company capacity.",
            // The page and its API check the O2S menu "Merchandising Dashboard" (MerchandisingDashboardEndpoints.menuName).
            permissionMenuName: "Merchandising Dashboard",
          },
          {
            label: "Audit Log",
            href: "/merchandising/audit-log",
            description: "Review merchandising activity for this organization.",
            permissionMenuName: "Merchandising Audit Log",
          },
        ],
      },
    ],
  },
  {
    key: "commercial",
    label: "Commercial",
    href: "/commercial",
    description: "Export L/Cs, invoices, payments, commission and buyer claims.",
    groups: [
      {
        label: "L/C & Invoices",
        description: "Export and back-to-back L/Cs, proforma and commercial invoices.",
        items: [
          {
            label: "Export LCs",
            href: "/commercial/lc/export-lcs",
            // The page and its API check the O2S menu "Export LC" (ExportLcEndpoints.menuName).
            permissionMenuName: "Export LC",
          },
          {
            label: "Proforma Invoices",
            href: "/commercial/lc/proforma-invoices",
            // The page and its API check the O2S menu "Proforma Invoice" (ProformaInvoiceEndpoints.menuName).
            permissionMenuName: "Proforma Invoice",
          },
          {
            label: "Back to Back LCs",
            href: "/commercial/lc/back-to-back-lcs",
            // The page and its API check the O2S menu "Back to Back LC" (BackToBackLcEndpoints.menuName).
            permissionMenuName: "Back to Back LC",
          },
          {
            label: "Commercial Invoices",
            href: "/commercial/lc/commercial-invoices",
            // The page and its API check the O2S menu "Commercial Invoice" (CommercialInvoiceEndpoints.menuName).
            permissionMenuName: "Commercial Invoice",
          },
        ],
      },
      {
        label: "Payments",
        description: "Money in from buyers, out to suppliers, commission and claims.",
        items: [
          {
            label: "Buyer Receipts",
            href: "/commercial/payments/buyer-receipts",
            permissionMenuName: "Buyer Receipt",
          },
          {
            label: "Supplier Payments",
            href: "/commercial/payments/supplier-payments",
            permissionMenuName: "Supplier Payment",
          },
          {
            label: "Commission Statement",
            href: "/commercial/payments/commission-statement",
            // The statement and the receipts both check the O2S menu "Commission" (CommissionEndpoints.menuName).
            permissionMenuName: "Commission",
          },
          {
            label: "Commission Receipts",
            href: "/commercial/payments/commission-receipts",
            permissionMenuName: "Commission",
          },
          {
            label: "Claims",
            href: "/commercial/payments/claims",
            // The page and its API check the O2S menu "Claim" (ClaimEndpoints.menuName).
            permissionMenuName: "Claim",
          },
        ],
      },
      {
        label: "Masters",
        description: "The banks the L/Cs, invoices and payments pick.",
        items: [
          {
            label: "Banks",
            href: "/commercial/masters/banks",
            // The page and its API check the O2S menu "Bank" (BankEndpoints.menuName).
            permissionMenuName: "Bank",
          },
        ],
      },
    ],
  },
  {
    key: "quality",
    label: "Quality",
    href: "/quality",
    description: "Inline, mid-line and final inspections of the company's goods.",
    groups: [
      {
        label: "Inspections",
        description: "AQL inspections and their results.",
        items: [
          {
            label: "Quality Inspections",
            href: "/quality/inspections",
            // The page and its API check the O2S menu "Quality Inspection" (QualityInspectionEndpoints.menuName).
            permissionMenuName: "Quality Inspection",
          },
        ],
      },
    ],
  },
  {
    key: "hr-payroll",
    label: "Hr-Payroll",
    href: "/hr-payroll",
    description:
      "Employee records, organizational setup, and payroll operations.",
    groups: [
      {
        label: "Masters",
        description: "Foundation records for HR and payroll workflows.",
        items: [
          {
            label: "Core",
            href: "/hr-payroll/core",
            children: [
              {
                label: "Designation Setup",
                href: "/hr-payroll/core/designation",
                permissionMenuName: "Designation Setup",
              },
              {
                label: "Department Setup",
                href: "/hr-payroll/core/department",
                permissionMenuName: "Department Setup",
              },
              {
                label: "Employment Type Setup",
                href: "/hr-payroll/core/employment-type",
                permissionMenuName: "Employment Type Setup",
              },
              {
                label: "Grade Setup",
                href: "/hr-payroll/core/grade",
                permissionMenuName: "Grade Setup",
              },
              {
                label: "Pay Group Setup",
                href: "/hr-payroll/core/pay-group",
                permissionMenuName: "Pay Group Setup",
              },
              {
                label: "Work Location Setup",
                href: "/hr-payroll/core/work-location",
                permissionMenuName: "Work Location Setup",
              },
              {
                label: "Holiday Calendar Setup",
                href: "/hr-payroll/core/holiday-calendar",
                permissionMenuName: "Holiday Calendar Setup",
              },
              {
                label: "Salary Component Setup",
                href: "/hr-payroll/core/salary-component",
                permissionMenuName: "Salary Component Setup",
              },
              {
                label: "Separation Reason Setup",
                href: "/hr-payroll/core/separation-reason",
                permissionMenuName: "Separation Reason Setup",
              },
              {
                label: "HR Settings",
                href: "/hr-payroll/core/hr-settings",
                permissionMenuName: "HR Settings",
              },
            ],
          },
          {
            label: "Employee",
            href: "/hr-payroll/employee",
            description: "Manage employee master data and workforce records.",
            permissionMenuName: "Employee Setup",
          },
          {
            label: "Pay Group Assignment",
            href: "/hr-payroll/pay-group-assignment",
            description: "Put employees in a pay group by date, one by one or in bulk.",
            permissionMenuName: "Pay Group Assignment",
          },
          {
            label: "Salary Structure",
            href: "/hr-payroll/salary-structure",
            description: "Configure versioned salary structures and their formulas.",
            permissionMenuName: "Salary Structure",
          },
          {
            label: "Salary Assignment",
            href: "/hr-payroll/salary-assignment",
            description: "Assign salary structures and base pay to employees by date.",
            permissionMenuName: "Salary Assignment",
          },
          {
            label: "Shift Setup",
            href: "/hr-payroll/shifts",
            description: "Configure employee working hours and shift rules.",
            permissionMenuName: "Shift Setup",
          },
          {
            label: "Roster Management",
            href: "/hr-payroll/rosters",
            description: "Assign effective-dated shifts to employees.",
            permissionMenuName: "Roster Management",
          },
          {
            label: "Attendance Management",
            href: "/hr-payroll/attendance",
            description:
              "Manage punches, attendance, corrections, and overtime.",
            permissionMenuName: "Attendance Management",
          },
          {
            label: "Leave",
            href: "/hr-payroll/leave",
            description: "End-to-end employee leave management.",
            permissionMenuName: "Leave Management",
            children: [
              {
                label: "Dashboard",
                href: "/hr-payroll/leave?view=dashboard",
                permissionMenuName: "Leave Management",
              },
              {
                label: "My Applications",
                href: "/hr-payroll/leave?view=applications",
                permissionMenuName: "Leave Management",
              },
              {
                label: "My Leave Balance",
                href: "/hr-payroll/leave?view=balance",
                permissionMenuName: "Leave Management",
              },
              {
                label: "Approval Inbox",
                href: "/hr-payroll/leave?view=approvals",
                permissionMenuName: "Leave Management",
              },
              {
                label: "Team Leave Calendar",
                href: "/hr-payroll/leave?view=calendar",
                permissionMenuName: "Leave Management",
              },
              {
                label: "Leave Administration",
                href: "/hr-payroll/leave?view=administration",
                permissionMenuName: "Leave Management",
              },
              {
                label: "Leave Reports",
                href: "/hr-payroll/reports",
                permissionMenuName: "HR Reports",
              },
              {
                label: "Leave Types",
                href: "/hr-payroll/leave/leave-type",
                permissionMenuName: "Leave Type Setup",
              },
              {
                label: "Leave Policies",
                href: "/hr-payroll/leave/policies",
                permissionMenuName: "Leave Management",
              },
              {
                label: "Policy Assignments",
                href: "/hr-payroll/leave/policy-assignments",
                permissionMenuName: "Leave Management",
              },
              {
                label: "Approval Workflows",
                href: "/hr-payroll/leave/workflows",
                permissionMenuName: "Leave Management",
              },
              {
                label: "Workflow Assignments",
                href: "/hr-payroll/leave/workflow-assignments",
                permissionMenuName: "Leave Management",
              },
            ],
          },
          {
            label: "Loan Management",
            href: "/hr-payroll/loans",
            description: "Manage employee loans and payroll deductions.",
            permissionMenuName: "Loan Management",
          },
          {
            label: "Statutory Rules",
            href: "/hr-payroll/statutory-rules",
            description: "Review effective-dated payroll policy packs.",
            permissionMenuName: "Statutory Rules",
          },
          {
            label: "Payroll Processing",
            href: "/hr-payroll/payroll-runs",
            description: "Calculate, review, approve, and lock payroll runs.",
            permissionMenuName: "Payroll Processing",
          },
          {
            label: "HR Reports",
            href: "/hr-payroll/reports",
            description: "Preview and export HR and payroll reports.",
            permissionMenuName: "HR Reports",
          },
          {
            label: "HR Imports",
            href: "/hr-payroll/imports",
            description: "Queue bulk HR opening and migration imports.",
            permissionMenuName: "HR Imports",
          },
          {
            label: "HR Audit Log",
            href: "/hr-payroll/audit-log",
            description: "Review recent HR activity and scheduled job runs.",
            permissionMenuName: "HR Audit Log",
          },
        ],
      },
    ],
  },
  {
    key: "iam",
    label: "IAM",
    href: "/iam",
    description: "Users, roles, permissions, and account security.",
    groups: [
      {
        label: "Identity",
        description: "People and team records.",
        items: [
          {
            label: "Organization Access",
            href: "/iam/identity/users",
            children: [
              { label: "Accounts", href: "/iam/identity/users/accounts" },
              { label: "Profiles", href: "/iam/identity/users/profiles" },
            ],
          },
          {
            label: "User Setup",
            href: "/iam/identity/user-setup",
            organizationAdmins: true,
            permissionMenuName: "User Setup",
            description: "Create logins with a one-time password and manage the organization's users.",
          },
          {
            label: "Teams",
            href: "/iam/identity/teams",
            children: [
              { label: "Members", href: "/iam/identity/teams/members" },
              { label: "Invites", href: "/iam/identity/teams/invites" },
            ],
          },
        ],
      },
      {
        label: "Access",
        description: "Authorization and policy controls.",
        items: [
          {
            label: "Roles",
            href: "/iam/access/roles",
            children: [
              { label: "Role matrix", href: "/iam/access/roles/matrix" },
              { label: "Defaults", href: "/iam/access/roles/defaults" },
            ],
          },
          {
            label: "Permissions",
            href: "/iam/access/permissions",
            children: [
              { label: "Policies", href: "/iam/access/permissions/policies" },
              { label: "Rules", href: "/iam/access/permissions/rules" },
            ],
          },
          {
            label: "User menu access",
            href: "/iam/access/menu-permissions",
            organizationAdmins: true,
            description:
              "Grant view, create, update, and delete menu access to users.",
          },
          {
            label: "User Company Permission",
            href: "/iam/access/user-company-permissions",
            organizationAdmins: true,
            permissionMenuName: "User Company Permission",
            description: "Choose which companies each user may work with.",
          },
          {
            label: "Approval Setup",
            href: "/iam/access/approval-setup",
            organizationAdmins: true,
            permissionMenuName: "Approval Setup",
            description: "Choose who approves each kind of document, level by level.",
          },
          {
            label: "Page access requests",
            href: "/iam/access/page-requests",
            organizationAdmins: true,
            description: "Approve or reject what members asked for with Request access on a page.",
          },
          {
            label: "Access requests",
            href: "/iam/access/organization-requests",
            organizationAdmins: true,
            description:
              "Review membership requests and assign users to organizations.",
          },
        ],
      },
      {
        label: "Security",
        description: "Sessions and audit history.",
        items: [
          {
            label: "Sessions",
            href: "/iam/security/sessions",
            children: [
              {
                label: "Active sessions",
                href: "/iam/security/sessions/active",
              },
              { label: "Devices", href: "/iam/security/sessions/devices" },
            ],
          },
          {
            label: "Audit logs",
            href: "/iam/security/audit-logs",
            children: [
              {
                label: "Events",
                href: "/iam/security/audit-logs/events",
                permissionMenuName: "IAM Audit Log",
                organizationAdmins: true,
              },
              { label: "Exports", href: "/iam/security/audit-logs/exports" },
            ],
          },
          {
            label: "Assistant Questions",
            href: "/iam/security/assistant-questions",
            organizationAdmins: true,
            description: "See what the users ask the help assistant, and which questions it could not answer.",
          },
          {
            // No permissionMenuName and no children: shown to global admins only (the API checks the admin role too).
            label: "Test Push Notification",
            href: "/iam/security/test-push",
            description: "Send a test push to any user, yourself included, and see whether it reached their devices.",
          },
          {
            // No permissionMenuName and no children: shown to global admins only (the API checks the admin role too).
            label: "Device Tokens",
            href: "/iam/security/device-tokens",
            description: "See which browsers and phones each member of the organization gets push notifications on.",
          },
          {
            label: "Dummy IAM",
            href: "/iam/security/dummy-iam",
            description:
              "Temporary placeholder submenu for nested navigation testing.",
            children: [
              {
                label: "Dummy child A",
                href: "/iam/security/dummy-iam/dummy-child-a",
              },
              {
                label: "Dummy child B",
                href: "/iam/security/dummy-iam/dummy-child-b",
              },
            ],
          },
        ],
      },
      {
        label: "Reset",
        description: "Delete a module's data for good.",
        items: [
          {
            // No permissionMenuName and no children: shown to global admins only (the API checks the admin role too).
            label: "Reset HR-Payroll",
            href: "/iam/reset/hr-payroll",
            description: "See how much data each HR & Payroll page of the selected company holds, and delete it for good.",
          },
        ],
      },
    ],
  },
]

export function getModuleNavigation(key: ModuleNavigationItem["key"]) {
  return MODULE_NAVIGATION.find((module) => module.key === key)
}

function normalizeNavigationKey(value?: string | null) {
  const normalizedValue = value?.trim().toLowerCase() ?? ""

  if (!normalizedValue) {
    return ""
  }

  return normalizedValue
}

export function filterModuleNavigationByPermissions(
  modules: ModuleNavigationItem[],
  permissions: NavigationPermissionRecord[],
  isAdmin: boolean
) {
  if (isAdmin) {
    return modules
  }

  const visibleModuleSet = new Set<string>()

  permissions.forEach((permission) => {
    if (!permission.canView) {
      return
    }

    const moduleName = normalizeNavigationKey(
      permission.menu?.moduleEntry?.moduleName
    )

    if (moduleName) {
      visibleModuleSet.add(moduleName)
    }
  })

  return modules.filter((module) => {
    const moduleName = normalizeNavigationKey(module.label)
    if (!moduleName) {
      return false
    }

    return visibleModuleSet.has(moduleName)
  })
}

function buildVisibleMenuNameSet(permissions: NavigationPermissionRecord[]) {
  const visibleMenuNameSet = new Set<string>()

  permissions.forEach((permission) => {
    if (!permission.canView) {
      return
    }

    const menuName = normalizeNavigationKey(permission.menu?.menuName)

    if (menuName) {
      visibleMenuNameSet.add(menuName)
    }
  })

  return visibleMenuNameSet
}

function filterSidebarItemsByPermissions(
  items: ModuleNavItem[],
  visibleMenuNameSet: Set<string>,
  isOrganizationAdmin = false
): ModuleNavItem[] {
  return items.flatMap((item) => {
    const children = item.children?.length
      ? filterSidebarItemsByPermissions(item.children, visibleMenuNameSet, isOrganizationAdmin)
      : []
    const permissionMenuName = normalizeNavigationKey(item.permissionMenuName)
    const canShowItem = (isOrganizationAdmin && item.organizationAdmins)
      || (permissionMenuName
        ? visibleMenuNameSet.has(permissionMenuName)
        : children.length > 0)

    if (!canShowItem) {
      return []
    }

    return [
      {
        ...item,
        children: children.length ? children : undefined,
      },
    ]
  })
}

export function filterModuleSidebarGroupsByPermissions(
  groups: ModuleGroup[],
  permissions: NavigationPermissionRecord[],
  isAdmin: boolean,
  isOrganizationAdmin = false
) {
  if (isAdmin) {
    return groups
  }

  const visibleMenuNameSet = buildVisibleMenuNameSet(permissions)

  return groups.flatMap((group) => {
    const items = filterSidebarItemsByPermissions(
      group.items,
      visibleMenuNameSet,
      isOrganizationAdmin
    )

    return items.length
      ? [
          {
            ...group,
            items,
          },
        ]
      : []
  })
}

export function flattenNavItems(items: ModuleNavItem[]): ModuleNavItem[] {
  return items.flatMap((item) => [item, ...flattenNavItems(item.children ?? [])])
}

/** The sidebar page a path (without its company) belongs to: the longest href that is the path or a parent of it. */
export function findNavigationPage(path: string): ModuleNavItem | undefined {
  return MODULE_NAVIGATION.flatMap((module) => module.groups.flatMap((group) => flattenNavItems(group.items)))
    .filter((item) => path === item.href || path.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]
}

/** Whether the user (not a global admin) may open a sidebar page: View on its menu, as the sidebar; a plain group is open to everyone. */
export function mayOpenPage(page: ModuleNavItem, permissions: NavigationPermissionRecord[], isOrganizationAdmin: boolean) {
  if (isOrganizationAdmin && page.organizationAdmins) return true
  const menuName = normalizeNavigationKey(page.permissionMenuName)
  return menuName ? buildVisibleMenuNameSet(permissions).has(menuName) : Boolean(page.children?.length)
}
