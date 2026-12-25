"use client"

import { useCallback, useMemo } from "react"

import { ModulePageHeader } from "@/components/module-page-header"
import { ScrollArea } from "@/components/ui/scroll-area"
import { LcEmptyState } from "@/features/merchandising/export-lcs/component/lc-common"
import {
  PaymentDeletedSection,
  PaymentDeleteDialogs,
  PaymentPageSkeleton,
  RecentlyDeletedBanner,
} from "@/features/merchandising/payments/component/payment-common"
import { NO_ACCESS, usePaymentDocuments, type PaymentDocumentConfig } from "@/features/merchandising/payments/use-payment-documents"

import {
  createMerchandiserTeam,
  deleteMerchandiserTeam,
  fetchMerchandiserTeam,
  fetchMerchandiserTeams,
  loadAssignedBuyerOptions,
  loadAssignedUserOptions,
  loadTeamBuyerOptions,
  loadTeamUserOptions,
  permanentlyDeleteMerchandiserTeam,
  restoreMerchandiserTeam,
  updateMerchandiserTeam,
} from "./merchandiser-team.api"
import {
  buildMerchandiserTeamPayload,
  EMPTY_FILTERS,
  emptyFormValues,
  formErrors,
  recordToFormInfo,
  recordToFormValues,
  teamLabel,
  type MerchandiserTeamFilterValues,
  type MerchandiserTeamFormInfo,
  type MerchandiserTeamFormValues,
  type MerchandiserTeamRecord,
} from "./merchandiser-team.types"
import { ActiveMerchandiserTeamsSection, type MerchandiserTeamRowAction } from "./component/active-merchandiser-teams-section"
import { MerchandiserTeamFilters, type MerchandiserTeamFilterLoaders } from "./component/merchandiser-team-filters"
import { MerchandiserTeamFormDialog, type MerchandiserTeamLookups } from "./component/merchandiser-team-form-dialog"

// Inline-size containment: one-line text and the table never widen the page on a phone.
const PAGE_CLASS = "min-w-0 space-y-4 p-2 [contain:inline-size] sm:p-3 lg:p-4"

const CONFIG: PaymentDocumentConfig<MerchandiserTeamRecord, MerchandiserTeamFilterValues, MerchandiserTeamFormValues, MerchandiserTeamFormInfo> = {
  menuName: "Merchandiser Team",
  noun: "merchandiser team",
  emptyFilters: EMPTY_FILTERS,
  emptyValues: emptyFormValues,
  fetchList: fetchMerchandiserTeams,
  fetchOne: fetchMerchandiserTeam,
  create: createMerchandiserTeam,
  update: updateMerchandiserTeam,
  remove: deleteMerchandiserTeam,
  restore: restoreMerchandiserTeam,
  removePermanently: permanentlyDeleteMerchandiserTeam,
  toValues: recordToFormValues,
  toInfo: recordToFormInfo,
  validate: formErrors,
  payload: buildMerchandiserTeamPayload,
  numberOf: (record) => record.name ?? "",
}

/** Merchandiser Teams (backlog M-20): a team leader, its merchandisers and the buyers it looks after. */
export function MerchandiserTeamWorkspace({ apiUrl }: { apiUrl: string }) {
  const page = usePaymentDocuments(apiUrl, CONFIG)
  const { ctx, access, problem, starting, loading, list, deleted, editor, removal, triggerRefresh } = page

  const lookups = useMemo<MerchandiserTeamLookups>(
    () => ({
      user: (params, teamId) => loadTeamUserOptions(ctx, params, teamId),
      buyer: (params, teamId) => loadTeamBuyerOptions(ctx, params, teamId),
    }),
    [ctx],
  )

  const filterLoaders = useMemo<MerchandiserTeamFilterLoaders>(
    () => ({
      member: (params) => loadAssignedUserOptions(ctx, params),
      buyer: (params) => loadAssignedBuyerOptions(ctx, params),
    }),
    [ctx],
  )

  const { openEdit } = editor
  const { setTarget } = removal
  const handleRowAction = useCallback(
    (record: MerchandiserTeamRecord, action: MerchandiserTeamRowAction) => {
      if (action === "open") openEdit(record.id)
      else setTarget(record)
    },
    [openEdit, setTarget],
  )

  const readOnly = editor.mode !== "create" && !access?.canUpdate
  const deletedFiltersActive = Object.values(deleted.filters).some((value) => value.trim())

  const header = (
    <ModulePageHeader
      eyebrow="Merchandising masters"
      title="Merchandiser Teams"
      description="মার্চেন্ডাইজার টিম: টিম লিডার, সদস্য (এমপ্লয়ি) আর টিম যে বায়ারদের কাজ দেখে; একটি বায়ারের সব জব তার টিমের, Job Entry ও Dashboard-এ টিম দিয়ে ফিল্টার করা যায়।"
      badges={
        problem
          ? []
          : [
              { label: `Total ${list.total}`, variant: "secondary" },
              { label: `Deleted ${deleted.total}` },
              ...(removal.recentlyDeleted ? [{ label: "Recently deleted", variant: "destructive" as const }] : []),
            ]
      }
      onRefresh={triggerRefresh}
      onCreate={!problem && access?.canCreate ? editor.openCreate : undefined}
      createLabel="New team"
    />
  )

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ScrollArea className="h-full" viewportClassName="[&>div]:!block [&>div]:!min-w-0 [&>div]:!max-w-full">
        <div className={PAGE_CLASS}>
          {starting ? (
            <PaymentPageSkeleton />
          ) : problem ? (
            <>
              {header}
              <LcEmptyState title={problem.title} description={problem.description} actionLabel={problem.actionLabel} onAction={triggerRefresh} />
            </>
          ) : (
            <>
              {header}

              {removal.recentlyDeleted && access?.canDelete ? (
                <RecentlyDeletedBanner
                  title="Recently deleted merchandiser team"
                  label={teamLabel(removal.recentlyDeleted)}
                  onRestore={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "restore")}
                  onPermanent={() => removal.recentlyDeleted && removal.openPending(removal.recentlyDeleted, "permanent")}
                />
              ) : null}

              <ActiveMerchandiserTeamsSection
                data={list.records}
                meta={list.meta}
                loading={loading}
                page={list.page}
                limit={list.limit}
                filters={list.filters}
                filterLoaders={filterLoaders}
                access={access ?? NO_ACCESS}
                onFilterChange={list.setFilters}
                onPageChange={list.setPage}
                onLimitChange={list.setLimit}
                onAction={handleRowAction}
              />

              <PaymentDeletedSection
                title="Deleted Merchandiser Teams"
                noun="merchandiser team"
                data={deleted.records}
                meta={deleted.meta}
                page={deleted.page}
                limit={deleted.limit}
                loading={loading}
                canDelete={Boolean(access?.canDelete)}
                filtersActive={deletedFiltersActive}
                filters={
                  <MerchandiserTeamFilters
                    idPrefix="filterDeletedTeam-"
                    filters={deleted.filters}
                    loaders={filterLoaders}
                    onFilterChange={deleted.setFilters}
                    onReset={() => deleted.setFilters(EMPTY_FILTERS)}
                  />
                }
                identityHeader="Team"
                identity={(record) => ({ title: record.name ?? "", subtitle: record.description ?? "" })}
                dateHeader="Team Leader"
                date={(record) => record.teamLeaderName || "-"}
                amountHeader="Members / Buyers"
                amount={(record) => `${record.memberCount} / ${record.buyerCount}`}
                onPageChange={deleted.setPage}
                onLimitChange={deleted.setLimit}
                onOpenAction={removal.openPending}
              />
            </>
          )}
        </div>
      </ScrollArea>

      <MerchandiserTeamFormDialog
        open={editor.open}
        mode={editor.mode}
        onAddNew={access?.canCreate ? editor.openCreate : undefined}
        onEdit={editor.startEdit}
        readOnly={readOnly}
        loading={editor.loading}
        submitting={editor.submitting}
        values={editor.values}
        info={editor.info}
        errors={editor.errors}
        lookups={lookups}
        onValuesChange={editor.setValues}
        onOpenChange={(open) => {
          if (!open) editor.close()
        }}
        onSubmit={editor.submit}
      />

      <PaymentDeleteDialogs
        noun="merchandiser team"
        deleteLabel={removal.target ? teamLabel(removal.target) : null}
        deleteWorking={removal.working}
        onDeleteOpenChange={(open) => {
          if (!open) removal.setTarget(null)
        }}
        onConfirmDelete={removal.confirm}
        pendingLabel={removal.pendingTarget ? teamLabel(removal.pendingTarget) : null}
        pendingMode={removal.pendingMode}
        pendingWorking={removal.pendingWorking}
        restoreNote="ফেরানোর আগে দেখা হবে টিমের সদস্য বা বায়ারদের কেউ এর মধ্যে অন্য টিমে যোগ হয়েছে কি না।"
        onPendingOpenChange={(open) => {
          if (!open) removal.closePending()
        }}
        onConfirmPending={removal.confirmPending}
      />
    </div>
  )
}
