import { CLINIC_TIME_ZONE, formatDateOnly } from "@/lib/appointment-rules";
import type { getAdminRequestRecord } from "./actions";

type Pickup = NonNullable<
  NonNullable<Awaited<ReturnType<typeof getAdminRequestRecord>>>["appointment"]
>;

const sources = {
  STUDENT: "Student portal",
  REGISTRAR: "Registrar cancellation",
  DATE_CLOSURE: "Pickup date closed",
  REQUEST_REJECTION: "Request rejected",
  PAYMENT_REFUND: "Payment refunded",
};

const roles: Record<string, string> = {
  user: "Student",
  admin: "Registrar",
  superadmin: "Superadmin",
};

const manilaTime = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: CLINIC_TIME_ZONE,
});

export function PickupCancellationHistory({ pickup }: { pickup: Pickup }) {
  const { cancellations, cancellationHistorySince } = pickup;
  const cutoff = cancellationHistorySince && (
    <p className="mt-1 text-sm text-muted-foreground">
      Tracking began {manilaTime.format(cancellationHistorySince)} (Manila time).
      Earlier cancellations are unavailable.
    </p>
  );

  if (!cancellations.length) {
    return cutoff ?? (
      <p className="mt-1 text-sm text-muted-foreground">No cancellations recorded.</p>
    );
  }

  return (
    <details>
      <summary className="cursor-pointer rounded-md py-3 text-sm font-medium hover:text-primary-text focus-visible:outline-2 focus-visible:outline-ring">
        Cancellation history ({cancellations.length})
      </summary>
      <ol className="my-2 flex flex-col gap-4 border-l pl-4 text-sm">
        {cancellations.map((event) => (
          <li key={event.id} className="relative flex min-w-0 flex-col gap-1 wrap-anywhere">
            <span aria-hidden className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-border" />
            <p className="font-medium">
              {formatDateOnly(event.date)} · {event.timeSlot} · {sources[event.source]}
            </p>
            <p className="text-muted-foreground">
              Cancelled by {event.actorName} ({roles[event.actorRole] ?? event.actorRole})
              <br />
              <time dateTime={event.cancelledAt.toISOString()}>
                {manilaTime.format(event.cancelledAt)} (Manila time)
              </time>
            </p>
            <p className="whitespace-pre-wrap">{event.reason ?? "No reason provided."}</p>
            {event.closureEmail && (
              <p className="text-muted-foreground">
                {event.closureEmail === "accepted"
                  ? "Closure email accepted by provider."
                  : `Closure email ${event.closureEmail}. Verify delivery before following up.`}
              </p>
            )}
          </li>
        ))}
      </ol>
      {cutoff}
    </details>
  );
}
