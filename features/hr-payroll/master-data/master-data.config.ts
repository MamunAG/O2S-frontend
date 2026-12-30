import type { FieldOption, MasterDataConfig } from "./master-data.types"

const options = (values: string[]): FieldOption[] =>
  values.map((value) => ({ value, label: value.replaceAll("_", " ").toLowerCase().replace(/^./, (first) => first.toUpperCase()) }))

// The HR core masters (O2S `HR_MASTER_DATA` kinds). Settings keys and limits follow the API's
// HrMasterDataSettingsRules; keys it does not know (description, color, sortOrder, companyName) are kept as sent.
export const MASTER_DATA_CONFIGS = {
  employmentType: {
    slug: "employment-type",
    apiPath: "employment-types",
    title: "Employment Type Setup",
    singular: "employment type",
    plural: "employment types",
    description: "কর্মসংস্থানের ধরন (স্থায়ী, চুক্তিভিত্তিক …), প্রবেশনের দিন আর ওভারটাইম-ছুটি-সুবিধার যোগ্যতা ঠিক করুন।",
    deletedNote: "কোনো কর্মী এটি ব্যবহার করলে মোছা যাবে না।",
    permissionMenuName: "Employment Type Setup",
    columns: ["employmentCategory", "defaultProbationDays", "overtimeEligible", "leaveEligible", "benefitsEligible"],
    fields: [
      { key: "employmentCategory", label: "Employment category", kind: "select", required: true, defaultValue: "PERMANENT", options: options(["PERMANENT", "CONTRACT", "TEMPORARY", "PROBATION", "INTERN", "CASUAL"]) },
      { key: "defaultProbationDays", label: "Default probation days", kind: "number", min: 0, max: 730, defaultValue: 0 },
      { key: "sortOrder", label: "Sort order", kind: "number", min: 0, max: 9999, defaultValue: 0 },
      { key: "color", label: "Color", kind: "text", placeholder: "#2563eb" },
      { key: "description", label: "Description", kind: "text" },
      { key: "overtimeEligible", label: "Overtime eligible", kind: "boolean", defaultValue: false },
      { key: "leaveEligible", label: "Leave eligible", kind: "boolean", defaultValue: true },
      { key: "benefitsEligible", label: "Benefits eligible", kind: "boolean", defaultValue: true },
    ],
  },
  grade: {
    slug: "grade",
    apiPath: "grades",
    title: "Grade Setup",
    singular: "grade",
    plural: "grades",
    description: "কর্মীদের গ্রেড, ক্রম আর ব্যবস্থাপনা স্তর ঠিক করুন।",
    deletedNote: "কোনো কর্মী এটি ব্যবহার করলে মোছা যাবে না।",
    permissionMenuName: "Grade Setup",
    columns: ["rank", "managementLevel", "overtimeEligible"],
    fields: [
      { key: "rank", label: "Rank / display order", kind: "number", min: 1, max: 9999, defaultValue: 1 },
      { key: "managementLevel", label: "Management level", kind: "text", placeholder: "Worker, Officer, Manager" },
      { key: "overtimeEligible", label: "Overtime eligible", kind: "boolean", defaultValue: false },
    ],
  },
  payGroup: {
    slug: "pay-group",
    apiPath: "pay-groups",
    title: "Pay Group Setup",
    singular: "pay group",
    plural: "pay groups",
    description: "বেতনের সময়সূচি (মাসিক, সাপ্তাহিক …), কাট-অফ আর বেতন দেওয়ার দিন ঠিক করুন।",
    deletedNote: "কোনো কর্মী বা পে-রোল এটি ব্যবহার করলে মোছা যাবে না।",
    permissionMenuName: "Pay Group Setup",
    companyOwned: true,
    columns: ["frequency", "cutoffRule", "paymentOffsetDays", "defaultWorkingDays"],
    fields: [
      { key: "frequency", label: "Payroll frequency", kind: "select", required: true, defaultValue: "MONTHLY", options: options(["WEEKLY", "BIWEEKLY", "SEMIMONTHLY", "MONTHLY"]) },
      { key: "cutoffRule", label: "Cutoff rule", kind: "text", placeholder: "Last calendar day" },
      { key: "paymentOffsetDays", label: "Payment offset days", kind: "number", min: 0, max: 90, defaultValue: 0, hint: "কাট-অফের কত দিন পরে বেতন দেওয়া হয়।" },
      { key: "defaultWorkingDays", label: "Default working days", kind: "number", min: 0, max: 31, step: 0.5, defaultValue: 26 },
    ],
  },
  workLocation: {
    slug: "work-location",
    apiPath: "work-locations",
    title: "Work Location Setup",
    singular: "work location",
    plural: "work locations",
    description: "কারখানা, অফিস, গুদামসহ কর্মীদের কাজের জায়গা আর তাদের টাইমজোন ঠিক করুন।",
    deletedNote: "কোনো কর্মী এটি ব্যবহার করলে মোছা যাবে না।",
    permissionMenuName: "Work Location Setup",
    columns: ["locationType", "companyId", "district", "timezone"],
    fields: [
      { key: "locationType", label: "Location type", kind: "select", required: true, defaultValue: "COMPANY", options: options(["COMPANY", "OFFICE", "WAREHOUSE", "REMOTE", "OTHER"]) },
      { key: "companyId", label: "Company", kind: "company" },
      { key: "address", label: "Address", kind: "text" },
      { key: "district", label: "District", kind: "text" },
      { key: "timezone", label: "Timezone", kind: "text", defaultValue: "Asia/Dhaka", placeholder: "Asia/Dhaka", hint: "IANA নাম, যেমন Asia/Dhaka।" },
    ],
  },
  holidayCalendar: {
    slug: "holiday-calendar",
    apiPath: "holiday-calendars",
    title: "Holiday Calendar Setup",
    singular: "holiday calendar",
    plural: "holiday calendars",
    description: "বছরের ছুটির দিন আর সাপ্তাহিক বিশ্রামের দিন ঠিক করুন; হাজিরা আর ছুটির হিসাব এগুলো মানে।",
    deletedNote: "আগের হাজিরা বদলায় না।",
    permissionMenuName: "Holiday Calendar Setup",
    companyOwned: true,
    companyHint: "কোনো বছরে কোম্পানির নিজের ক্যালেন্ডার থাকলে সেই বছর শুধু সেটিই চলে, সবার ক্যালেন্ডার নয়; তাই সব ছুটি এতেই দিন।",
    columns: ["year", "weeklyRestDays", "holidays"],
    fields: [
      { key: "year", label: "Calendar year", kind: "number", required: true, min: 2000, max: 2200, defaultValue: new Date().getFullYear() },
      { key: "weeklyRestDays", label: "Weekly rest days", kind: "weekday-multi", defaultValue: [5] },
      { key: "holidays", label: "Holidays", kind: "holidays", defaultValue: [] },
    ],
  },
  salaryComponent: {
    slug: "salary-component",
    apiPath: "salary-components",
    title: "Salary Component Setup",
    singular: "salary component",
    plural: "salary components",
    description: "বেতনের উপাদান (মূল বেতন, বাড়ি ভাড়া, কর্তন …) এখানে রাখুন; Salary Structure-এ এই তালিকা থেকেই বেছে নেওয়া হয়।",
    deletedNote: "কোনো Salary Structure এটি ব্যবহার করলে মোছা যাবে না; তখন Active বন্ধ করুন।",
    permissionMenuName: "Salary Component Setup",
    codeIsVariable: true,
    hasSortOrder: true,
    showNameBn: true,
    translateNameBn: true,
    columns: [],
    fields: [],
  },
  separationReason: {
    slug: "separation-reason",
    apiPath: "separation-reasons",
    title: "Separation Reason Setup",
    singular: "separation reason",
    plural: "separation reasons",
    description: "চাকরি ছাড়ার কারণ, পুনর্নিয়োগের যোগ্যতা আর নোটিশের দিন ঠিক করুন।",
    deletedNote: "কোনো কর্মীর বিচ্ছেদে ব্যবহার হলে মোছা যাবে না।",
    permissionMenuName: "Separation Reason Setup",
    columns: ["separationCategory", "eligibleForRehire", "noticeRequired", "defaultNoticeDays"],
    fields: [
      { key: "separationCategory", label: "Category", kind: "select", required: true, defaultValue: "VOLUNTARY", options: options(["VOLUNTARY", "INVOLUNTARY", "RETIREMENT", "OTHER"]) },
      { key: "defaultNoticeDays", label: "Default notice days", kind: "number", min: 0, max: 730, defaultValue: 30 },
      { key: "eligibleForRehire", label: "Eligible for rehire", kind: "boolean", defaultValue: true },
      { key: "noticeRequired", label: "Notice required", kind: "boolean", defaultValue: true },
    ],
  },
} satisfies Record<string, MasterDataConfig>

/** The config of a kind by its slug, which is the API's resource name ("pay-group"). */
export function findMasterDataConfig(slug: string): MasterDataConfig | undefined {
  return Object.values<MasterDataConfig>(MASTER_DATA_CONFIGS).find((config) => config.slug === slug)
}

/** The settings a new record starts with. */
export function defaultMasterDataSettings(config: MasterDataConfig) {
  const settings: Record<string, unknown> = {}
  for (const field of config.fields) {
    if (field.defaultValue !== undefined) settings[field.key] = field.defaultValue
  }
  return settings
}
