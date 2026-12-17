import { RefreshCcw } from "lucide-react"

import { AppActionButton, type AppActionButtonProps } from "./app-action-button"

type AppRefreshButtonProps = Omit<AppActionButtonProps, "icon" | "children"> & {
  title: string
  triggerRefresh: () => void
}

/** The page header's Refresh: the shared AppActionButton (R35). */
export default function AppRefreshButton({ title, triggerRefresh, ...props }: AppRefreshButtonProps) {
  return (
    <AppActionButton icon={<RefreshCcw />} onClick={triggerRefresh} {...props}>
      {title}
    </AppActionButton>
  )
}
