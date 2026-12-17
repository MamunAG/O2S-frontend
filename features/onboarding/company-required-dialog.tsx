"use client"

import { ArrowLeftRight, CheckCircle2, Factory as CompanyIcon, LogOut, RefreshCw, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  clearAuthSessionCookie,
  clearAuthUserAvatarCookie,
  clearAuthUserLabelCookie,
  clearStoredAuthSession,
} from "@/lib/auth-session"

import { ChoiceCard } from "./onboarding-choice-dialog"

type CompanyRequiredDialogProps = {
  open: boolean
  organizationName: string
  /** The organization's admin (or a global admin): creates, never needs to ask. */
  isAdmin: boolean
  /** May create a company: an admin, or a member with Create on Company. */
  canCreate: boolean
  /** A request went to the admins in this visit: show that, and "Check again". */
  requestSent: boolean
  onCreateCompany: () => void
  onRequestPermission: () => void
  onSwitchOrganization: () => void
}

/**
 * A user works only inside a company: with none in the selected organization this dialog can't be closed. They
 * create a company (an admin, or anyone allowed to create one, who then gets it) or ask the admins for one.
 */
export function CompanyRequiredDialog({
  open,
  organizationName,
  isAdmin,
  canCreate,
  requestSent,
  onCreateCompany,
  onRequestPermission,
  onSwitchOrganization,
}: CompanyRequiredDialogProps) {
  function logout() {
    clearStoredAuthSession()
    document.cookie = clearAuthSessionCookie()
    document.cookie = clearAuthUserLabelCookie()
    document.cookie = clearAuthUserAvatarCookie()
    window.location.replace("/sign-in")
  }

  return (
    <Dialog open={open} onOpenChange={() => undefined}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>A company is needed</DialogTitle>
          <DialogDescription>
            You have no company in <span className="font-medium text-slate-900 dark:text-slate-100">{organizationName}</span>.
            Every module and menu works inside a company.
          </DialogDescription>
          <p lang="bn" className="text-sm text-slate-500 dark:text-slate-400">
            এই প্রতিষ্ঠানে আপনার কোনো কোম্পানি নেই। কাজ শুরু করতে একটি কোম্পানি তৈরি করুন, অথবা অ্যাডমিনের কাছে কোম্পানির অনুমতি চেয়ে অনুরোধ পাঠান।
          </p>
        </DialogHeader>

        {requestSent ? (
          <div className="flex gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-100">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">Request sent to the admins.</p>
              <p lang="bn" className="text-xs leading-5">
                অ্যাডমিন অনুমতি দিলে &quot;Check again&quot; চাপুন — কোম্পানি পাওয়া গেলে মডিউল ও মেনু খুলে যাবে।
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" className="h-8 shrink-0 rounded-xl text-xs" onClick={() => window.location.reload()}>
              <RefreshCw className="size-3.5" />
              Check again
            </Button>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <ChoiceCard
            icon={<CompanyIcon className="size-5" />}
            title="Create new company"
            banglaTitle="নতুন কোম্পানি তৈরি করুন"
            summary="এই প্রতিষ্ঠানে একটি কোম্পানি যোগ করুন। তৈরি করার সাথে সাথে কোম্পানিটি আপনার হবে এবং মডিউল ও মেনু দেখা যাবে।"
            steps={[
              "কোম্পানির নাম ও ডিসপ্লে নাম দিন — কোড, ঠিকানা, ছবি ঐচ্ছিক।",
              "সংরক্ষণ করলে কোম্পানিটি উপরের কোম্পানি মেনুতে নির্বাচিত হবে।",
              "পরে আরও কোম্পানি যোগ করা যাবে; অ্যাডমিন সদস্যদের কোম্পানির অনুমতি দেবেন।",
            ]}
            actionLabel="Create company"
            onAction={onCreateCompany}
            disabledNote={canCreate ? undefined : "আপনার কোম্পানি তৈরি করার অনুমতি নেই। অ্যাডমিনের কাছে কোম্পানির অনুমতি চেয়ে অনুরোধ পাঠান।"}
          />
          <ChoiceCard
            icon={<Send className="size-5" />}
            title="Request company permission"
            banglaTitle="কোম্পানির অনুমতির অনুরোধ"
            summary="প্রতিষ্ঠানের কোনো কোম্পানিতে কাজ করার জন্য অ্যাডমিনের কাছে অনুরোধ পাঠান।"
            steps={[
              "চাইলে একটি ছোট বার্তা লিখুন — কোন কোম্পানি, কোন কাজ।",
              "প্রতিষ্ঠানের অ্যাডমিনরা নোটিফিকেশন ও ইমেইল পাবেন।",
              "অ্যাডমিন User Company Permission থেকে কোম্পানি দিলে মডিউল ও মেনু দেখা যাবে।",
            ]}
            actionLabel={requestSent ? "Send again" : "Send request"}
            onAction={onRequestPermission}
            disabledNote={isAdmin ? "আপনি এই প্রতিষ্ঠানের অ্যাডমিন — অনুরোধের দরকার নেই, নিজেই কোম্পানি তৈরি করুন।" : undefined}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={logout}
            className="rounded-xl border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/10"
          >
            <LogOut className="size-3.5" />
            Logout
          </Button>
          <Button type="button" variant="outline" className="rounded-xl" onClick={onSwitchOrganization}>
            <ArrowLeftRight className="size-3.5" />
            Switch organization
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
