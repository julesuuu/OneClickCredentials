import { CreditCard, UserCheck, ClipboardList, Calendar } from "lucide-react";

interface PricingItem {
  name: string;
  price: number;
  description: string;
}

const pricing: PricingItem[] = [
  { name: "Transcript of Records (TOR)", price: 500, description: "Official academic record" },
  { name: "Diploma", price: 300, description: "Graduation certificate" },
  { name: "Good Moral Character", price: 100, description: "Character certification" },
  { name: "Certificate of Enrollment", price: 200, description: "Current enrollment proof" },
  { name: "Certificate of Grades", price: 150, description: "Grade summary" },
  { name: "Honorable Dismissal", price: 250, description: "Transfer credential" },
];

export function PricingSection() {
  return (
    <section
      className="w-full border-b border-border/70 bg-muted/30 pt-14 pb-16"
      aria-labelledby="pricing-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-[22px] max-w-[65ch]">
          <h2
            id="pricing-heading"
            className="mb-2.5 text-[clamp(1.75rem,4vw,2.25rem)] leading-[1.11] font-bold tracking-[-0.025em] text-balance"
          >
            Transparent document pricing
          </h2>
          <p className="text-base leading-[1.5] text-muted-foreground">
            Standard per-copy fees. Pay online or at the cashier on pickup.
          </p>
        </div>

        <ul className="border-b border-border" aria-label="Document fees">
          {pricing.map((item) => (
            <li
              key={item.name}
              className="flex items-baseline justify-between gap-6 border-t border-border py-[11px]"
            >
              <span className="text-[0.9375rem] font-medium text-foreground">
                {item.name}
                <span className="mt-0.5 block text-[0.8125rem] font-normal text-muted-foreground">
                  {item.description}
                </span>
              </span>
              <span className="shrink-0 font-mono text-[0.9375rem] font-semibold tabular-nums text-foreground">
                ₱{item.price.toLocaleString()}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-[26px] text-sm leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">Payment methods:</span>{" "}
          GCash · Maya · QR Ph · Cash on Pickup · ₱ PHP per copy. No platform fees.
        </p>
      </div>
    </section>
  );
}

const steps = [
  {
    step: "01",
    title: "Create account",
    desc: "Register and complete your student profile once.",
    icon: UserCheck,
  },
  {
    step: "02",
    title: "Select documents",
    desc: "Choose the credentials you need in one request.",
    icon: ClipboardList,
  },
  {
    step: "03",
    title: "Pay online or cash",
    desc: "Checkout via Xendit or choose cash at pickup.",
    icon: CreditCard,
  },
  {
    step: "04",
    title: "Book & collect",
    desc: "Pick an open registrar slot and collect your copy.",
    icon: Calendar,
  },
];

export function HowItWorksSection() {
  return (
    <section className="w-full border-b border-border/70 bg-background py-16 md:py-20" aria-labelledby="how-it-works-heading">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-12 mx-auto max-w-2xl space-y-2 text-center">
          <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary-text">
            Workflow
          </p>
          <h2 id="how-it-works-heading" className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            How it works
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Four clear steps from account setup to registrar pickup.
          </p>
        </div>
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" role="list" aria-label="Process steps">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.step}
                className="group flex flex-col items-center text-center p-6 rounded-xl border border-border/60 bg-card transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-lg"
                role="listitem"
              >
                <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary-text group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="size-6" aria-hidden="true" />
                </div>
                <span className="mb-2 block font-mono text-xs font-semibold tabular-nums text-primary-text">
                  Step {item.step}
                </span>
                <h3 className="mb-2 text-base font-semibold tracking-tight text-foreground">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {item.desc}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
