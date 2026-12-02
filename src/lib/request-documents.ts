export function summarizeDocuments(names: string[], max = 2): string {
  if (names.length === 0) return "No documents";

  const limit = Math.max(1, max);
  if (names.length <= limit) return names.join(", ");

  const shown = names.slice(0, limit).join(", ");
  return `${shown} + ${names.length - limit} more`;
}

export function documentCountLabel(count: number): string {
  return `${count} document${count === 1 ? "" : "s"}`;
}
