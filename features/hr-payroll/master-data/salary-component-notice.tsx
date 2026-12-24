"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { HrPageHeader } from "../shared/hr-page-header"
import { HrWorkspaceLayout } from "../shared/hr-workspace-layout"

// O2S keeps salary components on the versioned salary structure (the Salary Structure page: formula, taxable, order), not as
// a master list of their own, so this page sends the user there.
export function SalaryComponentNotice() {
  return (
    <HrWorkspaceLayout>
      <HrPageHeader eyebrow="HR & Payroll · Core" title="Salary Component Setup" description="বেতনের উপাদানগুলো এখন বেতন কাঠামোর অংশ; Salary Structure-এ সেগুলো রাখুন।" />
      <Card className="gap-0 py-0">
        <CardContent className="space-y-2 px-3 py-3 sm:px-4">
          <p className="text-sm">
            প্রতিটি বেতন কাঠামোর ভেতরে তার উপাদান (মূল বেতন, বাড়ি ভাড়া, ভাতা, কর্তন …), সূত্র, করযোগ্যতা আর ক্রম থাকে। আলাদা উপাদান তালিকা নেই, তাই নতুন উপাদান যোগ বা
            বদল করতে বেতন কাঠামো খুলুন।
          </p>
          <Button asChild size="sm" className="rounded-xl">
            <Link href="/hr-payroll/salary-structure">
              Open Salary Structure
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </HrWorkspaceLayout>
  )
}
