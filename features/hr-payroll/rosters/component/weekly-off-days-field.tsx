"use client"

import { Button } from "@/components/ui/button"
import { HR_FIELD_LABEL_CLASS } from "../../shared/hr-form-dialog"
import { WEEK_DAYS } from "../roster.types"

/** The weekly-off days as toggles, shared by the roster form and Bulk assign. */
export function WeeklyOffDaysField({
  value,
  disabled,
  onChange,
}: {
  value: number[]
  disabled?: boolean
  onChange: (days: number[]) => void
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <label className={HR_FIELD_LABEL_CLASS}>Weekly-off days *</label>
      <div className="flex flex-wrap gap-1">
        {WEEK_DAYS.map((label, day) => {
          const on = value.includes(day)
          return (
            <Button
              key={label}
              type="button"
              size="sm"
              variant={on ? "default" : "outline"}
              aria-pressed={on}
              disabled={disabled}
              className="h-7 min-w-11 rounded-lg px-2 text-xs"
              onClick={() => onChange(on ? value.filter((item) => item !== day) : [...value, day].sort())}
            >
              {label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
