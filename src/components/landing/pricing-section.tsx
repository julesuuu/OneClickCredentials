import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const pricing = [
  { name: "Transcript of Records (TOR)", price: 500 },
  { name: "Diploma", price: 300 },
  { name: "Good Moral Character", price: 100 },
  { name: "Certificate of Enrollment", price: 200 },
  { name: "Certificate of Grades", price: 150 },
  { name: "Honorable Dismissal", price: 250 },
];

export function PricingSection() {
  return (
    <section className="w-full border-b border-border/70 bg-muted/30 py-16 md:py-20">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <div className="space-y-3">
            <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary">
              Fee Schedule
            </p>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Transparent document pricing
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Standard per-copy fees with no hidden processing charges. Pay
              online or at the cashier upon pickup.
            </p>
          </div>

          <Card className="w-full gap-0 overflow-hidden py-0">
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
                  <TableRow key={item.name} className="hover:bg-muted/30">
                    <TableCell className="px-5 py-3.5 text-sm font-medium text-foreground">
                      {item.name}
                    </TableCell>
                    <TableCell className="px-5 py-3.5 text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                      ₱{item.price.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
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
  },
  {
    step: "02",
    title: "Select documents",
    desc: "Choose the credentials you need in one request.",
  },
  {
    step: "03",
    title: "Pay online or cash",
    desc: "Checkout via Xendit or choose cash at pickup.",
  },
  {
    step: "04",
    title: "Book & collect",
    desc: "Pick an open registrar slot and collect your copy.",
  },
];

export function HowItWorksSection() {
  return (
    <section className="w-full border-b border-border/70 bg-background py-16 md:py-20">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary">
            Workflow
          </p>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Four clear steps from account setup to registrar pickup.
          </p>
        </div>
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((item) => (
            <li
              key={item.step}
              className="space-y-2.5 border-t-2 border-border pt-4"
            >
              <span className="block font-mono text-xs font-semibold tabular-nums text-primary">
                Step {item.step}
              </span>
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {item.desc}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
