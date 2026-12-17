import type {
  BuyerSummary,
  ColorSummary,
  JobRecord,
  PurchaseOrderSummary,
  SizeSummary,
  StyleSummary,
  UserSummary,
} from "@/features/merchandising/jobs/job.types"

export type ApiResponse<T = unknown> = {
  success: boolean
  message: string
  data?: T
  timestamp?: string
}

export type PaginationMeta = {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export type PaginatedResponse<T> = {
  items: T[]
  meta: PaginationMeta
}

export type CurrencySummary = {
  id?: string | null
  currencyName?: string | null
  currencyCode?: string | null
  symbol?: string | null
}

export type SupplierSummary = {
  id?: string | null
  name?: string | null
  code?: string | null
}

export type OrderPlacementDetailRecord = {
  id: string
  orderPlacementId: string
  jobDetailId?: string | null
  jobId: string
  poId: string
  purchaseOrder?: PurchaseOrderSummary | null
  styleId: string
  style?: StyleSummary | null
  sizeId: string
  size?: SizeSummary | null
  colorId: string
  color?: ColorSummary | null
  quantity?: number | null
  fob?: number | null
  cm?: number | null
  deliveryDate?: string | null
  cuttingLimitPercentage?: number | null
  remarks?: string | null
  companyCmPerDzn?: number | null
  companyFob?: number | null
  companyShipmentDate?: string | null
  totalCompanyCm?: number | null
  totalCompanyFob?: number | null
}

export type OrderPlacementRecord = {
  id: string
  buyerId: string
  buyer?: BuyerSummary | null
  jobId: string
  job?: JobRecord | null
  currencyId: string
  currency?: CurrencySummary | null
  placementDate?: string | null
  exchangeRateBDT?: number | null
  companyId: string
  company?: SupplierSummary | null
  /** The selected company quotation the placement was made from (optional; M-09). */
  companyQuotationId?: string | null
  companyQuotationNo?: string | null
  isPlaced?: boolean
  orderPlacementDetails?: OrderPlacementDetailRecord[]
  created_by_id?: string | null
  updated_by_id?: string | null
  deleted_by_id?: string | null
  created_by_user?: UserSummary | null
  updated_by_user?: UserSummary | null
  deleted_by_user?: UserSummary | null
  created_at?: string | null
  updated_at?: string | null
  deleted_at?: string | null
}

/** Every filter is an `OrderPlacementParams` property (the adapter turns `placementDate` into a from / to pair and `pono` into `poNo`). */
export type OrderPlacementFilterValues = {
  buyerId: string
  jobId: string
  currencyId: string
  /** The supplier the order is placed with (O2S's `companyId` on a placement is a supplier). */
  companyId: string
  placementDate: string
  isPlaced: string
  pono: string
}

export const EMPTY_FILTERS: OrderPlacementFilterValues = {
  buyerId: "",
  jobId: "",
  currencyId: "",
  companyId: "",
  placementDate: "",
  isPlaced: "",
  pono: "",
}

export type OrderPlacementAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export type OrderPlacementDetailFormValues = {
  id: string
  jobDetailId: string
  jobId: string
  poId: string
  poLabel: string
  styleId: string
  styleLabel: string
  sizeId: string
  sizeLabel: string
  colorId: string
  colorLabel: string
  quantity: string
  fob: string
  cm: string
  deliveryDate: string
  cuttingLimitPercentage: string
  remarks: string
  companyCmPerDzn: string
  companyFob: string
  companyShipmentDate: string
  totalCompanyCm: string
  totalCompanyFob: string
}

export type OrderPlacementFormValues = {
  buyerId: string
  jobId: string
  currencyId: string
  placementDate: string
  exchangeRateBDT: string
  companyId: string
  /** A SELECTED company quotation of the buyer (of this job or of none) whose company is this placement's; "" = none. */
  companyQuotationId: string
  companyQuotationLabel: string
  isPlaced: boolean
  orderPlacementDetails: OrderPlacementDetailFormValues[]
}

export type OrderPlacementDialogSectionId = "basic-info" | "details" | "status"

export type OrderPlacementFormError = {
  section: OrderPlacementDialogSectionId
  message: string
}
