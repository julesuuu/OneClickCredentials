import { Button } from "@/components/ui/button";

export function LookupLoadMore({
  label,
  isLoading,
  isError,
  onLoad,
}: {
  label: string;
  isLoading: boolean;
  isError: boolean;
  onLoad: () => void;
}) {
  return (
    <div className="space-y-2">
      {isError && <p role="status">Could not load more {label}.</p>}
      <Button
        variant="outline"
        aria-disabled={isLoading}
        onClick={() => {
          if (!isLoading) onLoad();
        }}
      >
        {isLoading ? "Loading…" : `Load more ${label}`}
      </Button>
    </div>
  );
}
