import { useId } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const slots = [
  { value: "AM", label: "AM (8:00 – 12:00)" },
  { value: "PM", label: "PM (1:00 – 5:00)" },
];

export function PickupSlotPicker({
  value,
  onValueChange,
  disabled = false,
}: {
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <RadioGroup
      aria-label="Pickup time slot"
      className="mx-auto grid w-full max-w-md gap-2 sm:grid-cols-2"
      value={value}
      disabled={disabled}
      onValueChange={onValueChange}
    >
      {slots.map((slot) => (
        <Label
          key={slot.value}
          htmlFor={`${id}-${slot.value}`}
          className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border p-3 text-sm font-medium transition-colors hover:bg-muted/35 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/[0.04]"
        >
          <RadioGroupItem value={slot.value} id={`${id}-${slot.value}`} />
          {slot.label}
        </Label>
      ))}
    </RadioGroup>
  );
}
