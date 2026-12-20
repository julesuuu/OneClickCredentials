import { ArrowRight, CalendarDays, Check, Clock3, CreditCard, FileText, Stamp } from 'lucide-react';
import Link from 'next/link';
import { TrackerMotion } from '@/components/landing/tracker-motion';
import styles from '@/components/landing/tracker.module.css';
import { Button } from '@/components/ui/button';
import { formatDateOnly, manilaToday } from '@/lib/appointment-rules';
import { formatRequestReference } from '@/lib/request-reference';
import { cn } from '@/lib/utils';

const previewStages = [
  { label: 'Submitted', done: true },
  { label: 'Processing', done: true },
  { label: 'Ready', current: true },
  { label: 'Completed', done: false },
];

function TrackerPreview() {
  const pickupDate = manilaToday();
  do {
    pickupDate.setUTCDate(pickupDate.getUTCDate() + 1);
  } while ([0, 6].includes(pickupDate.getUTCDay()));
  const submittedDate = new Date(pickupDate);
  submittedDate.setUTCDate(submittedDate.getUTCDate() - 7);

  return (
    <TrackerMotion>
      <div className={styles.folder}>
        <div className={styles.tab}>Sample request</div>
        <div className={cn(styles.sheet, '@container rounded-xl border bg-card px-4 py-6 sm:p-7')}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-xs text-muted-foreground">
              {formatRequestReference(submittedDate.getUTCFullYear(), 418)}
            </span>
            <span
              data-stamp=""
              className={cn(
                styles.stamp,
                'inline-flex items-center gap-1.5 rounded border-[3px] border-double border-current px-2 py-1 text-xs font-bold tracking-wide text-sidebar-primary uppercase',
              )}
            >
              <Stamp aria-hidden className="size-4" /> Ready for pickup
            </span>
          </div>
          <div className="my-7 flex items-center gap-3">
            <FileText
              aria-hidden
              className="hidden size-9 shrink-0 text-sidebar-primary @xs:block"
              strokeWidth={1.5}
            />
            <div>
              <p className="text-lg font-semibold tracking-tight @xs:text-xl">
                Transcript of Records (TOR)
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Submitted {formatDateOnly(submittedDate)}
              </p>
            </div>
          </div>
          <ol
            className="grid grid-cols-2 gap-x-2 gap-y-4 @min-[18rem]:grid-cols-4"
            aria-label="Request progress stages"
          >
            {previewStages.map(({ label, done, current }) => (
              <li
                key={label}
                aria-current={current ? 'step' : undefined}
                className={cn((done || current) && styles.stage)}
              >
                <div className="rounded-full bg-border">
                  <div
                    className={cn(
                      styles.fill,
                      'h-1.5 rounded-full',
                      done && 'bg-[var(--status-completed)]',
                      current && 'bg-sidebar-primary',
                    )}
                  />
                </div>
                <span
                  className={cn(
                    'mt-2 flex items-center gap-1 text-xs',
                    current ? 'font-semibold text-sidebar-primary' : 'text-muted-foreground',
                  )}
                >
                  {done && (
                    <>
                      <Check
                        aria-hidden
                        className={cn(
                          styles.check,
                          'hidden size-3.5 text-[var(--status-completed)] @min-[22rem]:block',
                        )}
                      />
                      <span className="sr-only">Done: </span>
                    </>
                  )}
                  {label}
                </span>
              </li>
            ))}
          </ol>
          <dl className="mt-6 grid gap-4 border-t border-dashed pt-5 text-sm @min-[18rem]:grid-cols-[2fr_3fr]">
            <div>
              <dt className="flex items-center gap-2 text-muted-foreground">
                <CreditCard aria-hidden className="size-4" />
                Payment
              </dt>
              <dd className="mt-1.5 font-semibold">
                ₱500 <span className="text-[var(--status-completed)]">· Paid</span>
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays aria-hidden className="size-4" />
                Scheduled pickup
              </dt>
              <dd className="mt-1.5 font-semibold">{formatDateOnly(pickupDate)} · AM</dd>
            </div>
          </dl>
        </div>
      </div>
    </TrackerMotion>
  );
}

export function HeroSection() {
  return (
    <section aria-labelledby="request-heading" className="overflow-clip">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:py-24">
        <div className="max-w-xl sm:max-lg:mx-auto sm:max-lg:text-center">
          <h1
            id="request-heading"
            className="text-[clamp(2.375rem,5vw,3.875rem)] leading-[1.04] font-semibold tracking-[-0.052em] text-balance"
          >
            Request school credentials without the registrar line.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg sm:max-lg:mx-auto">
            Submit academic document requests online, pay via Xendit or cash at pickup, track every
            processing stage, and reserve your pickup window.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 sm:max-lg:justify-center">
            <Button asChild size="lg" className="h-12 rounded-lg px-6 text-base hover:bg-[#993b06]">
              <Link href="/dashboard">
                Get Started <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-lg px-6 text-base">
              <Link href="/auth/sign-in">Log In</Link>
            </Button>
          </div>
        </div>
        <div className="mx-auto w-full max-w-lg">
          <TrackerPreview />
        </div>
      </div>
      <div className="border-y bg-background dark:bg-card">
        <ul className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-6 text-sm font-medium sm:px-6 md:flex-row md:items-center md:justify-between md:gap-8 lg:text-base">
          <li className="flex items-center gap-3">
            <Clock3 aria-hidden className="size-5 shrink-0 text-sidebar-primary" />
            5–7 business days standard processing
          </li>
          <li className="flex items-center gap-3">
            <CreditCard aria-hidden className="size-5 shrink-0 text-sidebar-primary" />
            GCash, Maya, QR Ph, or Cash
          </li>
          <li className="flex items-center gap-3">
            <CalendarDays aria-hidden className="size-5 shrink-0 text-sidebar-primary" />
            Scheduled AM &amp; PM pickup
          </li>
        </ul>
      </div>
    </section>
  );
}
