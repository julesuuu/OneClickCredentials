import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CreditCard, Wallet, UserCheck, ClipboardList, Calendar } from "lucide-react";

interface PricingItem {
  name: string;
  price: number;
  popular?: boolean;
  description?: string;
}

const pricing: PricingItem[] = [
  { name: "Transcript of Records (TOR)", price: 500, popular: true, description: "Official academic record" },
  { name: "Diploma", price: 300, description: "Graduation certificate" },
  { name: "Good Moral Character", price: 100, description: "Character certification" },
  { name: "Certificate of Enrollment", price: 200, description: "Current enrollment proof" },
  { name: "Certificate of Grades", price: 150, description: "Grade summary" },
  { name: "Honorable Dismissal", price: 250, description: "Transfer credential" },
];

const paymentMethods = [
  { icon: CreditCard, label: "GCash" },
  { icon: Wallet, label: "Maya" },
  { icon: CreditCard, label: "QR Ph" },
  { icon: Wallet, label: "Cash on Pickup" },
];

export function PricingSection() {
  return (
    <section className="w-full border-b border-border/70 bg-muted/30 py-16 md:py-20" aria-labelledby="pricing-heading">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary-text">
            Fee Schedule
          </p>
          <h2 id="pricing-heading" className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Transparent document pricing
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Standard per-copy fees with no hidden processing charges. Pay
            online or at the cashier upon pickup.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80 bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/45 hover:bg-muted/45">
                <TableHead className="px-5 py-3.5 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                  Document Type
                </TableHead>
                <TableHead className="px-5 py-3.5 text-right text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                  Fee
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pricing.map((item) => (
                <TableRow key={item.name} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="px-5 py-4 text-sm font-medium text-foreground">
                    <span>{item.name}</span>
                    {item.description && (
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-4 text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                    ₱{item.price.toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Payment methods:</span>
            <div className="flex items-center gap-2">
              {paymentMethods.map((pm, idx) => (
                <Badge key={idx} variant="outline" className="gap-1 text-xs">
                  <pm.icon className="size-3" />
                  {pm.label}
                </Badge>
              ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-mono">₱</span>PHP per copy. No platform fees.
          </p>
        </div>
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
                className="group flex flex-col items-center text-center p-6 rounded-xl border border-border/60 bg-card transition-all duration-300 hover:border-primary/30 hover:shadow-lg"
                role="listitem"
              >
                <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary-text transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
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