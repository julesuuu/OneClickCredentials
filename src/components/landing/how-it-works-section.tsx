import { CreditCard, UserCheck, ClipboardList, Calendar } from 'lucide-react';

const steps = [
  {
    step: '01',
    title: 'Create account',
    desc: 'Register and complete your student profile once.',
    icon: UserCheck,
  },
  {
    step: '02',
    title: 'Select documents',
    desc: 'Choose the credentials you need in one request.',
    icon: ClipboardList,
  },
  {
    step: '03',
    title: 'Pay online or cash',
    desc: 'Checkout via Xendit or choose cash at pickup.',
    icon: CreditCard,
  },
  {
    step: '04',
    title: 'Book & collect',
    desc: 'Pick an open registrar slot and collect your copy.',
    icon: Calendar,
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-14 lg:py-20" aria-labelledby="how-it-works-heading">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-9 space-y-3">
          <h2
            id="how-it-works-heading"
            className="text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            How it works
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Four clear steps from account setup to registrar pickup.
          </p>
        </div>
        <ol className="grid md:grid-cols-4" role="list" aria-label="Process steps">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.step}
                className="relative grid grid-cols-[3rem_1fr] items-start gap-x-4 pb-7 last:pb-0 after:absolute after:top-12 after:bottom-0 after:left-6 after:border-l after:border-dashed last:after:hidden md:flex md:flex-col md:pb-0 md:pr-5 md:after:top-6 md:after:right-0 md:after:bottom-auto md:after:left-12 md:after:border-t md:after:border-l-0"
                role="listitem"
              >
                <div className="row-span-3 grid size-12 place-items-center rounded-full border border-sidebar-primary/25 bg-sidebar-primary/5 text-sidebar-primary md:mb-5">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <span className="mb-1 text-sm font-medium text-sidebar-primary">
                  Step {item.step}
                </span>
                <h3 className="mb-2 text-lg font-semibold tracking-tight">{item.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
