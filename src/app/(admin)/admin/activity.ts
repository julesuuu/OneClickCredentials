import { formatDateOnly } from "@/lib/appointment-rules";
import { summarizeDocuments } from "@/lib/request-documents";

export type AdminActivityType =
  | "request"
  | "payment"
  | "appointment"
  | "student";

export interface AdminActivityItem {
  id: string;
  type: AdminActivityType;
  title: string;
  description: string;
  status: string;
  timestamp: Date;
  href: string;
}

interface ActivityUser {
  name: string;
  studentProfile: { fullName: string } | null;
}

export interface ActivityRequest {
  id: string;
  status: string;
  updatedAt: Date;
  items: { documentType: { name: string } }[];
  user: ActivityUser;
}

export interface ActivityPayment {
  id: string;
  amount: number;
  status: string;
  updatedAt: Date;
  documentRequest: {
    referenceNumber: string;
    items: { documentType: { name: string } }[];
    user: ActivityUser;
  };
}

export interface ActivityAppointment {
  id: string;
  date: Date;
  timeSlot: string;
  status: string;
  updatedAt: Date;
  documentRequest: {
    referenceNumber: string;
    items: { documentType: { name: string } }[];
    user: ActivityUser;
  };
}

export interface ActivityStudent {
  id: string;
  fullName: string;
  isProfileComplete: boolean;
  updatedAt: Date;
}

interface BuildAdminActivityInput {
  requests: ActivityRequest[];
  payments: ActivityPayment[];
  appointments: ActivityAppointment[];
  students: ActivityStudent[];
}

function displayStudentName(user: ActivityUser) {
  return user.studentProfile?.fullName ?? user.name;
}

export function buildAdminActivity({
  requests,
  payments,
  appointments,
  students,
}: BuildAdminActivityInput): AdminActivityItem[] {
  return [
    ...requests.map((request) => ({
      id: `request-${request.id}`,
      type: "request" as const,
      title: summarizeDocuments(
        request.items.map((item) => item.documentType.name),
      ),
      description: `${displayStudentName(request.user)} requested`,
      status: request.status,
      timestamp: request.updatedAt,
      href: "/admin/requests",
    })),
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      type: "payment" as const,
      title: `₱${payment.amount.toLocaleString()}`,
      description: `${displayStudentName(
        payment.documentRequest.user,
      )} • ${summarizeDocuments(
        payment.documentRequest.items.map((item) => item.documentType.name),
      )}`,
      status: payment.status,
      timestamp: payment.updatedAt,
      href: "/admin/payments?view=history",
    })),
    ...appointments.map((appointment) => ({
      id: `appointment-${appointment.id}`,
      type: "appointment" as const,
      title: `${appointment.timeSlot} session`,
      description: `${displayStudentName(
        appointment.documentRequest.user,
      )} • ${summarizeDocuments(
        appointment.documentRequest.items.map((item) => item.documentType.name),
      )} • ${formatDateOnly(appointment.date, { month: "short", day: "numeric" })}`,
      status: appointment.status,
      timestamp: appointment.updatedAt,
      href: "/admin/appointments",
    })),
    ...students.map((student) => ({
      id: `student-${student.id}`,
      type: "student" as const,
      title: student.fullName,
      description: "Student profile",
      status: student.isProfileComplete ? "Complete" : "Incomplete",
      timestamp: student.updatedAt,
      href: "/admin/accounts",
    })),
  ]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 10);
}
