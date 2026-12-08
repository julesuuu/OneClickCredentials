export function legacyPaymentHref(status?: string) {
  if (status === "Pending") return "/admin/requests?view=review";
  const params = new URLSearchParams({ view: "history" });
  if (status) params.set("status", status);
  return `/admin/requests?${params}`;
}

/** Keep client-side filters and record selection bookmarkable without refetching the page. */
export function updateWorkspaceParams(
  values: Record<string, string | null>,
  push = false,
) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(values)) {
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
  if (push) window.history.pushState({ fromQueue: true }, "", url);
  else
    window.history.replaceState(
      { fromQueue: window.history.state?.fromQueue },
      "",
      url,
    );
}

export function scheduleHref(booking: string, context = "") {
  const source = new URLSearchParams(context);
  const params = new URLSearchParams({ booking });
  for (const key of ["q", "date", "status"]) {
    const value = source.get(key);
    if (value) params.set(key, value);
  }
  return `/admin/appointments?${params}`;
}
