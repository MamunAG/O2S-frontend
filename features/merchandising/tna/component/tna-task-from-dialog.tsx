"use client"

import { useEffect, useState } from "react"

import { Loader2, Pencil, RefreshCcw, Trash2, X, FileText } from "lucide-react"
import { toast } from "sonner"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Switch } from "@/components/ui/switch"

import { createTnaTask, deleteTnaTask, fetchTnaTasks, updateTnaTask } from "../tna.service"
import type { TnaTaskRecord } from "../tna.types"
import { AppGridTable, AppGridTh, type AppGridColumn } from "@/components/app-grid-column-resize"

// R28: every column resizes (checkbox and row actions excepted); default widths in px.
const TNA_TASK_COLUMNS: AppGridColumn[] = [
  { id: "sl", width: 48 },
  { id: "task", width: 280 },
  { id: "status", width: 110 },
  { id: "actions", width: 96, resizable: false },
]

type TnaTaskFromDialogProps = {
  open: boolean
  apiUrl: string
  organizationId?: string
  onOpenChange: (open: boolean) => void
  onTasksChanged?: () => void | Promise<void>
}

type DeleteTarget = TnaTaskRecord | null

const TASK_HEADER_CLASS =
  "sticky top-0 z-10 bg-white px-3 py-2 text-left font-medium text-slate-600 shadow-[inset_0_-1px_0_rgba(226,232,240,0.9)] dark:bg-slate-950 dark:text-slate-300"

const EMPTY_FORM = {
  name: "",
  isActive: true,
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

/** The organization's TNA tasks (the form's Task picker): add, rename, (de)activate and delete them. */
export function TnaTaskFromDialog({ open, onOpenChange, ...props }: TnaTaskFromDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Mounted only while open, so every opening starts with an empty form and a fresh list. */}
      {open ? <TnaTaskFromDialogContent onOpenChange={onOpenChange} {...props} /> : null}
    </Dialog>
  )
}

function TnaTaskFromDialogContent({
  apiUrl,
  organizationId,
  onTasksChanged,
}: Omit<TnaTaskFromDialogProps, "open">) {
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  const [formValues, setFormValues] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null)

  // The list is read whenever this key changes; "loading" is derived from which key last finished (R2).
  const [listVersion, setListVersion] = useState(0)
  const listKey = JSON.stringify([organizationId, listVersion])
  const [loaded, setLoaded] = useState<{ key: string; tasks: TnaTaskRecord[] } | null>(null)
  const tasks = loaded?.tasks ?? []
  const loading = loaded?.key !== listKey

  useEffect(() => {
    const token = window.localStorage.getItem("access_token")
    let cancelled = false

    const request = token
      ? fetchTnaTasks({ apiUrl, accessToken: token, page: 1, limit: 100, includeInactive: true, organizationId })
      : Promise.reject(new Error("Your session expired. Please sign in again."))

    request
      .then((response) => {
        if (!cancelled) setLoaded({ key: listKey, tasks: response.items })
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        const message = getErrorMessage(caught, "Unable to load TNA tasks right now.")
        setError(message)
        toast.error(message)
        setLoaded({ key: listKey, tasks: [] })
      })

    return () => {
      cancelled = true
    }
  }, [apiUrl, listKey, organizationId])

  function reloadTasks() {
    setError("")
    setListVersion((current) => current + 1)
  }

  function resetForm() {
    setEditingId("")
    setFormValues(EMPTY_FORM)
  }

  function startEdit(task: TnaTaskRecord) {
    setEditingId(task.id)
    setFormValues({ name: task.name, isActive: task.isActive !== false })
    setError("")
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = formValues.name.trim()
    if (!name) {
      setError("Task name is required.")
      return
    }

    setSaving(true)
    setError("")

    try {
      const token = window.localStorage.getItem("access_token")
      if (!token) throw new Error("Your session expired. Please sign in again.")

      if (editingId) {
        await updateTnaTask({
          apiUrl,
          accessToken: token,
          id: editingId,
          payload: { name, isActive: formValues.isActive },
          organizationId,
        })
        toast.success("TNA task updated successfully.")
      } else {
        await createTnaTask({
          apiUrl,
          accessToken: token,
          payload: { name, isActive: formValues.isActive },
          organizationId,
        })
        toast.success("TNA task saved successfully.")
      }

      resetForm()
      reloadTasks()
      await onTasksChanged?.()
    } catch (caughtError) {
      const message = getErrorMessage(caughtError, "Unable to save the TNA task right now.")
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return

    setDeleting(true)
    setError("")

    try {
      const token = window.localStorage.getItem("access_token")
      if (!token) throw new Error("Your session expired. Please sign in again.")

      await deleteTnaTask({
        apiUrl,
        accessToken: token,
        id: deleteTarget.id,
        organizationId,
      })

      if (editingId === deleteTarget.id) resetForm()
      setDeleteTarget(null)
      toast.success("TNA task deleted successfully.")
      reloadTasks()
      await onTasksChanged?.()
    } catch (caughtError) {
      const message = getErrorMessage(caughtError, "Unable to delete the TNA task right now.")
      setError(message)
      toast.error(message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
        <DialogContent className="h-[90dvh] max-h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl p-0 sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-5xl sm:rounded-lg">
          <div className="flex h-full max-h-[90dvh] flex-col sm:max-h-[calc(100vh-2rem)]">
            <div className="border-b border-slate-200/70 py-1 pr-10 pl-6 dark:border-white/10">
              <DialogHeader className="gap-0.5">
                <DialogTitle>TNA Task Setup</DialogTitle>
                <DialogDescription>Create, update, and delete task options used in TNA detail rows.</DialogDescription>
              </DialogHeader>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
              <div className="grid min-h-full gap-4 px-4 py-4 sm:px-6 lg:h-full lg:min-h-0 lg:grid-cols-[320px_minmax(0,1fr)]">
                <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <div>
                    <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">{editingId ? "Edit task" : "New task"}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Saved tasks appear in the TNA task combobox.</p>
                  </div>

                  {error ? (
                    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                      {error}
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="tna-task-name" className="text-xs font-semibold">
                      Task name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="tna-task-name"
                      value={formValues.name}
                      onChange={(event) => setFormValues((current) => ({ ...current, name: event.target.value }))}
                      placeholder="Input task name"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-slate-950/40">
                    <Label htmlFor="tna-task-active" className="text-xs font-semibold">
                      Active
                    </Label>
                    <Switch
                      id="tna-task-active"
                      checked={formValues.isActive}
                      onCheckedChange={(checked) => setFormValues((current) => ({ ...current, isActive: checked }))}
                    />
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button type="submit" disabled={saving} className="rounded-md">
                      {saving ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />}
                      {editingId ? "Update" : "Save"}
                    </Button>
                    {editingId ? (
                      <Button type="button" variant="outline" onClick={resetForm} className="rounded-md">
                        <X className="size-3.5" />
                        Cancel edit
                      </Button>
                    ) : null}
                  </div>
                </form>

                <div className="flex min-h-0 min-w-0 flex-col rounded-lg border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-950/40">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-4 py-3 dark:border-white/10">
                    <div>
                      <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">Saved tasks</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{tasks.length} task{tasks.length === 1 ? "" : "s"}</p>
                    </div>
                    <Button type="button" variant="outline" size="icon" className="size-8 rounded-md" onClick={reloadTasks} disabled={loading}>
                      <span className="sr-only">Reload tasks</span>
                      {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCcw className="size-3.5" />}
                    </Button>
                  </div>

                  <ScrollArea className="min-h-0 w-full flex-1" viewportClassName="overflow-auto">
                    <AppGridTable gridId="tna-tasks" columns={TNA_TASK_COLUMNS} className="border-collapse text-xs">
                      <thead>
                        <tr className="h-9 border-b border-slate-200/70 dark:border-white/10">
                          <AppGridTh column="sl" className={TASK_HEADER_CLASS}>#</AppGridTh>
                          <AppGridTh column="task" className={TASK_HEADER_CLASS}>Task</AppGridTh>
                          <AppGridTh column="status" className={TASK_HEADER_CLASS}>Status</AppGridTh>
                          <AppGridTh column="actions" className={`${TASK_HEADER_CLASS} text-right`}>Action</AppGridTh>
                        </tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-8 text-center text-sm text-slate-500">
                              Loading tasks...
                            </td>
                          </tr>
                        ) : tasks.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-8 text-center text-sm text-slate-500">
                              No TNA tasks saved yet.
                            </td>
                          </tr>
                        ) : (
                          tasks.map((task, index) => (
                            <tr key={task.id} className="h-10 border-b border-slate-100 align-middle hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.03]">
                              <td className="px-3 py-2">
                                <span className="text-xs text-slate-600 dark:text-slate-300">{index + 1}</span>
                              </td>
                              <td className="px-3 py-2">
                                <span className="font-medium text-slate-900 dark:text-slate-100">{task.name}</span>
                              </td>
                              <td className="px-3 py-2">
                                <Badge variant={task.isActive === false ? "outline" : "secondary"} className="rounded-full">
                                  {task.isActive === false ? "Inactive" : "Active"}
                                </Badge>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <Button type="button" variant="ghost" size="sm" className="h-7 rounded-md px-2 text-xs" onClick={() => startEdit(task)}>
                                    <Pencil className="size-3.5" />
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 rounded-md px-2 text-xs text-destructive hover:text-destructive"
                                    onClick={() => setDeleteTarget(task)}
                                  >
                                    <Trash2 className="size-3.5" />
                                    Delete
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </AppGridTable>
                  </ScrollArea>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(nextOpen) => {
        if (!nextOpen) setDeleteTarget(null)
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete TNA task</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete <span className="font-medium text-slate-900 dark:text-slate-100">{deleteTarget?.name ?? "this task"}</span> from the saved task list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete} disabled={deleting}>
              {deleting ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
