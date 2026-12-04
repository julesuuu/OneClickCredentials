"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import AppointmentsManager from "./AppointmentsManager";
import { AvailabilityManager } from "./AvailabilityManager";

type Tab = "appointments" | "availability";

export function AppointmentsTabs() {
  const [tab, setTab] = useState<Tab>("appointments");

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

      {tab === "appointments" ? <AppointmentsManager /> : <AvailabilityManager />}
    </div>
  );
}
