export function queuePageNumber(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page <= 100_000_000 ? page : 1;
}

export function legacyPaymentHref(
  query: Record<string, string | string[] | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(key, first);
  }
  // A selected request belongs to a payment-to-request deep link, not to the
  // retired combined payment view on the requests page.
  if (params.has("request")) return null;
  const view = params.get("view");
  return view === "history" || view === "review" || view === "exceptions"
    ? `/admin/payments?${params}`
    : null;
}

export function paymentViewFor(view: string | null, status: string | null) {
  if (view === "history" || view === "review" || view === "exceptions") return view;
  return status && status !== "Pending" ? "history" : "review";
}

// Only carry query state. The return destination is always the sibling route.
export function linkedRecordHref(
  fromPayment: boolean,
  id: string,
  search: string,
) {
  const current = new URLSearchParams(search);
  const origin = current.get("origin");
  const target = new URLSearchParams(origin || "");
  target.delete("origin");
  target.set("request", id);
  if (!origin) {
    target.set("origin", current.toString());
    if (!fromPayment) target.set("view", "history");
  }
  return `/admin/${fromPayment ? "requests" : "payments"}?${target}`;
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
  for (const key of ["q", "date", "status", "sort", "page", "review", "slot"]) {
    const value = source.get(key);
    if (value) params.set(key, value);
  }
  return `/admin/appointments?${params}`;
}

export function dashboardRequestHref(id: string, checkout = false) {
  const params = new URLSearchParams({ request: id });
  if (checkout) params.set("view", "exceptions");
  return `/admin/${checkout ? "payments" : "requests"}?${params}`;
}

export function appointmentQueueHref({
  date,
  review,
  slot,
}: { date?: string; review?: boolean; slot?: string }) {
  const params = new URLSearchParams({ status: "Scheduled" });
  if (date) params.set("date", date);
  if (review) params.set("review", "1");
  if (slot) params.set("slot", slot);
  return `/admin/appointments?${params}`;
}
