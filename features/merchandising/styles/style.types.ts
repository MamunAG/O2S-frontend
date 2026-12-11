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

export type UserSummary = {
  id?: string | null
  name?: string | null
  user_name?: string | null
  display_name?: string | null
}

export type PaginatedResponse<T> = {
  items: T[]
  meta: PaginationMeta
}

export type BuyerSummary = {
  id?: string | null
  name?: string | null
  displayName?: string | null
}

export type CurrencySummary = {
  id?: string | null
  currencyName?: string | null
  currencyCode?: string | null
  symbol?: string | null
}

export type FileSummary = {
  id?: string | null
  file_id?: string | null
  file_name?: string | null
  original_name?: string | null
  file_path?: string | null
  file_url?: string | null
  public_url?: string | null
  thumbnail_url?: string | null
  mime_type?: string | null
}

export type ColorSummary = {
  id?: string | null
  colorName?: string | null
  colorDisplayName?: string | null
  colorHexCode?: string | null
}

export type SizeSummary = {
  id?: string | null
  sizeName?: string | null
}

export type EmbellishmentSummary = {
  id?: string | null
  name?: string | null
}

export type StyleToColorMapRecord = {
  id?: string
  colorId: string
  color?: ColorSummary | null
}

export type StyleToSizeMapRecord = {
  id?: string
  sizeId: string
  size?: SizeSummary | null
}

export type StyleToEmbellishmentMapRecord = {
  id?: string
  embellishmentId: string
  embellishment?: EmbellishmentSummary | null
}

export type StyleRecord = {
  id: string
  productType?: string | null
  buyerId: string
  buyer?: BuyerSummary | null
  organizationId?: string | null
  styleNo: string
  styleName?: string | null
  itemType?: string | null
  productDepartment?: string | null
  /** M-19, optional: the buyer's brand and department; the names are display only. */
  brandId?: string | null
  brandName?: string | null
  buyerDepartmentId?: string | null
  buyerDepartmentName?: string | null
  cmSewing?: number | null
  currencyId: string
  currency?: CurrencySummary | null
  imageId?: string | null
  image?: FileSummary | null
  smvSewing?: number | null
  smvSewingSideSeam?: number | null
  smvCutting?: number | null
  smvCuttingSideSeam?: number | null
  smvFinishing?: number | null
  remarks?: string | null
  isActive?: boolean
  itemUom?: "Pcs" | "Set" | string | null
  productFamily?: string | null
  styleToColorMaps?: StyleToColorMapRecord[]
  styleToSizeMaps?: StyleToSizeMapRecord[]
  styleToEmbellishmentMaps?: StyleToEmbellishmentMapRecord[]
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

/** Only properties of the backend's StyleParams. isActive ("" | "true" | "false") is for other pages' style lookups. */
export type StyleFilterValues = {
  buyerId: string
  styleNo: string
  isActive: string
}

export type StyleChildOptionValue = {
  id: string
  value: string
  label: string
}

export type StyleFormValues = {
  productType: string
  buyerId: string
  styleNo: string
  styleName: string
  itemType: string
  productDepartment: string
  /** M-19: a brand / department of the picked buyer ("" = none); the labels are the pickers' display text. */
  brandId: string
  brandLabel: string
  buyerDepartmentId: string
  buyerDepartmentLabel: string
  cmSewing: string
  currencyId: string
  smvSewing: string
  smvSewingSideSeam: string
  smvCutting: string
  smvCuttingSideSeam: string
  smvFinishing: string
  imageId: string
  remarks: string
  isActive: boolean
  itemUom: string
  productFamily: string
  colors: StyleChildOptionValue[]
  sizes: StyleChildOptionValue[]
  embellishments: StyleChildOptionValue[]
}

export type StyleDialogSectionId =
  | "basic-info"
  | "production-smv"
  | "colors"
  | "sizes"
  | "embellishments"
  | "remarks-status"

export type StyleFormError = {
  message: string
  section: StyleDialogSectionId
}

/** What the user may do on the Style Setup menu. */
export type StyleAccessRules = {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

export const EMPTY_FILTERS: StyleFilterValues = {
  buyerId: "",
  styleNo: "",
  isActive: "",
}

export const EMPTY_FORM_VALUES: StyleFormValues = {
  productType: "",
  buyerId: "",
  styleNo: "",
  styleName: "",
  itemType: "",
  productDepartment: "",
  brandId: "",
  brandLabel: "",
  buyerDepartmentId: "",
  buyerDepartmentLabel: "",
  cmSewing: "0",
  currencyId: "",
  smvSewing: "0",
  smvSewingSideSeam: "0",
  smvCutting: "0",
  smvCuttingSideSeam: "0",
  smvFinishing: "0",
  imageId: "",
  remarks: "",
  isActive: true,
  itemUom: "",
  productFamily: "",
  colors: [],
  sizes: [],
  embellishments: [],
}

/** A saved style as its form's values (the Style page's edit form, and a record saved back with one field changed). */
export function styleFormValuesFromRecord(rec: StyleRecord): StyleFormValues {
  return {
    productType: rec.productType ?? "",
    buyerId: rec.buyerId ?? "",
    styleNo: rec.styleNo ?? "",
    styleName: rec.styleName ?? "",
    itemType: rec.itemType ?? "",
    productDepartment: rec.productDepartment ?? "",
    brandId: rec.brandId ?? "",
    brandLabel: rec.brandName ?? "",
    buyerDepartmentId: rec.buyerDepartmentId ?? "",
    buyerDepartmentLabel: rec.buyerDepartmentName ?? "",
    cmSewing: String(rec.cmSewing ?? 0),
    currencyId: rec.currencyId ?? "",
    smvSewing: String(rec.smvSewing ?? 0),
    smvSewingSideSeam: String(rec.smvSewingSideSeam ?? 0),
    smvCutting: String(rec.smvCutting ?? 0),
    smvCuttingSideSeam: String(rec.smvCuttingSideSeam ?? 0),
    smvFinishing: String(rec.smvFinishing ?? 0),
    imageId: rec.imageId ?? "",
    remarks: rec.remarks ?? "",
    isActive: rec.isActive !== false,
    itemUom: rec.itemUom ?? "",
    productFamily: rec.productFamily ?? "",
    colors: (rec.styleToColorMaps ?? []).map((map) => ({
      id: map.id ?? crypto.randomUUID(),
      value: map.colorId,
      label: map.color?.colorDisplayName?.trim() || map.color?.colorName?.trim() || "Unnamed color",
    })),
    sizes: (rec.styleToSizeMaps ?? []).map((map) => ({
      id: map.id ?? crypto.randomUUID(),
      value: map.sizeId,
      label: map.size?.sizeName?.trim() || "Unnamed size",
    })),
    embellishments: (rec.styleToEmbellishmentMaps ?? []).map((map) => ({
      id: map.id ?? crypto.randomUUID(),
      value: map.embellishmentId,
      label: map.embellishment?.name?.trim() || "Unnamed embellishment",
    })),
  }
}
