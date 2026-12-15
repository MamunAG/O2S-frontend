"use client"

import { HrNamedMasterPage } from "@/features/hr-payroll/shared/hr-named-master-page"

export function DepartmentWorkspace({ apiUrl, eyebrow }: { apiUrl: string; eyebrow?: string }) {
  return (
    <HrNamedMasterPage
      apiUrl={apiUrl}
      eyebrow={eyebrow}
      resource="/api/v1/hr/department"
      nameKey="departmentName"
      label="department"
      plural="departments"
      title="Department Setup"
      description="প্রতিষ্ঠানের বিভাগগুলো (কাটিং, সুইং, ফিনিশিং, অ্যাডমিন …) তৈরি ও হালনাগাদ করুন।"
      formDescription="বিভাগের নাম আর ছোট বিবরণ দিন; কর্মীর তথ্যে এই বিভাগ বেছে নেওয়া যাবে।"
      deletedNote="কোনো কর্মী এটি ব্যবহার করলে মোছা যাবে না।"
    />
  )
}
