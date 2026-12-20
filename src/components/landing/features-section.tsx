import { Zap, CreditCard, Clock, MapPin } from 'lucide-react';

const features = [
  {
    icon: Zap,
    title: 'Multi-document requests',
    description:
      'Bundle up to ten academic documents in a single submission without standing in registrar queues.',
  },
  {
    icon: CreditCard,
    title: 'Online or cash on pickup',
    description:
      'Pay instantly via Xendit (GCash, Maya, or QR Ph) or settle in cash at the cashier when collecting.',
  },
  {
    icon: Clock,
    title: 'Live stage tracking',
    description:
      'Follow every request from submission through processing, ready for pickup, and completion.',
  },
  {
    icon: MapPin,
    title: 'Scheduled pickup windows',
    description:
      'Reserve an AM or PM window on open registrar dates, and reschedule if your schedule changes.',
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="border-b py-14 lg:py-20" aria-labelledby="features-heading">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-3">
          <h2
            id="features-heading"
            className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
          >
            Built for clear, predictable registrar requests
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Manage everything from document selection to pickup confirmation in your student
            dashboard.
          </p>
        </div>
        <ul className="grid gap-x-14 gap-y-8 sm:grid-cols-2">
          {features.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex gap-4">
              <Icon aria-hidden className="mt-1 size-5 shrink-0 text-sidebar-primary" />
              <div>
                <h3 className="mb-2 text-lg font-semibold tracking-tight">{title}</h3>
                <p className="leading-relaxed text-muted-foreground">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
