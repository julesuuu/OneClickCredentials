import Link from "next/link";
import { formatDateOnly, manilaToday } from "@/lib/appointment-rules";
import { formatRequestReference } from "@/lib/request-reference";
import { ArrowRight, Calendar, Check, CreditCard, Stamp } from "lucide-react";
import { TrackerMotion } from "@/components/landing/tracker-motion";
import styles from "@/components/landing/tracker.module.css";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const previewStages = [
  { label: "Submitted", done: true },
  { label: "Processing", done: true },
  { label: "Ready", current: true },
  { label: "Completed", done: false },
];

function ProgressStep({ stage }: { stage: typeof previewStages[0] }) {
  return (
    <li
      aria-current={stage.current ? "step" : undefined}
      className={cn("min-w-0 space-y-2.5", (stage.done || stage.current) && styles.stage)}
    >
      <div aria-hidden="true" className="relative rounded-full bg-border">
        <div
          className={cn(
            styles.fill, "h-1 w-full rounded-full",
            stage.done
              ? "bg-primary"
              : stage.current
              ? "bg-primary/60"
              : "bg-border"
          )}
        />
        {stage.done && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary p-0.5 text-primary-foreground">
            <Check className={cn(styles.check, "size-3 shrink-0")} strokeWidth={3} />
          </div>
        )}
      </div>
      <div className="flex items-center gap-1 text-xs leading-tight mt-1.5">
        <span
          className={cn(
            "wrap-anywhere",
            stage.current
              ? "font-semibold text-primary-text"
              : stage.done
              ? "font-medium text-foreground"
              : "text-muted-foreground"
          )}
        >
          {stage.label}
          {stage.done && <span className="sr-only"> (done)</span>}
        </span>
      </div>
    </li>
  );
}

function TrackerPreview() {
  const submittedDate = manilaToday();
  const pickupDate = new Date(submittedDate);
  pickupDate.setUTCDate(pickupDate.getUTCDate() + 7);

  return (
    <TrackerMotion>
      <Card className="@container gap-0 overflow-hidden py-0 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-border/70 bg-muted/40 px-4 py-2.5">
          <span className="font-mono text-xs font-medium tracking-wider uppercase text-muted-foreground">
            Sample Tracker View
          </span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            Illustrative
          </span>
        </div>
        <CardHeader className="gap-2 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 grow basis-56 space-y-1">
              <p className="text-base font-semibold leading-snug text-foreground">
                Transcript of Records (TOR)
              </p>
              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                {formatRequestReference(submittedDate.getUTCFullYear(), 418)}
                <span className="block">Submitted {formatDateOnly(submittedDate)}</span>
              </p>
            </div>
            <span
              data-stamp=""
              className={cn(
                styles.stamp,
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border-[3px] border-double border-current",
                "bg-primary/5 px-2 py-1 text-xs font-bold tracking-wide text-primary-text uppercase",
              )}
            >
              <Stamp aria-hidden="true" className="size-4" />
              Ready
            </span>
          </div>
          <ol className="grid grid-cols-2 gap-x-2 gap-y-5 pt-4 @xs:grid-cols-4" role="list" aria-label="Request progress stages">
            {previewStages.map((stage) => (
              <ProgressStep key={stage.label} stage={stage} />
            ))}
          </ol>
        </CardHeader>
        <CardContent className="pb-4">
          <div className="grid gap-3 rounded-lg border border-border/70 bg-muted/35 p-3 sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
                <CreditCard className="size-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-muted-foreground">Payment</p>
                <p className="text-sm font-medium">
                  <span className="font-mono font-semibold tabular-nums">₱500</span>{" "}
                  <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    · Paid
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
                <Calendar className="size-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-muted-foreground">Pickup</p>
                <p className="text-sm">
                  <span className="font-medium tabular-nums">
                    {formatDateOnly(pickupDate)}
                  </span>{" "}
                  <span className="text-xs text-muted-foreground">(AM) · Scheduled</span>
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </TrackerMotion>
  );
}

export function HeroSection() {
  return (
    <section className="relative w-full border-b border-border/70 bg-background py-16 md:py-24">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10">
          <div className="space-y-8">
            <div className="space-y-4">
              <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary-text">
                OneClick Credentials
              </p>
              <h1 className="max-w-xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl/none">
                Request school credentials without the registrar line.
              </h1>
            </div>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Submit academic document requests online, pay via Xendit or cash
              at pickup, track every processing stage, and reserve your pickup
              window.
            </p>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="group relative h-auto min-h-11 py-2 font-medium whitespace-normal">
                <Link href="/dashboard">
                  Get Started
                  <ArrowRight
                    data-icon="inline-end"
                    className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                  />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-auto min-h-11 py-2 font-medium whitespace-normal"
              >
                <Link href="/auth/sign-in">Log In</Link>
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 pt-5 text-xs text-muted-foreground" style={{ animationDelay: "300ms" }}>
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary/50" aria-hidden="true" />
                5–7 business days standard processing
              </span>
              <span aria-hidden className="text-border">/</span>
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary/50" aria-hidden="true" />
                GCash, Maya, QR Ph, or Cash
              </span>
              <span aria-hidden className="text-border">/</span>
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary/50" aria-hidden="true" />
                Scheduled AM &amp; PM pickup
              </span>
            </div>
          </div>

          <TrackerPreview />
        </div>
      </div>
    </section>
  );
}
