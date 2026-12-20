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
      id="pricing"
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
