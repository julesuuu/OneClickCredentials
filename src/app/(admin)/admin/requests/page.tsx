import RequestsManager from "./RequestsManager";

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const { status } = await searchParams;
  const initialFilter = Array.isArray(status) ? status[0] : status;

  return <RequestsManager initialFilter={initialFilter} />;
}
