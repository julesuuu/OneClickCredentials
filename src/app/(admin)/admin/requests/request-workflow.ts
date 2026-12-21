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
