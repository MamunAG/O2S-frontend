"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table"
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

type TnaTaskFromDialogProps = {
  open: boolean
  apiUrl: string
  organizationId?: string
  onOpenChange: (open: boolean) => void
  onTasksChanged?: () => void | Promise<void>
}

type DeleteTarget = TnaTaskRecord | null

const EMPTY_FORM = {
  name: "",
  isActive: true,
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export function TnaTaskFromDialog({
  open,
  apiUrl,
  organizationId,
  onOpenChange,
  onTasksChanged,
}: TnaTaskFromDialogProps) {
  const [tasks, setTasks] = useState<TnaTaskRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  const [formValues, setFormValues] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null)

  const resetForm = useCallback(() => {
    setEditingId("")
    setFormValues(EMPTY_FORM)
  }, [])

  const loadTasks = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const token = window.localStorage.getItem("access_token")
      if (!token) throw new Error("Your session expired. Please sign in again.")

      const response = await fetchTnaTasks({
        apiUrl,
        accessToken: token,
        page: 1,
        limit: 100,
        includeInactive: true,
        organizationId,
      })
      setTasks(response.items)
    } catch (caughtError) {
      const message = getErrorMessage(caughtError, "Unable to load TNA tasks right now.")
      setError(message)
      setTasks([])
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [apiUrl, organizationId])

  useEffect(() => {
    if (!open) {
      resetForm()
      setError("")
      setDeleteTarget(null)
      return
    }

    void loadTasks()
  }, [loadTasks, open, resetForm])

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
      await loadTasks()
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
      await loadTasks()
      await onTasksChanged?.()
    } catch (caughtError) {
      const message = getErrorMessage(caughtError, "Unable to delete the TNA task right now.")
      setError(message)
      toast.error(message)
    } finally {
      setDeleting(false)
    }
  }

  const columns = useMemo<ColumnDef<TnaTaskRecord>[]>(
    () => [
      {
        id: "serial",
        header: "#",
        cell: ({ row }) => <span className="text-xs text-slate-600 dark:text-slate-300">{row.index + 1}</span>,
      },
      {
        accessorKey: "name",
        header: "Task",
        cell: ({ row }) => <span className="font-medium text-slate-900 dark:text-slate-100">{row.original.name}</span>,
      },
      {
        accessorKey: "isActive",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={row.original.isActive === false ? "outline" : "secondary"} className="rounded-full">
            {row.original.isActive === false ? "Inactive" : "Active"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "Action",
        cell: ({ row }) => (
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 rounded-md px-2 text-xs"
              onClick={() => {
                setEditingId(row.original.id)
                setFormValues({
                  name: row.original.name,
                  isActive: row.original.isActive !== false,
                })
                setError("")
              }}
            >
              <Pencil className="size-3.5" />
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 rounded-md px-2 text-xs text-destructive hover:text-destructive"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          </div>
        ),
      },
    ],
    [],
  )

  const table = useReactTable({
    data: tasks,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
  })

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="h-[95dvh] max-h-[95dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl p-0 sm:left-1/2 sm:top-1/2 sm:h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-5xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg">
          <div className="flex h-full max-h-[95dvh] flex-col sm:max-h-[calc(100vh-2rem)]">
            <div className="border-b border-slate-200/70 px-4 pb-4 pt-5 sm:px-6 sm:pt-6 dark:border-white/10">
              <DialogHeader>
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
                    <Button type="button" variant="outline" size="icon" className="size-8 rounded-md" onClick={loadTasks} disabled={loading}>
                      {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCcw className="size-3.5" />}
                    </Button>
                  </div>

                  <ScrollArea className="min-h-0 w-full flex-1" viewportClassName="overflow-auto">
                    <table className="w-full min-w-[560px] border-collapse text-xs">
                      <thead>
                        {table.getHeaderGroups().map((headerGroup) => (
                          <tr key={headerGroup.id} className="h-9 border-b border-slate-200/70 dark:border-white/10">
                            {headerGroup.headers.map((header) => (
                              <th
                                key={header.id}
                                className={`sticky top-0 z-10 bg-white px-3 py-2 text-left font-medium text-slate-600 shadow-[inset_0_-1px_0_rgba(226,232,240,0.9)] dark:bg-slate-950 dark:text-slate-300 ${header.column.id === "actions" ? "text-right" : ""}`}
                              >
                                {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                              </th>
                            ))}
                          </tr>
                        ))}
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr>
                            <td colSpan={columns.length} className="px-3 py-8 text-center text-sm text-slate-500">
                              Loading tasks...
                            </td>
                          </tr>
                        ) : table.getRowModel().rows.length === 0 ? (
                          <tr>
                            <td colSpan={columns.length} className="px-3 py-8 text-center text-sm text-slate-500">
                              No TNA tasks saved yet.
                            </td>
                          </tr>
                        ) : (
                          table.getRowModel().rows.map((row) => (
                            <tr key={row.id} className="h-10 border-b border-slate-100 align-middle hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.03]">
                              {row.getVisibleCells().map((cell) => (
                                <td key={cell.id} className={`px-3 py-2 ${cell.column.id === "actions" ? "text-right" : ""}`}>
                                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </td>
                              ))}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </ScrollArea>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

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
