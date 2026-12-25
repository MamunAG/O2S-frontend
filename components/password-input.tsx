"use client"

import { useState, type ComponentProps } from "react"
import { Eye, EyeOff } from "lucide-react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type PasswordInputProps = Omit<ComponentProps<"input">, "type"> & {
  /** Render a bare <input> styled only by className (the auth pages) instead of the shared Input. */
  plain?: boolean
}

/** A password field with an eye button that shows or hides what was typed. Label it with htmlFor, not by wrapping. */
export function PasswordInput({ plain = false, className, disabled, ...props }: PasswordInputProps) {
  const [shown, setShown] = useState(false)
  const Field = plain ? "input" : Input
  const label = shown ? "Hide password" : "Show password"

  return (
    <div className="relative">
      <Field
        {...props}
        type={shown ? "text" : "password"}
        disabled={disabled}
        // Edge draws its own eye on password fields: hide it, or there would be two
        className={cn(className, "pr-10 [&::-ms-reveal]:hidden")}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => setShown((current) => !current)}
        aria-label={label}
        title={label}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-md text-slate-500 outline-none transition hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-300 disabled:pointer-events-none disabled:opacity-50 dark:text-slate-400 dark:hover:text-white dark:focus-visible:ring-white/20"
      >
        {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}
