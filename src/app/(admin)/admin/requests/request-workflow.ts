export function scheduledPickupVersion(
  pickup: { status: string; id: string; updatedAt: Date } | null,
) {
  return pickup?.status === "Scheduled"
    ? { id: pickup.id, updatedAt: pickup.updatedAt.toISOString() }
    : null;
}

// Only active requests expose a next step or allow a separate rejection.
export function requestNextAction(status: string) {
  switch (status) {
    case "Pending":
      return { label: "Process request", nextStatus: "Processing" } as const;
    case "Processing":
      return { label: "Mark ready for pickup", nextStatus: "Ready" } as const;
    case "Ready":
      return { label: "Mark completed", nextStatus: "Completed" } as const;
    default:
      return null;
  }
}
