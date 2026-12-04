"use client"

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type UIEvent,
  type WheelEvent,
} from "react"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { cn } from "@/lib/utils"

/**
 * The one dropdown look of every AppCombobox (new-page skill, R26): a list with small (rounded-lg) corners, a
 * border and a soft shadow, no header. Applied by default; a page passes no contentClassName for the look.
 */
export const APP_COMBOBOX_CONTENT_CLASS =
  "overflow-hidden rounded-lg border border-slate-200 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.14)] ring-1 ring-slate-950/5 backdrop-blur dark:border-white/10 dark:bg-slate-950/95 dark:shadow-[0_18px_45px_rgba(0,0,0,0.38)]"

export type AppComboboxOption = {
  label: string
  value: string
}

export type AppComboboxLoadParams = {
  query: string
  page: number
  limit: number
}

export type AppComboboxLoadResult<T extends AppComboboxOption> =
  | T[]
  | {
    items: T[]
    hasNextPage?: boolean
  }

type AppComboboxProps<T extends AppComboboxOption> = {
  items?: T[]
  value: T | null
  onValueChange: (value: T | null) => void
  loadItems?: (params: AppComboboxLoadParams) => Promise<AppComboboxLoadResult<T>>
  initialPage?: number
  initialLimit?: number
  searchLimit?: number
  searchDebounceMs?: number
  placeholder?: string
  loading?: boolean
  loadingMessage?: string
  emptyMessage?: string
  header?: ReactNode
  footer?: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
  showClear?: boolean
  className?: string
  inputClassName?: string
  contentClassName?: string
  listClassName?: string
  itemClassName?: string
  inputProps?: Omit<React.ComponentProps<typeof ComboboxInput>, "placeholder" | "className" | "disabled" | "showClear">
  isItemEqualToValue?: (item: T, value: T) => boolean
  renderItem?: (item: T) => ReactNode
}

export function AppCombobox<T extends AppComboboxOption>({
  items,
  value,
  onValueChange,
  loadItems,
  initialPage = 1,
  initialLimit = 20,
  searchLimit = 10,
  searchDebounceMs = 250,
  placeholder = "Search...",
  loading = false,
  loadingMessage = "Loading...",
  emptyMessage = "No results found.",
  header,
  footer,
  open,
  onOpenChange,
  disabled = false,
  showClear,
  className,
  inputClassName,
  contentClassName,
  listClassName,
  itemClassName,
  inputProps,
  isItemEqualToValue,
  renderItem,
}: AppComboboxProps<T>) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const generatedInputName = useId().replaceAll(":", "")
  const [inputValue, setInputValue] = useState(value?.label ?? "")
  const [remoteItems, setRemoteItems] = useState<T[]>(items ?? [])
  const [remoteLoading, setRemoteLoading] = useState(false)
  const [remoteError, setRemoteError] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const initialItemsRef = useRef<T[]>(items ?? [])
  const initialHasMoreRef = useRef(false)
  const hasLoadedInitialRef = useRef(false)
  const requestIdRef = useRef(0)
  const ignoreNextInputChangeRef = useRef(false)
  const optionCacheRef = useRef(new Map<string, T>())
  // Set when the user comes back to this tab: the options may have changed in another one (a lookup label's list-page
  // link opens its list in a new tab, where a record is added), so the next open loads them again.
  const optionsStaleRef = useRef(false)
  // The cached first page (shown for an empty search) is out of date: a search was reloaded after coming back.
  const initialItemsStaleRef = useRef(false)
  const resolvedOpen = open ?? uncontrolledOpen
  const resolvedDisabled = disabled || loading
  const resolvedShowClear = showClear ?? Boolean(value)
  const resolvedItems = loadItems ? remoteItems : items ?? []
  const resolvedItemValues = resolvedItems.map((item) => item.value)
  const resolvedLoading = loading || remoteLoading
  const inputElementId = inputProps?.id ?? `app-combobox-${generatedInputName}-input`

  const findResolvedItem = useCallback(
    (itemValue: string | null | undefined) => {
      if (!itemValue) {
        return null
      }

      if (value?.value === itemValue) {
        return value
      }

      return resolvedItems.find((item) => item.value === itemValue) ?? optionCacheRef.current.get(itemValue) ?? null
    },
    [resolvedItems, value],
  )

  useEffect(() => {
    setInputValue(value?.label ?? "")
    if (value?.value) {
      optionCacheRef.current.set(value.value, value)
    }
  }, [value?.label, value?.value])

  useEffect(() => {
    for (const item of resolvedItems) {
      optionCacheRef.current.set(item.value, item)
    }
  }, [resolvedItems])

  const runLoad = useCallback(
    async (query: string, page: number, limit: number, replace = true) => {
      if (!loadItems) {
        return
      }

      const requestId = requestIdRef.current + 1
      requestIdRef.current = requestId
      setRemoteLoading(true)
      setRemoteError("")

      try {
        const result = await loadItems({ query, page, limit })
        const nextItems = Array.isArray(result) ? result : result.items
        const nextHasNextPage = Array.isArray(result) ? false : Boolean(result.hasNextPage)

        if (requestId !== requestIdRef.current) {
          return
        }

        if (!query.trim() && page === initialPage && limit === initialLimit) {
          initialItemsRef.current = nextItems
          initialHasMoreRef.current = nextHasNextPage
          hasLoadedInitialRef.current = true
        }

        for (const item of nextItems) {
          optionCacheRef.current.set(item.value, item)
        }

        setCurrentPage(page)
        setHasMore(nextHasNextPage)
        setRemoteItems((currentItems) => (replace ? nextItems : [...currentItems, ...nextItems]))
      } catch (caughtError) {
        if (requestId !== requestIdRef.current) {
          return
        }

        setRemoteError(
          caughtError instanceof Error
            ? caughtError.message
            : "Unable to load combobox options right now.",
        )
        setRemoteItems([])
      } finally {
        if (requestId === requestIdRef.current) {
          setRemoteLoading(false)
        }
      }
    },
    [initialLimit, initialPage, loadItems],
  )

  useEffect(() => {
    if (!loadItems) {
      return
    }

    const markStale = () => {
      if (document.visibilityState === "visible") {
        optionsStaleRef.current = true
      }
    }

    document.addEventListener("visibilitychange", markStale)
    window.addEventListener("focus", markStale)

    return () => {
      document.removeEventListener("visibilitychange", markStale)
      window.removeEventListener("focus", markStale)
    }
  }, [loadItems])

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen && loadItems && optionsStaleRef.current) {
        optionsStaleRef.current = false
        const trimmedQuery = searchQuery.trim()
        // a search typed now: reload it, and the first page too once the search is cleared
        initialItemsStaleRef.current = Boolean(trimmedQuery)
        void runLoad(trimmedQuery, initialPage, trimmedQuery ? searchLimit : initialLimit, true)
      }

      ;(onOpenChange ?? setUncontrolledOpen)(nextOpen)
    },
    [initialLimit, initialPage, loadItems, onOpenChange, runLoad, searchLimit, searchQuery],
  )

  useEffect(() => {
    if (!loadItems) {
      return
    }

    const timeout = window.setTimeout(() => {
      void runLoad("", initialPage, initialLimit, true)
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [initialLimit, initialPage, loadItems, runLoad])

  useEffect(() => {
    if (!resolvedOpen || resolvedDisabled) {
      return
    }

    const expectedInputValue = value?.label ?? ""
    const timeout = window.setTimeout(() => {
      const inputElement = document.getElementById(inputElementId)

      if (inputElement instanceof HTMLInputElement) {
        inputElement.focus()

        if (inputElement.value === expectedInputValue) {
          inputElement.select()
        }
      }
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [inputElementId, resolvedDisabled, resolvedOpen, value?.label])

  useEffect(() => {
    if (!loadItems) {
      return
    }

    const trimmedQuery = searchQuery.trim()

    if (!trimmedQuery) {
      if (initialItemsStaleRef.current) {
        const timeout = window.setTimeout(() => {
          initialItemsStaleRef.current = false
          void runLoad("", initialPage, initialLimit, true)
        }, 0)

        return () => window.clearTimeout(timeout)
      }

      if (hasLoadedInitialRef.current) {
        const timeout = window.setTimeout(() => {
          setRemoteItems(initialItemsRef.current)
          setRemoteError("")
          setHasMore(initialHasMoreRef.current)
          setCurrentPage(initialPage)
        }, 0)

        return () => window.clearTimeout(timeout)
      }

      return
    }

    const timeout = window.setTimeout(() => {
      void runLoad(trimmedQuery, 1, searchLimit, true)
    }, searchDebounceMs)

    return () => window.clearTimeout(timeout)
  }, [initialLimit, initialPage, loadItems, runLoad, searchDebounceMs, searchLimit, searchQuery])

  const handleListScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      if (!loadItems || remoteLoading || !hasMore) {
        return
      }

      const element = event.currentTarget
      const remaining = element.scrollHeight - element.scrollTop - element.clientHeight

      if (remaining > 24) {
        return
      }

      const trimmedQuery = searchQuery.trim()
      const nextPage = currentPage + 1
      void runLoad(trimmedQuery, nextPage, trimmedQuery ? searchLimit : initialLimit, false)
    },
    [currentPage, hasMore, initialLimit, loadItems, remoteLoading, runLoad, searchLimit, searchQuery],
  )

  const handleListWheel = useCallback((event: WheelEvent<HTMLDivElement>) => {
    const element = event.currentTarget

    if (element.scrollHeight <= element.clientHeight) {
      return
    }

    const previousScrollTop = element.scrollTop
    element.scrollTop += event.deltaY

    if (element.scrollTop !== previousScrollTop) {
      event.stopPropagation()
    }
  }, [])

  const handleInputValueChange = useCallback(
    (nextInputValue: string) => {
      if (ignoreNextInputChangeRef.current) {
        ignoreNextInputChangeRef.current = false
        return
      }

      setInputValue(nextInputValue)

      if (loadItems) {
        setSearchQuery(nextInputValue)
      }
    },
    [loadItems],
  )

  const handleValueChange = useCallback(
    (nextValue: string | null) => {
      const normalizedValue = findResolvedItem(nextValue)

      onValueChange(normalizedValue)
      ignoreNextInputChangeRef.current = true
      window.setTimeout(() => {
        ignoreNextInputChangeRef.current = false
      }, 0)
      setInputValue(normalizedValue?.label ?? "")
      setSearchQuery("")
    },
    [findResolvedItem, onValueChange],
  )

  const commitValue = useCallback(
    (nextValue: T | null) => {
      onValueChange(nextValue)
      ignoreNextInputChangeRef.current = true
      window.setTimeout(() => {
        ignoreNextInputChangeRef.current = false
      }, 0)
      setInputValue(nextValue?.label ?? "")
      setSearchQuery("")
      handleOpenChange(false)
    },
    [handleOpenChange, onValueChange],
  )

  return (
    <Combobox
      open={resolvedOpen}
      onOpenChange={handleOpenChange}
      items={resolvedItemValues}
      value={value?.value ?? null}
      inputValue={inputValue}
      onInputValueChange={handleInputValueChange}
      onValueChange={handleValueChange}
      itemToStringLabel={(itemValue) => findResolvedItem(itemValue)?.label ?? itemValue}
      itemToStringValue={(itemValue) => itemValue}
      isItemEqualToValue={(itemValue, currentValue) => itemValue === currentValue}
    >
      <ComboboxInput
        {...inputProps}
        id={inputElementId}
        placeholder={resolvedLoading ? loadingMessage : placeholder}
        name={inputProps?.name ?? `app-combobox-${generatedInputName}`}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-autocomplete="list"
        data-1p-ignore="true"
        data-autocompletion="off"
        data-bwignore="true"
        data-form-type="other"
        data-lpignore="true"
        className={cn("w-full", inputClassName, className)}
        disabled={resolvedDisabled}
        showClear={resolvedShowClear}
      />
      <ComboboxContent className={cn("flex max-h-80 flex-col overflow-hidden", APP_COMBOBOX_CONTENT_CLASS, contentClassName)}>
        {header}
        <ComboboxEmpty className="py-5 text-xs">{resolvedLoading ? loadingMessage : remoteError || emptyMessage}</ComboboxEmpty>
        <ComboboxList
          className={cn("min-h-0 max-h-56 flex-1 overflow-y-auto overscroll-contain", listClassName)}
          onScroll={handleListScroll}
          onWheel={handleListWheel}
        >
          {(itemValue) => {
            const item = findResolvedItem(itemValue)

            if (!item) {
              return null
            }

            return (
            <ComboboxItem
              key={item.value}
              value={item.value}
              onPointerDownCapture={() => {
                commitValue(item)
              }}
              onClickCapture={() => {
                commitValue(item)
              }}
              className={cn("cursor-pointer px-3 py-2 text-xs font-medium", itemClassName)}
            >
              {renderItem ? renderItem(item) : item.label}
            </ComboboxItem>
            )
          }}
        </ComboboxList>
        {footer}
      </ComboboxContent>
    </Combobox>
  )
}
