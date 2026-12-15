"use client"

import { HrNamedMasterPage } from "@/features/hr-payroll/shared/hr-named-master-page"

export function DesignationWorkspace({ apiUrl, eyebrow }: { apiUrl: string; eyebrow?: string }) {
  return (
    <HrNamedMasterPage
      apiUrl={apiUrl}
      eyebrow={eyebrow}
      resource="/api/v1/hr/designation"
      nameKey="designationName"
      label="designation"
      plural="designations"
      title="Designation Setup"
      description="কর্মীদের পদবি (অপারেটর, সুপারভাইজার, ম্যানেজার …) তৈরি ও হালনাগাদ করুন।"
      formDescription="পদবির নাম আর ছোট বিবরণ দিন; কর্মীর তথ্যে এই পদবি বেছে নেওয়া যাবে।"
      deletedNote="কোনো কর্মী এটি ব্যবহার করলে মোছা যাবে না।"
    />
  )
}
