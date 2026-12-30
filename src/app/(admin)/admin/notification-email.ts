import { after } from "next/server";
import prisma from "@/lib/prisma";
import {
  sendClosureEmails,
  sendStudentNotificationEmail,
  type StudentNotificationEmailInput,
} from "@/lib/email";

export function scheduleClosureEmails(
  inputs: (StudentNotificationEmailInput & { cancellationIds: number[] })[],
) {
  after(async () => {
    const outcomes = await sendClosureEmails(inputs);
    // A crash leaves pending evidence for manual verification. Never resend blindly.
    for (const closureEmail of new Set(outcomes)) {
      const ids = inputs.flatMap((input, i) =>
        outcomes[i] === closureEmail ? input.cancellationIds : []);
      await prisma.appointmentCancellation.updateMany({
        where: { id: { in: ids }, source: "DATE_CLOSURE", closureEmail: "pending" },
        data: { closureEmail },
      });
    }
  });
}

// Only for committed changes whose response doesn't report delivery status.
export function scheduleNotificationEmail(
  input: Parameters<typeof sendStudentNotificationEmail>[0],
) {
  after(async () => {
    await sendStudentNotificationEmail(input);
  });
}
