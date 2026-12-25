"use client"

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { AppReportToolbar } from "@/components/app-report-toolbar"
import {
  AppCombobox,
  type AppComboboxLoadParams,
  type AppComboboxOption,
} from "@/components/app-combobox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"

import type { JobPoSummaryResult } from "../job.types"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const PO_SUMMARY_COLUMNS: AppGridColumn[] = [
  { id: "jobNo", width: 120 },
  { id: "po", width: 140 },
  { id: "style", width: 160 },
  { id: "size", width: 90 },
  { id: "color", width: 110 },
  { id: "qty", width: 80 },
  { id: "fob", width: 80 },
  { id: "totalFob", width: 100 },
  { id: "cm", width: 80 },
  { id: "delivery", width: 110 },
  { id: "cutting", width: 100 },
  { id: "remarks", width: 180 },
  { id: "company", width: 140 },
  { id: "buyer", width: 140 },
  { id: "status", width: 90 },
]

type JobPoSummaryDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  loadRecentPoOptions: (limit: number) => Promise<PoSummaryOption[]>
  initialPoNumbers?: string[] | null
  initialPoNumber?: string | null
  onSearch: (poNumber: string) => Promise<JobPoSummaryResult>
  /** Downloads the search as an .xlsx; the caller shows its own success or failure. */
  onExport: (poNumber: string) => Promise<void>
}

type PoSummaryOption = AppComboboxOption & {
  jobCount: number
  rowCount: number
}

function formatSummaryNumber(value: number | string | null | undefined) {
  const numberValue = Number(value)

  if (!Number.isFinite(numberValue)) {
    return "0"
  }

  if (Number.isInteger(numberValue)) {
    return String(numberValue)
  }

  return numberValue.toFixed(2).replace(/\.?0+$/, "")
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "-"
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString()
}

export function JobPoSummaryDialog({
  open,
  onOpenChange,
  loadRecentPoOptions,
  initialPoNumbers,
  initialPoNumber,
  onSearch,
  onExport,
}: JobPoSummaryDialogProps) {
  const [exporting, setExporting] = useState(false)
  const [poComboboxOpen, setPoComboboxOpen] = useState(false)
  const [result, setResult] = useState<JobPoSummaryResult | null>(null)
  const [error, setError] = useState("")

  const initialPoChoices = useMemo(() => {
    const source = (initialPoNumbers?.length ? initialPoNumbers : initialPoNumber ? [initialPoNumber] : [])
      .map((value) => value.trim())
      .filter((value): value is string => Boolean(value))

    return [...new Set(source)]
  }, [initialPoNumber, initialPoNumbers])

  // Mounted only while open (both callers), so the picked PO starts from the props: no reset in an effect.
  const [selectedPoOption, setSelectedPoOption] = useState<PoSummaryOption | null>(() =>
    initialPoChoices.length === 1
      ? { label: initialPoChoices[0], value: initialPoChoices[0], jobCount: 0, rowCount: 0 }
      : null,
  )
  // A single PO handed in loads at once (no Search button), so it starts as loading.
  const [loading, setLoading] = useState(() => initialPoChoices.length === 1)
  const [searched, setSearched] = useState(() => initialPoChoices.length === 1)
  // The latest load wins: picking another PO while one loads drops the older answer.
  const requestIdRef = useRef(0)

  const loadPoOptions = useCallback(
    async ({
      query,
      limit,
    }: AppComboboxLoadParams): Promise<{ items: PoSummaryOption[]; hasNextPage: boolean }> => {
      const searchQuery = query.trim()

      if (!searchQuery) {
        return { items: await loadRecentPoOptions(limit), hasNextPage: false }
      }

      const summary = await onSearch(searchQuery)

      return {
        items: summary.groups.map((group) => ({
          label: group.poNumber,
          value: group.poNumber,
          jobCount: group.jobCount,
          rowCount: group.rowCount,
        })),
        hasNextPage: false,
      }
    },
    [loadRecentPoOptions, onSearch]
  )

  const submitPoSummarySearch = useCallback(
    async (nextSearchText: string) => {
      const normalizedSearchText = nextSearchText.trim()

      if (!normalizedSearchText) {
        setError("Please enter a PO number to view the summary.")
        setResult(null)
        setSearched(false)
        return
      }

      const requestId = ++requestIdRef.current
      setLoading(true)
      setError("")
      setSearched(true)

      try {
        const summary = await onSearch(normalizedSearchText)
        if (requestId === requestIdRef.current) setResult(summary)
      } catch (caughtError) {
        if (requestId !== requestIdRef.current) return
        setResult(null)
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Unable to load PO summary right now."
        )
      } finally {
        if (requestId === requestIdRef.current) setLoading(false)
      }
    },
    [onSearch]
  )

  // Mounted only while open: the single PO handed in loads once; state is set only when the answer arrives (R2).
  // useEffectEvent: the parent's onSearch is a new function each render, which must not load it again.
  const [autoLoadPoNumber] = useState(() => (initialPoChoices.length === 1 ? initialPoChoices[0] : ""))
  const loadInitialPo = useEffectEvent((poNumber: string) => {
    const requestId = ++requestIdRef.current
    onSearch(poNumber)
      .then((summary) => {
        if (requestId === requestIdRef.current) setResult(summary)
      })
      .catch((caughtError: unknown) => {
        if (requestId !== requestIdRef.current) return
        setResult(null)
        setError(caughtError instanceof Error ? caughtError.message : "Unable to load PO summary right now.")
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false)
      })
  })
  useEffect(() => {
    if (!autoLoadPoNumber) return
    loadInitialPo(autoLoadPoNumber)
    return () => {
      requestIdRef.current += 1
    }
  }, [autoLoadPoNumber])

  function handlePoBadgeClick(poNumber: string) {
    if (loading) {
      return
    }

    setSelectedPoOption({
      label: poNumber,
      value: poNumber,
      jobCount: 0,
      rowCount: 0,
    })
    setPoComboboxOpen(false)
    setError("")
    void submitPoSummarySearch(poNumber)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="left-1/2 top-1/2 grid h-[min(92dvh,760px)] max-h-[90dvh] sm:max-h-[92dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] -translate-x-1/2 -translate-y-1/2 grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-lg p-0 sm:h-[min(86dvh,720px)] sm:w-[min(980px,calc(100vw-2rem))] sm:max-w-[min(980px,calc(100vw-2rem))] xl:w-[min(1080px,calc(100vw-3rem))] xl:max-w-[min(1080px,calc(100vw-3rem))] 2xl:w-[min(1180px,calc(100vw-4rem))] 2xl:max-w-[min(1180px,calc(100vw-4rem))]">
        <DialogHeader className="min-w-0 gap-0.5 border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
          <DialogTitle>PO Summary</DialogTitle>
          <DialogDescription className="max-w-full">
            সেভ করা PO নম্বর খুঁজে তার লাইনগুলো মিলিয়ে দেখুন।
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 border-b border-slate-200/70 px-4 py-3 dark:border-white/10">
          <div className="space-y-1.5">
            <Label htmlFor="job-po-summary-search" className="text-xs">
              PO Number
            </Label>
            <div className="flex min-w-0 items-center gap-2">
              <div className="min-w-0 flex-1">
                <AppCombobox<PoSummaryOption>
                  open={poComboboxOpen}
                  onOpenChange={setPoComboboxOpen}
                  value={selectedPoOption}
                  onValueChange={(option) => {
                    setSelectedPoOption(option)
                    setError("")
                    if (!option) {
                      // Cleared: drop any load still running and the shown summary.
                      requestIdRef.current += 1
                      setLoading(false)
                      setSearched(false)
                      setResult(null)
                      return
                    }
                    // Picking a PO loads its summary at once: no Search button.
                    void submitPoSummarySearch(option.value)
                  }}
                  loadItems={loadPoOptions}
                  initialLimit={10}
                  searchLimit={10}
                  placeholder="Search PO number"
                  emptyMessage="Type a PO number to search saved entries."
                  loadingMessage="Searching PO numbers..."
                  showClear={Boolean(selectedPoOption)}
                  inputClassName="h-7 rounded-md px-2 text-xs"
                  inputProps={{ id: "job-po-summary-search" }}
                  renderItem={(item) => (
                    <div className="flex w-full min-w-0 items-center justify-between gap-3">
                      <span className="min-w-0 truncate">{item.label}</span>
                      <span className="shrink-0 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {item.jobCount} job{item.jobCount === 1 ? "" : "s"} -{" "}
                        {item.rowCount} row{item.rowCount === 1 ? "" : "s"}
                      </span>
                    </div>
                  )}
                />
              </div>
              {loading ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-slate-500" aria-label="Loading PO summary" />
              ) : null}
            </div>
            {initialPoChoices.length > 1 ? (
              <div className="flex flex-wrap gap-2 pt-2">
                {initialPoChoices.map((poNumber) => (
                  <Badge asChild key={poNumber} variant="secondary">
                    <button
                      type="button"
                      className="cursor-pointer"
                      onClick={() => handlePoBadgeClick(poNumber)}
                      disabled={loading}
                    >
                      {poNumber}
                    </button>
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
          {error ? (
            <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              {error}
            </div>
          ) : null}
        </div>

        {/* R20: the report's toolbar, under the search and above the results (they scroll, it stays). */}
        <AppReportToolbar
          className="px-4"
          summary={
            result && result.groups.length > 0
              ? `${result.totalPoCount} PO${result.totalPoCount === 1 ? "" : "s"} · ${result.totalJobCount} job${result.totalJobCount === 1 ? "" : "s"} · ${result.totalRowCount} line${result.totalRowCount === 1 ? "" : "s"}`
              : "Pick a PO number to export or print its summary."
          }
          disabled={!result || result.groups.length === 0 || loading}
          exporting={exporting}
          onExportExcel={async () => {
            if (!result) return
            setExporting(true)
            try {
              await onExport(result.search)
            } finally {
              setExporting(false)
            }
          }}
        />

        <ScrollArea
          className="app-print-area min-h-0 min-w-0 max-w-full overflow-hidden"
          viewportClassName="overflow-x-hidden [&>div]:!block [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full"
        >
          <div className="w-full max-w-full min-w-0 space-y-3 overflow-x-hidden p-3 sm:p-4">
            {result ? (
              <>
                <h2 className="hidden text-base font-semibold print:block">PO Summary: {result.search}</h2>
                <div className="grid min-w-0 grid-cols-1 gap-2 min-[420px]:grid-cols-2 md:grid-cols-4">
                  <SummaryTile label="Jobs" value={result.totalJobCount} />
                  <SummaryTile
                    label="Total Qty"
                    value={formatSummaryNumber(result.totalQuantity)}
                  />
                  <SummaryTile
                    label="Total FOB"
                    value={formatSummaryNumber(result.totalFob)}
                  />
                  <SummaryTile
                    label="Total CM"
                    value={formatSummaryNumber(result.totalCm)}
                  />
                </div>

                {result.groups.length ? (
                  result.groups.map((group) => (
                    <div
                      key={group.poNumber}
                      className="max-w-full min-w-0 overflow-hidden rounded-lg border border-slate-200/70 bg-white/75 dark:border-white/10 dark:bg-[#17131d]/80"
                    >
                      <div className="flex flex-col gap-2 border-b border-slate-200/70 px-3 py-2 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-semibold">
                            {group.poNumber}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {group.jobCount} job
                            {group.jobCount === 1 ? "" : "s"} ·{" "}
                            {group.rowCount} row
                            {group.rowCount === 1 ? "" : "s"} found
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                          <Badge variant="secondary">
                            Qty {formatSummaryNumber(group.totalQuantity)}
                          </Badge>
                          <Badge variant="secondary">
                            FOB {formatSummaryNumber(group.totalFob)}
                          </Badge>
                          <Badge variant="secondary">
                            CM {formatSummaryNumber(group.totalCm)}
                          </Badge>
                        </div>
                      </div>

                      <div className="max-w-full min-w-0 overflow-x-auto">
                        <AppGridTable gridId="job-po-summary" columns={PO_SUMMARY_COLUMNS} className="border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200/70 dark:border-white/10">
                              <AppGridTh column="jobNo" className="px-2 py-2 text-left font-medium">
                                Job No
                              </AppGridTh>
                              <AppGridTh column="po" className="px-2 py-2 text-left font-medium">
                                PO Number
                              </AppGridTh>
                              <AppGridTh column="style" className="px-2 py-2 text-left font-medium">
                                Style
                              </AppGridTh>
                              <AppGridTh column="size" className="px-2 py-2 text-left font-medium">
                                Size
                              </AppGridTh>
                              <AppGridTh column="color" className="px-2 py-2 text-left font-medium">
                                Color
                              </AppGridTh>
                              <AppGridTh column="qty" className="px-2 py-2 text-right font-medium">
                                Qty
                              </AppGridTh>
                              <AppGridTh column="fob" className="px-2 py-2 text-right font-medium">
                                FOB
                              </AppGridTh>
                              <AppGridTh column="totalFob" className="px-2 py-2 text-right font-medium">
                                Total FOB
                              </AppGridTh>
                              <AppGridTh column="cm" className="px-2 py-2 text-right font-medium">
                                CM/Dzn
                              </AppGridTh>
                              <AppGridTh column="delivery" className="px-2 py-2 text-left font-medium">
                                Delivery
                              </AppGridTh>
                              <AppGridTh column="cutting" className="px-2 py-2 text-right font-medium">
                                Cutting Limit %
                              </AppGridTh>
                              <AppGridTh column="remarks" className="px-2 py-2 text-left font-medium">
                                Remarks
                              </AppGridTh>
                              <AppGridTh column="company" className="px-2 py-2 text-left font-medium">
                                Company
                              </AppGridTh>
                              <AppGridTh column="buyer" className="px-2 py-2 text-left font-medium">
                                Buyer
                              </AppGridTh>
                              <AppGridTh column="status" className="px-2 py-2 text-left font-medium">
                                Status
                              </AppGridTh>
                            </tr>
                          </thead>
                          <tbody>
                            {group.rows.map((row) => (
                              <tr
                                key={row.id}
                                className="border-b border-slate-100 last:border-b-0 dark:border-white/10"
                              >
                                <td className="px-2 py-2">{row.jobNo}</td>
                                <td className="px-2 py-2">{row.poNumber}</td>
                                <td className="px-2 py-2">
                                  <div className="font-medium">
                                    {row.styleNo}
                                  </div>
                                  {row.styleName ? (
                                    <div className="text-slate-500 dark:text-slate-400">
                                      {row.styleName}
                                    </div>
                                  ) : null}
                                </td>
                                <td className="px-2 py-2">{row.sizeName}</td>
                                <td className="px-2 py-2">{row.colorName}</td>
                                <td className="px-2 py-2 text-right">
                                  {formatSummaryNumber(row.quantity)}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  {formatSummaryNumber(row.fob)}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  {formatSummaryNumber(row.totalFob)}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  {formatSummaryNumber(row.cmPerDzn)}
                                </td>
                                <td className="px-2 py-2">
                                  {formatDate(row.deliveryDate)}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  {formatSummaryNumber(
                                    row.cuttingLimitPercentage
                                  )}
                                </td>
                                <td className="px-2 py-2">
                                  {row.remarks || "-"}
                                </td>
                                <td className="px-2 py-2">
                                  {row.companyName}
                                </td>
                                <td className="px-2 py-2">{row.buyerName}</td>
                                <td className="px-2 py-2">
                                  <Badge
                                    variant={
                                      row.isActive ? "secondary" : "outline"
                                    }
                                  >
                                    {row.isActive ? "Active" : "Inactive"}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </AppGridTable>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptySummary search={result.search} />
                )}
              </>
            ) : searched && !loading && !error ? (
              <EmptySummary search={selectedPoOption?.label ?? ""} />
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200/70 px-4 py-10 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                Pick a PO number to review saved entry coverage.
              </div>
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="flex-col-reverse gap-2 border-t border-slate-200/70 px-6 py-2 sm:flex-row sm:justify-end print:hidden dark:border-white/10">
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-24 rounded-xl px-4 text-sm sm:h-7 sm:min-w-20 sm:px-2 sm:text-xs/relaxed"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function SummaryTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 rounded-md border border-slate-200/70 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-1 min-w-0 break-words text-sm font-semibold text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  )
}

function EmptySummary({ search }: { search: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200/70 px-4 py-10 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
      No saved PO details found for &ldquo;{search.trim()}&rdquo;.
    </div>
  )
}

