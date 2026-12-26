import { CreditCard, UserCheck, ClipboardList, Calendar } from "lucide-react";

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
    desc: "Choose one or more available documents and review the fees.",
    icon: ClipboardList,
  },
  {
    step: "03",
    title: "Choose how to pay",
    desc: "Pay online or choose to pay cash when you collect.",
    icon: CreditCard,
  },
  {
    step: "04",
    title: "Book & collect",
    desc: "Book an available AM or PM window. Check that your request is Ready before visiting.",
    icon: Calendar,
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="w-full border-b border-border/70 bg-background py-16 md:py-20" aria-labelledby="how-it-works-heading">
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
                className="flex flex-col items-center text-center p-6 rounded-xl border border-border/60 bg-card"
                role="listitem"
              >
                <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary-text">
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
