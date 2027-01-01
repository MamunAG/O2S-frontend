"use client"

import { useEffect, useRef, useState } from "react"
import { FileDown } from "lucide-react"
import { toast } from "sonner"

import { AppBulkUploadMenu } from "@/components/app-bulk-upload-menu"
import { parseStoredAuthUser } from "@/lib/auth-session"
import { readSelectedCompanyId } from "@/lib/company-selection"
import { isOrganizationAdmin } from "@/lib/iam-access"

import { hrDownload, saveBlob } from "./hr-api"
import { useSetupCompany } from "./hr-setup-company"
import { HrSetupFileDialog, type SetupFileState } from "./hr-setup-file-dialog"
import {
  saveSetupFile,
  SetupFileForbiddenError,
  SetupFileReportError,
  verifySetupFile,
  type SetupFileVerified,
} from "./hr-setup-file.service"
import { useHrWorkspace } from "./use-hr-workspace"

/** Today on this device, for a file name. */
function today() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-")
}

/**
 * The template / upload / export dropdown of an HR setup page, with its upload dialog, for the page header's
 * `leadingActions` (R4). An export has the template's columns, so another company (or organization) can upload it. The
 * API's Features/Hr/SetupFile has the columns and the checks.
 */
export function HrSetupFileMenu({
  apiUrl,
  resource,
  plural,
  filters = {},
  single,
  canExport = true,
  saveNote,
  onSaved,
}: {
  apiUrl: string
  /** The page's API path: "/api/v1/hr/shifts". */
  resource: string
  /** Lower case: "pay groups". */
  plural: string
  /** The list's current filters: the export follows them. */
  filters?: Record<string, string>
  /** One record, not a list (HR settings). */
  single?: boolean
  /** False where the API has no export route (attendance punches). */
  canExport?: boolean
  saveNote?: string
  onSaved: () => void
}) {
  const { organizationId, context, handleError } = useHrWorkspace(apiUrl)
  const company = useSetupCompany(organizationId)
  const [busy, setBusy] = useState("")
  const [upload, setUpload] = useState<SetupFileState | null>(null)
  const [admin, setAdmin] = useState<{ organizationId: string; value: boolean } | null>(null)
  // A newer file, or a closed dialog, drops the older file's answer.
  const session = useRef(0)
  const slug = plural.replaceAll(" ", "-").toLowerCase()

  useEffect(() => {
    const accessToken = window.localStorage.getItem("access_token")
    if (!organizationId || !accessToken) return
    let current = true
    isOrganizationAdmin({ apiUrl, accessToken, user: parseStoredAuthUser(window.localStorage.getItem("auth_user")), organizationId })
      .then((value) => (current ? setAdmin({ organizationId, value }) : undefined))
      .catch(() => undefined) // not an admin as far as this page knows; the API decides
    return () => {
      current = false
    }
  }, [apiUrl, organizationId])

  async function download(key: string, path: string, query: Record<string, string>, fileName: string) {
    setBusy(key)
    try {
      saveBlob(await hrDownload(context(), `${resource}/${path}`, query), fileName)
      if (key !== "template") toast.success(`${fileName} downloaded.`)
    } catch (caught) {
      handleError(caught, "Unable to download the file right now.")
    } finally {
      setBusy("")
    }
  }

  /** Step 1: the API checks the file and saves nothing; the dialog shows its answer. */
  async function verify(file: File) {
    const mine = ++session.current
    setUpload({ phase: "verifying", file })
    try {
      const verified = await verifySetupFile(context(), resource, file, readSelectedCompanyId(organizationId))
      if (session.current === mine) setUpload({ phase: "verified", file, verified })
    } catch (caught) {
      if (session.current !== mine) return
      if (caught instanceof SetupFileReportError) setUpload({ phase: "report", file, report: caught.report })
      else setUpload({ phase: "failed", file, message: handleError(caught, "Unable to check the file right now.", false) })
    }
  }

  /** The file's bytes are copied, so editing it on disk does not break Verify again or Save. */
  async function pick(file: File) {
    let copy: File
    try {
      copy = new File([await file.arrayBuffer()], file.name, { type: file.type })
    } catch {
      toast.error("The file could not be read. Pick it again.")
      return
    }
    await verify(copy)
  }

  /** Step 2: the API checks the file again, then saves every record or none. */
  async function save(file: File, verified: SetupFileVerified) {
    setUpload({ phase: "saving", file, verified })
    try {
      const saved = await saveSetupFile(context(), resource, file, readSelectedCompanyId(organizationId))
      const deleted = saved.deleted ? ` ${saved.deleted} previous ones were deleted.` : ""
      toast.success(single ? "HR settings saved." : `${saved.inserted} ${plural} saved.${deleted}`)
      setUpload(null)
      onSaved()
    } catch (caught) {
      if (caught instanceof SetupFileReportError) setUpload({ phase: "report", file, report: caught.report })
      else {
        const forbidden = caught instanceof SetupFileForbiddenError
        setUpload({ phase: "verified", file, verified, forbidden })
        if (!forbidden) handleError(caught, "Unable to save the file right now.")
      }
    }
  }

  return (
    <>
      <AppBulkUploadMenu
        recordsLabel={plural}
        downloading={busy === "template"}
        uploading={upload?.phase === "verifying" || upload?.phase === "saving"}
        onDownload={() => void download("template", "upload/template", {}, `${slug}-upload-template.xlsx`)}
        onUpload={(file) => void pick(file)}
        actions={
          canExport
            ? [
                {
                  key: "export",
                  label: `Export ${plural}`,
                  busyLabel: "Exporting...",
                  icon: <FileDown className="size-3.5" />,
                  busy: busy === "export",
                  onSelect: () =>
                    void download("export", "export", single ? { companyId: company?.id ?? "" } : filters, `${slug}-${today()}.xlsx`),
                },
              ]
            : undefined
        }
      />
      <HrSetupFileDialog
        upload={upload}
        title={`Upload ${plural}`}
        saveLabel={`Save ${plural}`}
        saveNote={saveNote}
        companyName={company?.name}
        canSave={admin?.organizationId === organizationId && admin.value}
        onPick={(file) => void pick(file)}
        onVerify={() => (upload ? void verify(upload.file) : undefined)}
        onSave={() => (upload?.phase === "verified" ? void save(upload.file, upload.verified) : undefined)}
        onClose={() => {
          session.current += 1
          setUpload(null)
        }}
      />
    </>
  )
}
