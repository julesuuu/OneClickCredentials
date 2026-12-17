"use client";

import type { LookupTab } from "./types";

const tabs: { id: LookupTab; label: string }[] = [
  { id: "account", label: "Account" },
  { id: "requests", label: "Requests" },
  { id: "appointments", label: "Appointments" },
];

export function LookupTabs({
  tab,
  onTabChange,
}: {
  tab: LookupTab;
  onTabChange: (tab: LookupTab) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Lookup record sections"
      className="flex gap-1 overflow-x-auto border-b"
    >
      {tabs.map((item) => {
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`lookup-tab-${item.id}`}
            aria-selected={active}
            aria-controls="lookup-panel"
            onClick={() => onTabChange(item.id)}
            className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none ${
              active
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
