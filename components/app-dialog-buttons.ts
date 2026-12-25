// R16 + R30: the HR kit's dialog footer. From `sm` up the buttons sit in equal grid columns as wide as the longest label
// (at least 80px); on a phone they are full size and stacked. Other dialogs: each button at least 80px, as wide as its label.

/** On `DialogFooter` / `AlertDialogFooter`. */
export const APP_DIALOG_BUTTONS_CLASS = "sm:ml-auto sm:grid sm:w-fit sm:auto-cols-fr sm:grid-flow-col"
/** Cancel, Close, Add New. */
export const APP_DIALOG_CANCEL_BUTTON_CLASS =
  "h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:w-full sm:min-w-20 sm:px-3 sm:text-xs/relaxed"
/** The main button: Save, Edit, Delete, Restore. */
export const APP_DIALOG_SAVE_BUTTON_CLASS =
  "h-9 min-w-28 rounded-xl px-4 text-sm sm:h-7 sm:w-full sm:min-w-20 sm:px-3 sm:text-xs/relaxed"
