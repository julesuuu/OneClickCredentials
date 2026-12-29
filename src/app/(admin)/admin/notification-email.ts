import { after } from "next/server";
import {
  sendClosureEmails,
  sendStudentNotificationEmail,
  type StudentNotificationEmailInput,
} from "@/lib/email";

export function scheduleClosureEmails(inputs: StudentNotificationEmailInput[]) {
  after(() => sendClosureEmails(inputs));
}

// Only for committed changes whose response doesn't report delivery status.
export function scheduleNotificationEmail(
  input: Parameters<typeof sendStudentNotificationEmail>[0],
) {
  after(async () => {
    await sendStudentNotificationEmail(input);
  });
}
