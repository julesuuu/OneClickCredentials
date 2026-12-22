import type { CheckoutState } from "@/lib/request-rules";

export type FlowStep = "details" | "payment" | "appointment";

export interface FlowDocumentType {
  id: string;
  name: string;
  description: string | null;
  price: number;
}

export interface FlowPayment {
  id: string;
  amount: number;
  status: string;
  channel: string | null;
  method: string;
  failureReason: string | null;
  paidAt: string | null;
}

export interface FlowAppointment {
  id: string;
  date: string; // yyyy-MM-dd
  timeSlot: string;
  status: string;
}

export interface FlowDocument {
  documentTypeId: string;
  name: string;
  unitPrice: number;
}

export interface RequestFlowData {
  request: {
    id: string;
    referenceNumber: string;
    documents: FlowDocument[];
    documentSummary: string;
    totalPrice: number;
    status: string;
    declineReason: string | null;
    createdAt: string;
  };
  payment: FlowPayment | null;
  appointment: FlowAppointment | null;
  steps: { details: boolean; payment: boolean; appointment: boolean };
  isTerminal: boolean;
  nextStep: FlowStep;
  revision: number;
  canEdit: boolean;
  canCancel: boolean;
  checkout: CheckoutState;
  canVerifyCheckout?: boolean;
  studentId: string;
  documentTypes: FlowDocumentType[];
  blockedDocumentTypeIds: string[];
}
