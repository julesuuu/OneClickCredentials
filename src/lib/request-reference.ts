export function formatRequestReference(year: number, sequence: number): string {
  return `OCC-${year}-${String(sequence).padStart(4, "0")}`;
}
