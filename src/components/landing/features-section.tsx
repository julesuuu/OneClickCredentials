import { Zap, CreditCard, Clock, MapPin } from "lucide-react";

const features = [
  {
    code: "01",
    icon: Zap,
    title: "Multi-document requests",
    description:
      "Bundle up to ten academic documents in a single submission without standing in registrar queues.",
  },
  {
    code: "02",
    icon: CreditCard,
    title: "Online or cash on pickup",
    description:
      "Pay instantly via Xendit (GCash, Maya, or QR Ph) or settle in cash at the cashier when collecting.",
  },
  {
    code: "03",
    icon: Clock,
    title: "Live stage tracking",
    description:
      "Follow every request from submission through processing, ready for pickup, and completion.",
  },
  {
    code: "04",
    icon: MapPin,
    title: "Scheduled pickup windows",
    description:
      "Reserve an AM or PM window on open registrar dates, and reschedule if your schedule changes.",
  },
];

export function FeaturesSection() {
  return (
    <section className="w-full border-b border-border/70 bg-muted/30 py-16 md:py-20">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary">
            Capabilities
          </p>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Built for clear, predictable registrar requests
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Everything from document selection to pickup confirmation lives in
            one student ledger.
          </p>
        </div>
        <div className="grid divide-y overflow-hidden rounded-xl border border-border/80 bg-card sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
          {features.map((feature) => (
            <div key={feature.code} className="flex flex-col gap-3 p-6">
              <div className="flex items-center justify-between">
                <div className="flex size-9 items-center justify-center rounded-md border border-border/70 bg-muted/40 text-primary">
                  <feature.icon className="size-4" />
                </div>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {feature.code}
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight">
                {feature.title}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
