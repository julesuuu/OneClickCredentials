export type AdminLookupKind = "student" | "request" | "appointment";

export type LookupTab = "account" | "requests" | "appointments";

export interface AdminLookupResult {
  kind: AdminLookupKind;
  id: string;
  label: string;
  description: string;
  userId: string;
}

export interface LookupRequestItem {
  id: string;
  referenceNumber: string;
  status: string;
  createdAt: string;
}

export interface LookupAppointmentItem {
  id: string;
  date: Date;
  timeSlot: string;
  status: string;
  documentRequest: { referenceNumber: string };
}

export interface LookupPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface LookupSelection extends AdminLookupResult {
  initialTab: LookupTab;
}

export const lookupTabsByKind = {
  student: "account",
  request: "requests",
  appointment: "appointments",
} satisfies Record<AdminLookupKind, LookupTab>;
