import { Zap, CreditCard, Clock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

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

function FeatureCard({ feature }: { feature: typeof features[0] }) {
  return (
    <div
      className={cn(
        "flex h-full flex-col gap-4 p-6 rounded-xl border border-border/60 bg-card"
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
          <feature.icon className="size-5" aria-hidden="true" />
        </div>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {feature.code}
        </span>
      </div>
      <h3 className="text-base font-semibold tracking-tight text-foreground">
        {feature.title}
      </h3>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {feature.description}
      </p>
    </div>
  );
}

export function FeaturesSection() {
  return (
    <section id="features" className="w-full border-b border-border/70 bg-muted/30 py-16 md:py-20" aria-labelledby="features-heading">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary-text">
            Capabilities
          </p>
          <h2 id="features-heading" className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Built for clear, predictable registrar requests
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Everything from document selection to pickup confirmation lives in
            one student ledger.
          </p>
        </div>
        <div
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
          role="list"
          aria-label="Key capabilities"
        >
          {features.map((feature) => (
            <div key={feature.code} role="listitem" className="h-full">
              <FeatureCard feature={feature} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}