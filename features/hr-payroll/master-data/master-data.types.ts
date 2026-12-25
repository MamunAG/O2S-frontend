export type MasterDataRecord = {
  id: string
  /** null = all companies (only the kinds with `companyOwned`). */
  companyId?: string | null
  companyName?: string | null
  organizationId: string
  type: string
  code: string
  name: string
  nameBn?: string | null
  settings: Record<string, unknown>
  sortOrder?: number
  isActive: boolean
  rowVersion: number
  createdAt?: string
  updatedAt?: string
  deletedAt?: string | null
  deletedById?: string | null
}

export type PaginationMeta = {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export type PaginatedMasterData = { items: MasterDataRecord[]; meta: PaginationMeta }
export type MasterDataFormValues = { companyId?: string; code: string; name: string; nameBn: string; settings: Record<string, unknown>; isActive: boolean; sortOrder?: number | null; rowVersion?: number }
export type HolidayRow = { date: string; name: string; nameBn?: string }

export type FieldOption = { label: string; value: string }
export type MasterDataField = {
  key: string
  label: string
  kind: "text" | "number" | "select" | "boolean" | "company" | "weekday-multi" | "holidays"
  /** A one-line hint in Bangla (R34). */
  hint?: string
  placeholder?: string
  options?: FieldOption[]
  min?: number
  max?: number
  step?: number
  defaultValue?: unknown
  /** The settings check of the API refuses an empty value. */
  required?: boolean
}

export type MasterDataConfig = {
  slug: string
  apiPath: string
  title: string
  singular: string
  plural: string
  /** One Bangla sentence (R13, R34). */
  description: string
  /** Bangla: what deleting a record keeps or blocks. */
  deletedNote: string
  permissionMenuName: string
  /** A company may have its own records beside the shared ones (the API's HrMasterDataTypes.CompanyOwned). */
  companyOwned?: boolean
  /** Bangla: how the company's own records and the shared ones work together. */
  companyHint?: string
  /** The code is a variable in formulas: letters, digits and _. */
  codeIsVariable?: boolean
  /** The form has a Sorting number, and the list shows it (the API orders by it, then by name). */
  hasSortOrder?: boolean
  /** The Bangla name as a list column. */
  showNameBn?: boolean
  /** The form fills the Bangla name from the name (Google Translate, through the API). */
  translateNameBn?: boolean
  fields: MasterDataField[]
  /** The settings shown as list columns, in order. */
  columns: string[]
}
