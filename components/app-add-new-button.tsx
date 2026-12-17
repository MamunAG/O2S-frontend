import { Plus } from "lucide-react"

import { AppActionButton, type AppActionButtonProps } from "./app-action-button"

type AppAddNewButtonProps = Omit<AppActionButtonProps, "icon" | "children"> & {
  title: string
  openCreateDialog: () => void
}

/** The page header's New: the shared AppActionButton (R35), filled. */
export default function AppAddNewButton({ title, openCreateDialog, variant = "default", ...props }: AppAddNewButtonProps) {
  return (
    <AppActionButton icon={<Plus />} variant={variant} onClick={openCreateDialog} {...props}>
      {title}
    </AppActionButton>
  )
}
