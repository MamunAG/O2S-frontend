"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, toast, type ExternalToast, type ToasterProps } from "sonner"
import { CheckCircleIcon, InfoIcon, WarningIcon, XCircleIcon, SpinnerIcon } from "@phosphor-icons/react"

import { rememberError } from "@/lib/last-error"

// Where toasts appear (rule R12 in the new-page skill, 2026-12-17): a success at the bottom middle; an error and every
// other toast (warning, info, loading, plain) at the top middle, where it is seen. The Toaster's position is the top
// middle; toast.success defaults to the bottom middle here, once, for every import of `toast` from "sonner", so screens
// call it as usual. A toast that passes its own `position` keeps it.
export const DEFAULT_TOAST_POSITION = "top-center" as const
export const SUCCESS_TOAST_POSITION = "bottom-center" as const

type ToastFn = (message: Parameters<typeof toast.success>[0], data?: ExternalToast) => string | number
const patched = Symbol.for("o2s.toast.successPosition")
const toastRecord = toast as unknown as Record<string | symbol, unknown>
if (!toastRecord[patched]) {
  toastRecord[patched] = true
  const original: ToastFn = toast.success
  toast.success = (message, data) => original(message, { position: SUCCESS_TOAST_POSITION, ...data })
  // The help assistant offers to explain the last error shown (lib/last-error.ts).
  const originalError: ToastFn = toast.error
  toast.error = (message, data) => {
    rememberError(message)
    return originalError(message, data)
  }
}

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position={DEFAULT_TOAST_POSITION}
      className="toaster group"
      icons={{
        success: (
          <CheckCircleIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <WarningIcon className="size-4" />
        ),
        error: (
          <XCircleIcon className="size-4" />
        ),
        loading: (
          <SpinnerIcon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
