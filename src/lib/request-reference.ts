export function formatRequestReference(year: number, sequence: number): string {
  return `OCC-${year}-${String(sequence).padStart(4, "0")}`;
}

export function parseClaimReference(value: unknown): string | null {
  return typeof value === "string" && /^OCC-\d{4}-\d{4,10}$/.test(value) ? value : null;
}
