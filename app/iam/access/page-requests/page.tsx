import { PageAccessRequestsWorkspace } from "@/features/iam/page-access-requests/page-access-requests-workspace"

// ?request=<id>&organization=<id>: the link of a "Request access" notification or email opens that request.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { request, organization } = await searchParams
  const requestId = typeof request === "string" ? request : ""
  const organizationId = typeof organization === "string" ? organization : ""

  return (
    <PageAccessRequestsWorkspace
      key={`${requestId}:${organizationId}`}
      apiUrl={process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5299"}
      linkedRequestId={requestId}
      linkedOrganizationId={organizationId}
    />
  )
}
