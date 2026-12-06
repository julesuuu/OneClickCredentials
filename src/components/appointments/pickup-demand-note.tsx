export function PickupDemandNote({ busy }: { busy: boolean }) {
  return (
    <p role="status" className="text-sm text-muted-foreground empty:sr-only">
      {busy ? "This pickup window is busy. You can still book it, or choose another time." : null}
    </p>
  );
}
