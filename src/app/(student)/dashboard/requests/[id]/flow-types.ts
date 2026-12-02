export type FlowStep = "details" | "payment" | "appointment";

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

export interface RequestFlowData {
  request: {
    id: string;
    quantity: number;
    totalPrice: number;
    notes: string | null;
    status: string;
    createdAt: string;
    documentTypeName: string;
    unitPrice: number;
  };
  payment: FlowPayment | null;
  appointment: FlowAppointment | null;
  steps: { details: boolean; payment: boolean; appointment: boolean };
  isTerminal: boolean;
  nextStep: FlowStep;
}
