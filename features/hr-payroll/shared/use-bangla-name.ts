"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { request, type ApiContext } from "@/features/merchandising/gmt-costing/gmt-costing.api"
import type { HrMasterDataFormProps } from "./hr-master-data-page"

const TYPING_PAUSE_MS = 600
const MAX_LENGTH = 255

/** The words of an English name: case, spaces and punctuation do not change its meaning. "" = nothing to translate. */
function meaningOf(name: string) {
  if (!/[a-z]/i.test(name)) return ""
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
}

const translate = (ctx: ApiContext, text: string) => request<{ text: string }>(ctx, "/support/translation/bangla", { query: { text } })

/**
 * Fills a master's Name (Bangla) from its Name: when the Bangla is empty, and again when the words of the name change.
 * What the user types there stays until the name changes; going back to an earlier name brings its Bangla back.
 * Save waits for a translation on its way, and goes on without it when none comes. `ctx` undefined = off.
 */
export function useBanglaName(form: HrMasterDataFormProps, ctx: ApiContext | undefined) {
  const [status, setStatus] = useState<"idle" | "pending" | "failed">("idle")
  const [waiting, setWaiting] = useState(false)
  const latest = useRef({ form, ctx })
  const work = useRef({
    timer: 0,
    run: 0,
    /** A translation is planned or on its way. */
    active: false,
    submitAfter: false,
    submitNow: false,
    /** The meaning the Bangla in the box belongs to; "" = none yet. */
    belongsTo: "",
    known: new Map<string, string>(),
  })

  useEffect(() => {
    latest.current = { form, ctx }
    if (work.current.submitNow) {
      work.current.submitNow = false
      form.onSubmit()
    }
  })

  const settle = useCallback((next: "idle" | "failed") => {
    const state = work.current
    window.clearTimeout(state.timer)
    state.run += 1
    state.active = false
    setStatus(next)
    if (state.submitAfter) {
      // submitted by the effect above, once the new Bangla name is in the form's values
      state.submitAfter = false
      state.submitNow = true
      setWaiting(false)
    }
  }, [])

  const run = useCallback(async () => {
    const state = work.current
    const { form: current, ctx: context } = latest.current
    const { name, nameBn } = current.values
    const meaning = meaningOf(name)
    if (!context || !meaning || (nameBn.trim() && state.belongsTo === meaning)) return settle("idle")
    if (nameBn.trim() && !state.belongsTo) {
      // the Bangla was typed before the name: it is this name's
      state.belongsTo = meaning
      state.known.set(meaning, nameBn)
      return settle("idle")
    }
    const apply = (text: string) => {
      const { form: target } = latest.current
      state.belongsTo = meaning
      state.known.set(meaning, text)
      target.onValuesChange({ ...target.values, nameBn: text })
      settle("idle")
    }
    const known = state.known.get(meaning)
    if (known) return apply(known)
    const mine = (state.run += 1)
    state.active = true
    setStatus("pending")
    try {
      const answer = await translate(context, name.trim())
      if (state.run === mine) apply(answer.text.slice(0, MAX_LENGTH))
    } catch {
      if (state.run === mine) settle("failed")
    }
  }, [settle])

  const plan = useCallback(
    (delay: number) => {
      const state = work.current
      window.clearTimeout(state.timer)
      state.run += 1
      state.active = true
      state.timer = window.setTimeout(() => void run(), delay)
    },
    [run],
  )

  // A record opened (or read back after a save): its Bangla belongs to its name; an empty one is filled in on opening.
  // Never while it is only viewed (R32): a view changes nothing.
  const enabled = Boolean(ctx) && form.mode !== "view"
  const { open, loading } = form
  useEffect(() => {
    const state = work.current
    if (!enabled || !open || loading) return
    const { values, submitting } = latest.current.form
    const meaning = meaningOf(values.name)
    state.known.clear()
    state.belongsTo = values.nameBn.trim() ? meaning : ""
    if (state.belongsTo) state.known.set(meaning, values.nameBn)
    if (meaning && !state.belongsTo && !submitting) plan(0)
    return () => {
      window.clearTimeout(state.timer)
      state.run += 1
      state.active = false
    }
  }, [enabled, loading, open, plan])

  return {
    status,
    waiting,
    changeName(name: string) {
      form.onValuesChange({ ...form.values, name })
      if (!enabled) return
      const meaning = meaningOf(name)
      if (meaning && (meaning !== work.current.belongsTo || !form.values.nameBn.trim())) plan(TYPING_PAUSE_MS)
      else settle("idle")
    },
    changeNameBn(nameBn: string) {
      form.onValuesChange({ ...form.values, nameBn })
      if (!enabled) return
      const meaning = meaningOf(form.values.name)
      work.current.belongsTo = nameBn.trim() ? meaning : ""
      if (meaning && nameBn.trim()) work.current.known.set(meaning, nameBn)
      else work.current.known.delete(meaning)
      settle("idle")
    },
    /** Left empty: filled again. */
    leaveNameBn() {
      if (enabled && !work.current.active && !form.values.nameBn.trim() && meaningOf(form.values.name)) plan(0)
    },
    submit() {
      const state = work.current
      if (!enabled || !state.active) return form.onSubmit()
      state.submitAfter = true
      setWaiting(true)
      // still waiting for a pause in the typing: ask now (after this render, so the effect above always has one to follow)
      if (status !== "pending") plan(0)
    },
    close(next: boolean) {
      if (!next) {
        work.current.submitAfter = false
        setWaiting(false)
        settle("idle")
      }
      form.onOpenChange(next)
    },
  }
}
