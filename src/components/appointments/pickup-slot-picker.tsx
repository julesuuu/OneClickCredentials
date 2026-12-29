import { useId } from "react";
import { Label } from "@/components/ui/label";

const slots = [
  { value: "AM", label: "AM (8:00 – 12:00)" },
  { value: "PM", label: "PM (1:00 – 5:00)" },
];

export function PickupSlotPicker({
  value,
  onValueChange,
  disabled = false,
  available,
}: {
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  available?: string[];
}) {
  const id = useId();
  return (
    <>
      <div
        role="radiogroup"
        aria-label="Pickup time slot"
        className="mx-auto grid w-full max-w-md gap-2 sm:grid-cols-2"
      >
        {slots.map((slot) => (
          <Label
            key={slot.value}
            htmlFor={`${id}-${slot.value}`}
            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border p-3 text-sm font-medium transition-colors hover:bg-muted/35 has-checked:border-primary has-checked:bg-primary/[0.04] has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-not-allowed"
          >
            <input
              type="radio"
              name={id}
              id={`${id}-${slot.value}`}
              value={slot.value}
              checked={value === slot.value}
              disabled={
                disabled || (available && !available.includes(slot.value))
              }
              onChange={() => onValueChange(slot.value)}
              className="size-4 shrink-0 accent-primary"
            />
            {slot.label}
            {available && !available.includes(slot.value) && " · Ended"}
          </Label>
        ))}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Book up to 30 days ahead. Same-day booking ends at noon for AM and 5 PM
        for PM (Manila time).
      </p>
    </>
  );
}
