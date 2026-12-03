// The section cards of a big entry / edit dialog (Job, Order Placement, Style, GMT costing / budget / booking):
// one set of classes so every editor's sections are equally compact (new-page skill, R22).

/**
 * A section card. `gap-0 py-0` drops the shared Card's own `gap-4 py-4`, which would add 16px above the title and
 * 16px between the header and the body on top of the header's padding.
 */
export const APP_FORM_SECTION_CARD_CLASS =
  "max-w-full min-w-0 scroll-mt-3 gap-0 overflow-hidden rounded-lg border-slate-200/70 bg-white/75 py-0 shadow-none dark:border-white/10 dark:bg-[#17131d]/80"

/** A section's header bar: one compact row, the title on the left and its buttons level with it on the right. */
export const APP_FORM_SECTION_HEADER_CLASS = "flex flex-row flex-wrap items-center justify-between gap-2 px-4 py-1.5"

/** The same header with a line under it (the Card header's own `[.border-b]:pb-4` is overridden). */
export const APP_FORM_SECTION_HEADER_BORDERED_CLASS = `${APP_FORM_SECTION_HEADER_CLASS} border-b border-slate-200/70 dark:border-white/10 [.border-b]:pb-1.5`

/** A section's body under a plain header: no top padding (the header's bottom padding is the gap). */
export const APP_FORM_SECTION_BODY_CLASS = "max-w-full min-w-0 px-3 pb-3 sm:px-4"

/**
 * A button in a section header (Add row, Bulk actions, Export, PO Summary, AI Assist, Calculation …): use it with
 * `variant="outline" size="sm"` (h-6, px-2, text-xs) and a `size-3` icon, as GMT costing's Add row / Bulk actions.
 * The upload menu takes the same size with `AppBulkUploadMenu compact`.
 */
export const APP_FORM_SECTION_BUTTON_CLASS = "rounded-lg"
