"use client";

import { useSearchParams } from "next/navigation";
import { updateWorkspaceParams } from "../workspace-links";
import { Button } from "@/components/ui/button";
import AppointmentsManager from "./AppointmentsManager";
import { AvailabilityManager } from "./AvailabilityManager";

type Tab = "appointments" | "availability";

export function AppointmentsTabs() {
  const tab =
    useSearchParams().get("tab") === "availability"
      ? "availability"
      : "appointments";
  const setTab = (tab: Tab) => updateWorkspaceParams({ tab, booking: null });

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <Button
          variant={tab === "appointments" ? "default" : "outline"}
          onClick={() => setTab("appointments")}
        >
          Appointments
        </Button>
        <Button
          variant={tab === "availability" ? "default" : "outline"}
          onClick={() => setTab("availability")}
        >
          Availability
        </Button>
      </div>

      {tab === "appointments" ? (
        <AppointmentsManager />
      ) : (
        <AvailabilityManager />
      )}
    </div>
  );
}
