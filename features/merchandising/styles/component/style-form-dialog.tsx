"use client"

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react"
import {
  Info,
  Loader2,
  MessageSquare,
  Palette,
  Plus,
  Ruler,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  FileText,
} from "lucide-react"

import { APP_FORM_SECTION_CARD_CLASS, APP_FORM_SECTION_HEADER_BORDERED_CLASS, APP_FORM_SECTION_HEADER_CLASS } from "@/components/app-form-section"
import { AppCombobox, type AppComboboxLoadParams, type AppComboboxOption } from "@/components/app-combobox"
import { APP_RECORD_VIEW_DESCRIPTION, AppRecordViewActions } from "@/components/app-record-view-actions"
import { AppListPageLink } from "@/components/app-list-page-link"
import { AppSelect } from "@/components/app-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import type {
  StyleChildOptionValue,
  StyleDialogSectionId,
  StyleFormError,
  StyleFormValues,
} from "../style.types"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const MAPPING_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 48 },
  { id: "name", width: 200 },
  { id: "displayName", width: 200 },
  { id: "status", width: 96 },
  { id: "actions", width: 96, resizable: false },
]

type SelectOption = AppComboboxOption

type StyleFormProps = {
  /** "view": the saved style read only, with Add New and Edit beside Close (R32). */
  mode: "create" | "edit" | "view"
  onAddNew?: () => void
  onEdit?: () => void
  loading: boolean
  submitting: boolean
  values: StyleFormValues
  errors: StyleFormError[]
  selectedBuyer: SelectOption | null
  selectedCurrency: SelectOption | null
  imagePreviewUrl: string
  imageUploading: boolean
  loadBuyerOptions: (params: AppComboboxLoadParams) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadCurrencyOptions: (params: AppComboboxLoadParams) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  /** M-19: a buyer's brands / departments (nothing until a buyer is picked). */
  loadBrandOptions: (params: AppComboboxLoadParams, buyerId: string) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadBuyerDepartmentOptions: (params: AppComboboxLoadParams, buyerId: string) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadColorOptions: (params: AppComboboxLoadParams) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadSizeOptions: (params: AppComboboxLoadParams) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  loadEmbellishmentOptions: (params: AppComboboxLoadParams) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  onBuyerOptionChange: (option: SelectOption | null) => void
  onCurrencyOptionChange: (option: SelectOption | null) => void
  onImageUpload: (file: File | null | undefined) => void
  onValuesChange: (values: StyleFormValues) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
}

type StyleFormDialogProps = StyleFormProps & { open: boolean }

const ITEM_UOM_OPTIONS = [
  { value: "none", label: "Select UOM" },
  { value: "Pcs", label: "Pcs" },
  { value: "Set", label: "Set" },
]

const STYLE_DIALOG_INPUT_CLASS = "w-full min-w-0"
const STYLE_DIALOG_FIELD_CLASS = "min-w-0 space-y-2"

const STYLE_DIALOG_SECTIONS: Array<{
  id: StyleDialogSectionId
  label: string
  icon: typeof Info
}> = [
    { id: "basic-info", label: "Basic Info", icon: Info },
    { id: "colors", label: "Colors", icon: Palette },
    { id: "sizes", label: "Sizes", icon: Ruler },
    { id: "production-smv", label: "Production / SMV", icon: Settings },
    { id: "embellishments", label: "Embellishments", icon: Sparkles },
    { id: "remarks-status", label: "Remarks / Status", icon: MessageSquare },
  ]

function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      {children} {required ? <span className="text-red-500">*</span> : null}
    </label>
  )
}

function ChildMappingCard({
  sectionId,
  sectionRef,
  title,
  addLabel,
  placeholder,
  values,
  loadItems,
  onChange,
}: {
  sectionId: StyleDialogSectionId
  sectionRef: (element: HTMLElement | null) => void
  title: string
  addLabel: string
  placeholder: string
  values: StyleChildOptionValue[]
  loadItems: (params: AppComboboxLoadParams) => Promise<{ items: SelectOption[]; hasNextPage: boolean }>
  onChange: (values: StyleChildOptionValue[]) => void
}) {
  const [openRowId, setOpenRowId] = useState("")

  function addRow() {
    onChange([...values, { id: crypto.randomUUID(), value: "", label: "" }])
  }

  function removeRow(id: string) {
    onChange(values.filter((item) => item.id !== id))
  }

  function updateRow(id: string, option: SelectOption | null) {
    onChange(
      values.map((item) =>
        item.id === id
          ? {
            ...item,
            value: option?.value ?? "",
            label: option?.label ?? "",
          }
          : item,
      ),
    )
  }

  return (
    <Card
      id={sectionId}
      ref={sectionRef}
      className={APP_FORM_SECTION_CARD_CLASS}
    >
      <CardHeader className={APP_FORM_SECTION_HEADER_BORDERED_CLASS}>
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">{title}</CardTitle>
          <Button type="button" variant="outline" size="sm" className="h-7 rounded-md border-blue-500/60 px-2 text-xs text-blue-600 dark:text-blue-300" onClick={addRow}>
            <Plus className="size-3.5" />
            {addLabel}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-2 sm:p-3">
        <div className="space-y-2 md:hidden">
          {values.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200/70 px-3 py-5 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
              No rows added yet.
            </div>
          ) : (
            values.map((item, index) => (
              <div
                key={item.id}
                className="space-y-2 rounded-md border border-slate-200/70 bg-white/60 p-3 dark:border-white/10 dark:bg-slate-950/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="secondary" className="rounded-md">
                    #{index + 1}
                  </Badge>
                  <div className="flex items-center gap-2">
                    <Badge className="rounded-full bg-emerald-600/15 px-2 py-0 text-[10px] font-semibold text-emerald-600 hover:bg-emerald-600/15 dark:text-emerald-300">
                      Active
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-md text-red-500 hover:text-red-600"
                      onClick={() => removeRow(item.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <AppCombobox
                  open={openRowId === item.id}
                  onOpenChange={(open) => setOpenRowId(open ? item.id : "")}
                  value={item.value ? { value: item.value, label: item.label } : null}
                  onValueChange={(option) => {
                    updateRow(item.id, option)
                    setOpenRowId("")
                  }}
                  loadItems={loadItems}
                  initialLimit={10}
                  searchLimit={10}
                  placeholder={placeholder}
                  loadingMessage="Loading options..."
                  emptyMessage="No matching options found."
                  showClear={Boolean(item.value)}
                  inputClassName="w-full min-w-0"
                  contentClassName="rounded-lg"
                />
                <div className="text-xs">
                  <div className="rounded-md bg-slate-100/70 px-2 py-1.5 dark:bg-white/4">
                    <p className="text-slate-500 dark:text-slate-400">Display Name</p>
                    <p className="mt-0.5 truncate font-medium">{item.label || "-"}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden overflow-x-auto rounded-md border border-slate-200/70 dark:border-white/10 md:block">
          <AppGridTable gridId={`style-mapping:${title}`} columns={MAPPING_COLUMNS} className="caption-bottom text-xs">
            <TableHeader>
              <TableRow className="h-8 hover:bg-transparent">
                <AppGridTh column="sl" className="h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground h-8 text-xs">#</AppGridTh>
                <AppGridTh column="name" className="h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground h-8 text-xs">{title.replace(" mappings", "")}</AppGridTh>
                <AppGridTh column="displayName" className="h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground h-8 text-xs">Display Name</AppGridTh>
                <AppGridTh column="status" className="h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground h-8 text-xs">Status</AppGridTh>
                <AppGridTh column="actions" className="h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground h-8 text-right text-xs">Actions</AppGridTh>
              </TableRow>
            </TableHeader>
            <TableBody>
              {values.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-14 text-center text-xs text-slate-500 dark:text-slate-400">
                    No rows added yet.
                  </TableCell>
                </TableRow>
              ) : (
                values.map((item, index) => (
                  <TableRow key={item.id} className="h-9">
                    <TableCell className="py-1 text-xs">{index + 1}</TableCell>
                    <TableCell className="min-w-56 py-1">
                      <AppCombobox
                        open={openRowId === item.id}
                        onOpenChange={(open) => setOpenRowId(open ? item.id : "")}
                        value={item.value ? { value: item.value, label: item.label } : null}
                        onValueChange={(option) => {
                          updateRow(item.id, option)
                          setOpenRowId("")
                        }}
                        loadItems={loadItems}
                        initialLimit={10}
                        searchLimit={10}
                        placeholder={placeholder}
                        loadingMessage="Loading options..."
                        emptyMessage="No matching options found."
                        showClear={Boolean(item.value)}
                        inputClassName="h-7 rounded-md text-xs"
                        contentClassName="rounded-lg"
                      />
                    </TableCell>
                    <TableCell className="py-1 text-xs">{item.label || "-"}</TableCell>
                    <TableCell className="py-1">
                      <Badge className="rounded-full bg-emerald-600/15 px-2 py-0 text-[10px] font-semibold text-emerald-600 hover:bg-emerald-600/15 dark:text-emerald-300">
                        Active
                      </Badge>
                    </TableCell>
                    <TableCell className="py-1 text-right">
                      <Button type="button" variant="ghost" size="icon" className="size-7 rounded-md text-red-500 hover:text-red-600" onClick={() => removeRow(item.id)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppGridTable>
        </div>
      </CardContent>
    </Card>
  )
}

function DialogRailItem({
  icon: Icon,
  label,
  active = false,
  count,
  hasError = false,
  onClick,
}: {
  icon: typeof Info
  label: string
  active?: boolean
  count?: number
  hasError?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium text-slate-600 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:text-slate-300",
        active
          ? "border-l-2 border-blue-500 bg-blue-500/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
          : "hover:bg-slate-900/5 dark:hover:bg-white/4",
        hasError && !active ? "text-red-600 dark:text-red-300" : "",
      )}
    >
      <Icon className="size-4" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hasError ? (
        <span className="size-2 rounded-full bg-red-500" aria-label={`${label} has validation errors`} />
      ) : null}
      {typeof count === "number" ? (
        <Badge className="rounded-md bg-blue-600/15 px-2 py-0 text-xs text-blue-700 hover:bg-blue-600/15 dark:text-blue-200">
          {count}
        </Badge>
      ) : null}
    </button>
  )
}

/** Rendered only while the dialog is open, so each opening starts at the first section. */
function StyleForm({
  mode,
  onAddNew,
  onEdit,
  loading,
  submitting,
  values,
  errors,
  selectedBuyer,
  selectedCurrency,
  imagePreviewUrl,
  imageUploading,
  loadBuyerOptions,
  loadCurrencyOptions,
  loadBrandOptions,
  loadBuyerDepartmentOptions,
  loadColorOptions,
  loadSizeOptions,
  loadEmbellishmentOptions,
  onBuyerOptionChange,
  onCurrencyOptionChange,
  onImageUpload,
  onValuesChange,
  onOpenChange,
  onSubmit,
}: StyleFormProps) {
  const [buyerOpen, setBuyerOpen] = useState(false)
  const [currencyOpen, setCurrencyOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<StyleDialogSectionId>("basic-info")
  const scrollViewportRef = useRef<HTMLDivElement | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const sectionRefs = useRef<Record<StyleDialogSectionId, HTMLElement | null>>({
    "basic-info": null,
    "production-smv": null,
    colors: null,
    sizes: null,
    embellishments: null,
    "remarks-status": null,
  })
  const errorSectionSet = useMemo(
    () => new Set(errors.map((error) => error.section)),
    [errors],
  )

  function update<K extends keyof StyleFormValues>(field: K, value: StyleFormValues[K]) {
    onValuesChange({ ...values, [field]: value })
  }

  // The Brand / Buyer Department pickers list the picked buyer's: a new buyer gives them a new loader, so they reload.
  const buyerId = values.buyerId
  const brandLoader = useCallback((params: AppComboboxLoadParams) => loadBrandOptions(params, buyerId), [buyerId, loadBrandOptions])
  const departmentLoader = useCallback(
    (params: AppComboboxLoadParams) => loadBuyerDepartmentOptions(params, buyerId),
    [buyerId, loadBuyerDepartmentOptions],
  )

  const setSectionRef = useCallback(
    (sectionId: StyleDialogSectionId) => (element: HTMLElement | null) => {
      sectionRefs.current[sectionId] = element
    },
    [],
  )

  const handleScroll = useCallback(() => {
    const viewport = scrollViewportRef.current

    if (!viewport) {
      return
    }

    const viewportTop = viewport.getBoundingClientRect().top
    let nextActiveSection: StyleDialogSectionId = "basic-info"
    let nearestDistance = Number.POSITIVE_INFINITY

    for (const section of STYLE_DIALOG_SECTIONS) {
      const element = sectionRefs.current[section.id]

      if (!element) {
        continue
      }

      const distance = Math.abs(element.getBoundingClientRect().top - viewportTop - 12)

      if (distance < nearestDistance) {
        nearestDistance = distance
        nextActiveSection = section.id
      }
    }

    setActiveSection((currentSection) => (currentSection === nextActiveSection ? currentSection : nextActiveSection))
  }, [])

  function scrollToSection(sectionId: StyleDialogSectionId) {
    const element = sectionRefs.current[sectionId]
    const viewport = scrollViewportRef.current

    if (!element || !viewport) {
      element?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }

    const viewportRect = viewport.getBoundingClientRect()
    const elementRect = element.getBoundingClientRect()
    const topOffset = elementRect.top - viewportRect.top + viewport.scrollTop

    viewport.scrollTo({
      top: Math.max(0, topOffset - 12),
      behavior: "smooth",
    })
    setActiveSection(sectionId)
  }

  // R32: view mode is read only.
  const viewing = mode === "view"

  return (
    <form
      className="flex h-full max-h-[95dvh] min-h-0 w-full min-w-0 max-w-full flex-col overflow-hidden sm:max-h-[calc(100vh-2rem)]"
      onSubmit={(event) => {
        event.preventDefault()
        if (!viewing) onSubmit()
      }}
    >
      <div className="min-w-0 border-b border-slate-200/70 bg-white/80 py-1 pl-4 pr-10 dark:border-white/10 dark:bg-[#0a0d19]/95 sm:pl-6">
        <DialogHeader className="gap-0.5">
          <DialogTitle>{mode === "create" ? "Create style" : mode === "edit" ? "Edit style" : "Style details"}</DialogTitle>
          <DialogDescription className="line-clamp-2 sm:line-clamp-none">
            {viewing ? APP_RECORD_VIEW_DESCRIPTION : "Manage the parent style information and the color, size, and embellishment mappings."}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {STYLE_DIALOG_SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => scrollToSection(section.id)}
              className={cn(
                "flex max-w-[12rem] shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium",
                activeSection === section.id
                  ? "border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                  : "border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300",
                errorSectionSet.has(section.id) ? "border-red-400 text-red-600 dark:text-red-300" : "",
              )}
            >
              <section.icon className="size-3.5" />
              <span className="truncate">{section.label}</span>
              {section.id === "colors" || section.id === "sizes" || section.id === "embellishments" ? (
                <Badge className="rounded-md bg-blue-600/15 px-1.5 py-0 text-[10px] text-blue-700 hover:bg-blue-600/15 dark:text-blue-200">
                  {section.id === "colors"
                    ? values.colors.length
                    : section.id === "sizes"
                      ? values.sizes.length
                      : values.embellishments.length}
                </Badge>
              ) : null}
              {errorSectionSet.has(section.id) ? <span className="size-1.5 rounded-full bg-red-500" /> : null}
            </button>
          ))}
        </div>

        {errors.length > 0 ? (
          <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            <p className="font-medium">Please fix the following:</p>
            <ul className="mt-1 space-y-1">
              {errors.map((error) => (
                <li key={`${error.section}-${error.message}`}>{error.message}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden border-r border-slate-200/70 bg-white/55 p-3 dark:border-white/10 dark:bg-[#0a0d19]/90 lg:block">
          <nav className="space-y-2">
            {STYLE_DIALOG_SECTIONS.map((section) => (
              <DialogRailItem
                key={section.id}
                icon={section.icon}
                label={section.label}
                active={activeSection === section.id}
                count={
                  section.id === "colors"
                    ? values.colors.length
                    : section.id === "sizes"
                      ? values.sizes.length
                      : section.id === "embellishments"
                        ? values.embellishments.length
                        : undefined
                }
                hasError={errorSectionSet.has(section.id)}
                onClick={() => scrollToSection(section.id)}
              />
            ))}
          </nav>
        </aside>

        {/* R32: view mode disables every control in the body (the section list beside it still scrolls). */}
        <fieldset disabled={viewing} className="contents">
        <ScrollArea
          className="h-full min-h-0 w-full min-w-0 max-w-full overflow-hidden"
          viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
          viewportRef={scrollViewportRef}
          onScrollCapture={handleScroll}
        >
          <div className="w-full min-w-0 max-w-full space-y-2.5 p-2 sm:p-3">
            {loading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {Array.from({ length: 12 }).map((_, index) => (
                  <Skeleton key={index} className="h-10 rounded-xl" />
                ))}
              </div>
            ) : (
              <fieldset disabled={submitting} className="min-w-0 space-y-2.5">
                <Card
                  id="basic-info"
                  ref={setSectionRef("basic-info")}
                  className={APP_FORM_SECTION_CARD_CLASS}
                >
                  <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                    <CardTitle className="text-sm">Basic Info</CardTitle>
                  </CardHeader>
                  <CardContent className="px-3 pb-3 sm:px-4">
                    <div className="grid gap-4 xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(280px,360px)] xl:items-start">
                      <div className="grid gap-4 md:grid-cols-2 xl:col-span-3 xl:grid-cols-3">
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <FieldLabel required>Style No</FieldLabel>
                          <Input className={STYLE_DIALOG_INPUT_CLASS} value={values.styleNo} onChange={(event) => update("styleNo", event.target.value)} placeholder="Input style no" />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <FieldLabel>Style Name</FieldLabel>
                          <Input className={STYLE_DIALOG_INPUT_CLASS} value={values.styleName} onChange={(event) => update("styleName", event.target.value)} placeholder="Input style name" />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <div className="flex items-center gap-1">
                            <FieldLabel required>Buyer</FieldLabel>
                            <AppListPageLink href="/merchandising/masters/buyers" label="buyer" className="size-3.5 [&>svg]:size-3" />
                          </div>
                          <AppCombobox
                            open={buyerOpen}
                            onOpenChange={setBuyerOpen}
                            value={selectedBuyer}
                            onValueChange={(option) => {
                              onBuyerOptionChange(option)
                              const nextBuyerId = option?.value ?? ""
                              // Another buyer clears the brand and department picked for the old one.
                              onValuesChange(
                                nextBuyerId === values.buyerId
                                  ? values
                                  : {
                                      ...values,
                                      buyerId: nextBuyerId,
                                      brandId: "",
                                      brandLabel: "",
                                      buyerDepartmentId: "",
                                      buyerDepartmentLabel: "",
                                    },
                              )
                              setBuyerOpen(false)
                            }}
                            loadItems={loadBuyerOptions}
                            initialLimit={10}
                            searchLimit={10}
                            placeholder="Search buyer"
                            showClear={Boolean(values.buyerId)}
                            inputClassName={STYLE_DIALOG_INPUT_CLASS}
                            contentClassName="rounded-lg"
                          />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <div className="flex items-center gap-1">
                            <FieldLabel required>Currency</FieldLabel>
                            <AppListPageLink href="/app-config/data/currencies" label="currency" className="size-3.5 [&>svg]:size-3" />
                          </div>
                          <AppCombobox
                            open={currencyOpen}
                            onOpenChange={setCurrencyOpen}
                            value={selectedCurrency}
                            onValueChange={(option) => {
                              onCurrencyOptionChange(option)
                              update("currencyId", option?.value ?? "")
                              setCurrencyOpen(false)
                            }}
                            loadItems={loadCurrencyOptions}
                            initialLimit={10}
                            searchLimit={10}
                            placeholder="Search currency"
                            showClear={Boolean(values.currencyId)}
                            inputClassName={STYLE_DIALOG_INPUT_CLASS}
                            contentClassName="rounded-lg"
                          />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <FieldLabel>Product Type</FieldLabel>
                          <Input className={STYLE_DIALOG_INPUT_CLASS} value={values.productType} onChange={(event) => update("productType", event.target.value)} placeholder="Input product type" />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <FieldLabel>Item Type</FieldLabel>
                          <Input className={STYLE_DIALOG_INPUT_CLASS} value={values.itemType} onChange={(event) => update("itemType", event.target.value)} placeholder="Input item type" />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <div className="flex items-center gap-1">
                            <FieldLabel>Brand</FieldLabel>
                            <AppListPageLink href="/merchandising/masters/brands" label="brand" className="size-3.5 [&>svg]:size-3" />
                          </div>
                          <AppCombobox
                            value={values.brandId ? { value: values.brandId, label: values.brandLabel } : null}
                            onValueChange={(option) =>
                              onValuesChange({ ...values, brandId: option?.value ?? "", brandLabel: option?.label ?? "" })
                            }
                            loadItems={brandLoader}
                            initialLimit={10}
                            searchLimit={10}
                            placeholder={values.buyerId ? "Search brand" : "Pick a buyer first"}
                            emptyMessage={values.buyerId ? "No brands for this buyer." : "Pick a buyer first."}
                            disabled={!values.buyerId}
                            showClear={Boolean(values.brandId)}
                            inputClassName={STYLE_DIALOG_INPUT_CLASS}
                          />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <div className="flex items-center gap-1">
                            <FieldLabel>Buyer Department</FieldLabel>
                            <AppListPageLink href="/merchandising/masters/buyer-departments" label="buyer department" className="size-3.5 [&>svg]:size-3" />
                          </div>
                          <AppCombobox
                            value={values.buyerDepartmentId ? { value: values.buyerDepartmentId, label: values.buyerDepartmentLabel } : null}
                            onValueChange={(option) =>
                              onValuesChange({
                                ...values,
                                buyerDepartmentId: option?.value ?? "",
                                buyerDepartmentLabel: option?.label ?? "",
                              })
                            }
                            loadItems={departmentLoader}
                            initialLimit={10}
                            searchLimit={10}
                            placeholder={values.buyerId ? "Search department" : "Pick a buyer first"}
                            emptyMessage={values.buyerId ? "No departments for this buyer." : "Pick a buyer first."}
                            disabled={!values.buyerId}
                            showClear={Boolean(values.buyerDepartmentId)}
                            inputClassName={STYLE_DIALOG_INPUT_CLASS}
                          />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <FieldLabel>Product Department</FieldLabel>
                          <Input className={STYLE_DIALOG_INPUT_CLASS} value={values.productDepartment} onChange={(event) => update("productDepartment", event.target.value)} placeholder="Input department" />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <FieldLabel>Product Family</FieldLabel>
                          <Input className={STYLE_DIALOG_INPUT_CLASS} value={values.productFamily} onChange={(event) => update("productFamily", event.target.value)} placeholder="Input product family" />
                        </div>
                        <div className={STYLE_DIALOG_FIELD_CLASS}>
                          <FieldLabel>Item UOM</FieldLabel>
                          <AppSelect
                            value={values.itemUom || "none"}
                            onValueChange={(value) => update("itemUom", value === "none" ? "" : value)}
                            options={ITEM_UOM_OPTIONS}
                            triggerClassName={STYLE_DIALOG_INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="space-y-3 xl:col-start-4 xl:row-start-1 xl:row-span-3 xl:self-stretch">
                        <div className="flex h-full min-h-24 flex-col gap-1 border rounded-md justify-between p-2">
                          {imagePreviewUrl ? (
                            <div className="flex flex-1 justify-center items-center">
                              {/* eslint-disable-next-line @next/next/no-img-element -- O2S file URLs are not configured for next/image */}
                              <img
                                src={imagePreviewUrl}
                                alt="Uploaded style preview"
                                className="h-24 w-auto max-w-48 rounded object-contain min-h-full"
                              />
                            </div>
                          ) : (
                            <div className="flex flex-1 h-28 w-full items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-white/3 dark:text-slate-400">
                              No image uploaded yet.
                            </div>
                          )}

                          <Button
                            type="button"
                            variant="outline"
                            className="w-full rounded-xl"
                            onClick={() => imageInputRef.current?.click()}
                            disabled={imageUploading || loading || submitting}
                          >
                            {imageUploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                            Upload image
                          </Button>
                        </div>

                        <input
                          ref={imageInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(event) => {
                            void onImageUpload(event.currentTarget.files?.[0])
                            event.currentTarget.value = ""
                          }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <ChildMappingCard
                  sectionId="colors"
                  sectionRef={setSectionRef("colors")}
                  title="Color mappings"
                  addLabel="Add color"
                  placeholder="Search color"
                  values={values.colors}
                  loadItems={loadColorOptions}
                  onChange={(nextValues) => update("colors", nextValues)}
                />
                <ChildMappingCard
                  sectionId="sizes"
                  sectionRef={setSectionRef("sizes")}
                  title="Size mappings"
                  addLabel="Add size"
                  placeholder="Search size"
                  values={values.sizes}
                  loadItems={loadSizeOptions}
                  onChange={(nextValues) => update("sizes", nextValues)}
                />
                <Card
                  id="production-smv"
                  ref={setSectionRef("production-smv")}
                  className={APP_FORM_SECTION_CARD_CLASS}
                >
                  <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                    <CardTitle className="text-sm">Production / SMV</CardTitle>
                  </CardHeader>
                  <CardContent className="grid min-w-0 grid-cols-2 gap-3 px-3 pb-3 sm:gap-4 sm:px-4 xl:grid-cols-3">
                    {([
                      ["cmSewing", "CM Sewing"],
                      ["smvSewing", "SMV Sewing"],
                      ["smvSewingSideSeam", "SMV Sewing Side Seam"],
                      ["smvCutting", "SMV Cutting"],
                      ["smvCuttingSideSeam", "SMV Cutting Side Seam"],
                      ["smvFinishing", "SMV Finishing"],
                    ] as Array<[keyof StyleFormValues, string]>).map(([field, label]) => (
                      <div key={field} className={STYLE_DIALOG_FIELD_CLASS}>
                        <FieldLabel>{label}</FieldLabel>
                        <Input
                          className={STYLE_DIALOG_INPUT_CLASS}
                          value={String(values[field])}
                          onChange={(event) => update(field, event.target.value as never)}
                          inputMode="decimal"
                          placeholder="0"
                        />
                      </div>
                    ))}
                  </CardContent>
                </Card>
                <ChildMappingCard
                  sectionId="embellishments"
                  sectionRef={setSectionRef("embellishments")}
                  title="Embellishment mappings"
                  addLabel="Add embellishment"
                  placeholder="Search embellishment"
                  values={values.embellishments}
                  loadItems={loadEmbellishmentOptions}
                  onChange={(nextValues) => update("embellishments", nextValues)}
                />

                <Card
                  id="remarks-status"
                  ref={setSectionRef("remarks-status")}
                  className={APP_FORM_SECTION_CARD_CLASS}
                >
                  <CardHeader className={APP_FORM_SECTION_HEADER_CLASS}>
                    <CardTitle className="text-sm">Remarks / Status</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 px-3 pb-3 sm:px-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
                    <div className="min-w-0 space-y-2">
                      <FieldLabel>Remarks</FieldLabel>
                      <Textarea className="rounded-md text-sm" value={values.remarks} onChange={(event) => update("remarks", event.target.value)} rows={4} placeholder="Optional remarks" />
                    </div>
                    <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/3 sm:p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium">Active</p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Active styles can be selected in merchandising flows.</p>
                        </div>
                        <Switch className="shrink-0" checked={values.isActive} onCheckedChange={(checked) => update("isActive", checked)} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </fieldset>
            )}
          </div>
        </ScrollArea>
        </fieldset>
      </div>

      <div className="border-t border-slate-200/70 bg-white/80 px-4 py-2 dark:border-white/10 dark:bg-[#0a0d19]/95 sm:px-6">
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
          >
            {viewing ? "Close" : "Cancel"}
          </Button>
          {viewing && onEdit ? (
            <AppRecordViewActions onAddNew={onAddNew} onEdit={onEdit} disabled={loading} addNewClassName="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20" editClassName="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20" />
          ) : (
            <Button
              type="submit"
              disabled={loading || submitting || imageUploading}
              className="h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:min-w-0 sm:px-2 sm:text-xs/relaxed sm:w-20"
            >
              {submitting ? <Loader2 className="size-4 animate-spin sm:size-3.5" /> : <FileText className="size-4 sm:size-3.5" />}
              {mode === "create" ? "Save Style" : "Save Changes"}
            </Button>
          )}
        </DialogFooter>
      </div>
    </form>
  )
}

export function StyleFormDialog({ open, ...form }: StyleFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-xl border-slate-200/70 bg-slate-50 p-0 shadow-2xl dark:border-white/10 dark:bg-[#080a14] sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:max-w-7xl sm:rounded-lg">
        <StyleForm {...form} />
      </DialogContent>
    </Dialog>
  )
}
