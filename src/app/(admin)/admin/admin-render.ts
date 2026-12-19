import "server-only";

import { cache } from "react";
import { earliestBookableDate } from "@/lib/appointment-rules";
import { requireAdmin } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";

// Share work between the layout and page only within one server render.
export const requireAdminForRender = cache(requireAdmin);

export const todaysSchedule = cache(() => {
  const start = earliestBookableDate();
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 1);
  const where = { status: "Scheduled", date: { gte: start, lt: end } };
  return {
    where,
    count: Promise.resolve(prisma.appointment.count({ where })),
  };
});
