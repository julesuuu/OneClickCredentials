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
      className="flex flex-wrap gap-x-1 border-b"
      onKeyDown={(event) => {
        const index = tabs.findIndex((item) => item.id === tab);
        const next = {
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          ArrowRight: (index + 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.currentTarget.querySelectorAll("button")[next]?.focus();
        onTabChange(tabs[next].id);
      }}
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
            tabIndex={active ? 0 : -1}
            onClick={() => onTabChange(item.id)}
            className={`min-h-11 min-w-11 max-w-full border-b-2 px-1.5 text-sm font-medium wrap-anywhere transition-colors focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none sm:px-3 ${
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
