export interface Draft {
  documentIds: string[];
  submitToken: string;
}

// A tab can have only one active student. Keeping the owner in the envelope
// also lets a fresh page detect account changes without enumerating storage.
const KEY = "occ:request-draft:v1";
let fallback: string | null = null;
let memoryOnly = false;

function store(value: string | null) {
  fallback = value;
  try {
    if (value === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, value);
    memoryOnly = false;
  } catch {
    memoryOnly = true;
  }
}

export function clearDrafts(): void {
  store(null);
}

export function writeDraft(studentId: string, draft: Draft | null): void {
  if (!draft) {
    if (readDraft(studentId)) clearDrafts();
    return;
  }
  const { documentIds, submitToken } = draft;
  store(JSON.stringify({ studentId, documentIds, submitToken }));
}

export function readDraft(studentId: string): Draft | null {
  let raw = fallback;
  if (!memoryOnly) {
    try {
      raw = sessionStorage.getItem(KEY);
    } catch {
      // Storage may be blocked even when accessing the property.
    }
  }
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!studentId || value.studentId !== studentId) return null;
    const { documentIds, submitToken } = value;
    if (
      Array.isArray(documentIds) &&
      documentIds.length &&
      documentIds.every((id) => typeof id === "string" && id.trim()) &&
      new Set(documentIds).size === documentIds.length &&
      typeof submitToken === "string" &&
      submitToken.trim() &&
      submitToken.length <= 256
    )
      return { documentIds, submitToken };
  } catch {
    // Ignore malformed storage.
  }
  return null;
}

export function syncDraftOwner(studentId: string | null): void {
  if (!studentId || !readDraft(studentId)) clearDrafts();
}
