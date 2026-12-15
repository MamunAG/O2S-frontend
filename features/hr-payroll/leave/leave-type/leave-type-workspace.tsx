"use client"

import { HrMasterDataPage } from "../../shared/hr-master-data-page"
import { leaveTypeColumns } from "./component/leave-type-columns"
import { LeaveTypeEntryForm } from "./component/leave-type-entry-form"
import { EMPTY_LEAVE_TYPE } from "./leave-type.types"

export function LeaveTypeWorkspace({ apiUrl }: { apiUrl: string }) {
  return (
    <HrMasterDataPage
      apiUrl={apiUrl}
      apiPath="leave-types"
      label="leave type"
      plural="leave types"
      title="Leave Types"
      description="বেতনসহ ও বেতনছাড়া ছুটির ধরন, সময়ের একক, জমা হওয়া আর ব্যালান্সের নিয়ম ঠিক করুন।"
      createLabel="New leave type"
      emptyValues={{ ...EMPTY_LEAVE_TYPE, settings: { ...EMPTY_LEAVE_TYPE.settings } }}
      columns={leaveTypeColumns}
      nameLabel="Leave type"
      deletedNote="আগের ছুটির আবেদন আর ব্যালান্স থেকে যায়।"
      renderForm={(form) => <LeaveTypeEntryForm form={form} />}
    />
  )
}
