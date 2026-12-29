"use client";

import { useQuery } from "@tanstack/react-query";
import { todayKeyInManila } from "@/lib/appointment-rules";
import { Button } from "@/components/ui/button";
import { getAvailableAppointmentDates } from "./requests/flow-actions";

export function usePickupDates(enabled = true) {
  return useQuery({
    queryKey: ["student", "pickup-dates"],
    queryFn: () => getAvailableAppointmentDates(),
    enabled,
    gcTime: 0,
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      query.state.data?.[0]?.date === todayKeyInManila() ? 60_000 : false,
    select: (rows) => new Map(rows.map((row) => [row.date, row])),
  });
}

export function PickupDatesNotice({
  query,
}: {
  query: Pick<
    ReturnType<typeof usePickupDates>,
    "isPending" | "isError" | "refetch"
  >;
}) {
  if (query.isPending) return <p role="status">Loading pickup dates…</p>;
  return (
    <div className="space-y-3 text-sm">
      {query.isError ? (
        <p role="alert">
          Could not load pickup dates. Check your connection and try again.
        </p>
      ) : (
        <p role="status">
          No pickup dates are open yet. Please check back later.
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        className="w-full sm:w-auto"
        onClick={() => void query.refetch()}
      >
        {query.isError ? "Try again" : "Check again"}
      </Button>
    </div>
  );
}
