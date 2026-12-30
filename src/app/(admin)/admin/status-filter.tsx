interface StatusFilterOption {
  value: string;
  label: string;
}

interface StatusFilterProps {
  label?: string;
  options: StatusFilterOption[];
  value: string;
  onChange: (value: string) => void;
}

export function StatusFilter({
  label = "Filter by status",
  options,
  value,
  onChange,
}: StatusFilterProps) {
  return (
    <div
      className="flex w-full max-w-full flex-wrap gap-1 rounded-lg bg-secondary p-1 ring-1 ring-border sm:w-auto"
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value || "all"}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 flex-auto whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring sm:flex-none md:min-h-9 ${
            value === option.value
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
