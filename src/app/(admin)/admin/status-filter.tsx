interface StatusFilterOption {
  value: string;
  label: string;
}

interface StatusFilterProps {
  options: StatusFilterOption[];
  value: string;
  onChange: (value: string) => void;
}

export function StatusFilter({ options, value, onChange }: StatusFilterProps) {
  return (
    <div
      className="flex max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1"
      role="group"
      aria-label="Filter by status"
    >
      {options.map((option) => (
        <button
          key={option.value || "all"}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            value === option.value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
