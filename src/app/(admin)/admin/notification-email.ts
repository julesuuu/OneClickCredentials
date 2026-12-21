import { after } from "next/server";
import { sendStudentNotificationEmail } from "@/lib/email";

// Only for committed changes whose response doesn't report delivery status.
export function scheduleNotificationEmail(
  input: Parameters<typeof sendStudentNotificationEmail>[0],
) {
  after(async () => {
    await sendStudentNotificationEmail(input);
  });
}
