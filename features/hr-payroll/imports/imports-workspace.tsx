"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"

import { ActiveImportsSection } from "./component/active-imports-section"
import { FailedImportsSection } from "./component/failed-imports-section"
import { ImportFormDialog } from "./component/import-form-dialog"
import { EMPTY_IMPORT_VALUES, type ImportFormValues, type ImportJobPage, type ImportJobRow } from "./import.types"
import { hrRequest } from "../shared/hr-api"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"
import { useHrLoad } from "../shared/use-hr-load"
import { useHrWorkspace } from "../shared/use-hr-workspace"

const EMPTY: ImportJobRow[] = []
const FAILED_PAGE_SIZE = 5
// The jobs API pages at most 100 a page; the latest 100 are split into the two lists here.
const LATEST = 100

function pageOf<T>(rows: T[], page: number, size: number) {
  return rows.slice((page - 1) * size, page * size)
}

export function ImportsWorkspace({ apiUrl }: { apiUrl: string }) {
  const { organizationId, context, handleError, refreshVersion, triggerRefresh } = useHrWorkspace(apiUrl)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [failedPage, setFailedPage] = useState(1)

  const key = organizationId ? JSON.stringify([organizationId, refreshVersion]) : null
  const { data: jobs, loading } = useHrLoad<ImportJobRow[]>(
    key,
    async () => (await hrRequest<ImportJobPage>(context(), "/api/v1/hr/imports/jobs", { query: { page: 1, limit: LATEST } })).items ?? [],
    EMPTY,
    (caught) => handleError(caught, "Unable to load the import jobs."),
  )
  const active = useMemo(() => jobs.filter((item) => item.status !== "FAILED"), [jobs])
  const failed = useMemo(() => jobs.filter((item) => item.status === "FAILED"), [jobs])

  // --- the dialog: upload, then (R32) the queued job; View opens a job the same way ---
  const [dialogOpen, setDialogOpen] = useState(false)
  const [values, setValues] = useState<ImportFormValues>(EMPTY_IMPORT_VALUES)
  const [viewed, setViewed] = useState<ImportJobRow | null>(null)
  const [dialogLoading, setDialogLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  async function view(id: string) {
    setDialogLoading(true)
    try {
      setViewed(await hrRequest<ImportJobRow>(context(), `/api/v1/hr/imports/jobs/${id}`))
    } catch (caught) {
      setError(handleError(caught, "Unable to load the import job.", false))
    } finally {
      setDialogLoading(false)
    }
  }

  function openCreate() {
    setValues(EMPTY_IMPORT_VALUES)
    setViewed(null)
    setError("")
    setDialogOpen(true)
  }

  function openView(row: ImportJobRow) {
    setViewed(row)
    setError("")
    setDialogOpen(true)
    void view(row.id)
  }

  async function submit() {
    if (!(values.file instanceof File)) {
      setError("Select an .xlsx or .csv file to import.")
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const body = new FormData()
      body.append("file", values.file)
      const job = await hrRequest<ImportJobRow>(context(), `/api/v1/hr/imports/${values.type}`, { method: "POST", body })
      toast.success("HR import queued successfully.")
      triggerRefresh()
      setViewed(job)
      await view(job.id)
    } catch (caught) {
      setError(handleError(caught, "Unable to queue the HR import.", false))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <HrWorkspaceLayout>
      <HrPageHeader
        title="HR Imports"
        description="কর্মীর তথ্য, ছুটির ব্যালান্স, ঋণ, বেতন কাঠামো আর পেরোল ওপেনিং Excel থেকে যাচাই করে ইমপোর্ট করুন।"
        badges={[
          { label: `${jobs.length} latest jobs`, variant: "secondary" },
          { label: `${jobs.filter((item) => item.status === "COMPLETED").length} completed` },
          { label: `${failed.length} failed` },
        ]}
        onRefresh={triggerRefresh}
        onCreate={openCreate}
        createLabel="New import"
      />
      <ActiveImportsSection
        data={pageOf(active, page, limit)}
        loading={loading}
        page={page}
        totalPages={Math.max(1, Math.ceil(active.length / limit))}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next)
          setPage(1)
        }}
        onView={openView}
      />
      <FailedImportsSection
        data={pageOf(failed, failedPage, FAILED_PAGE_SIZE)}
        count={failed.length}
        loading={loading}
        page={failedPage}
        totalPages={Math.max(1, Math.ceil(failed.length / FAILED_PAGE_SIZE))}
        onPageChange={setFailedPage}
        onView={openView}
      />
      <ImportFormDialog
        open={dialogOpen}
        values={values}
        job={viewed}
        loading={dialogLoading}
        submitting={submitting}
        error={error}
        onOpenChange={setDialogOpen}
        onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
        onSubmit={submit}
      />
    </HrWorkspaceLayout>
  )
}
