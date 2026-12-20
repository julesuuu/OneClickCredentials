import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

const documents = [
  {
    name: 'Transcript of Records (TOR)',
    code: 'DOC-01',
    category: 'Academic Records',
    price: 500,
    description: 'Official academic record',
  },
  {
    name: 'Certificate of Grades',
    code: 'DOC-05',
    category: 'Academic Records',
    price: 150,
    description: 'Grade summary',
  },
  {
    name: 'Certificate of Enrollment',
    code: 'DOC-04',
    category: 'Academic Records',
    price: 200,
    description: 'Current enrollment proof',
  },
  {
    name: 'Diploma',
    code: 'DOC-02',
    category: 'Credentials',
    price: 300,
    description: 'Graduation certificate',
  },
  {
    name: 'Certificate of Good Moral Character',
    code: 'DOC-03',
    category: 'Credentials',
    price: 100,
    description: 'Character certification',
  },
  {
    name: 'Honorable Dismissal',
    code: 'DOC-06',
    category: 'Credentials',
    price: 250,
    description: 'Transfer credential',
  },
];

export function DocumentsSection() {
  return (
    <section
      id="documents"
      aria-labelledby="pricing"
      className="border-y bg-background dark:bg-card"
    >
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-6 lg:grid-cols-[1fr_1.65fr] lg:gap-16 lg:py-20">
        <div>
          <h2
            id="pricing"
            className="scroll-mt-32 text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Documents and fees
          </h2>
          <p className="mt-4 max-w-sm leading-7 text-muted-foreground">
            Prices are in Philippine pesos per copy. Pay with GCash, Maya, QR Ph, or cash at the
            cashier on pickup. No platform fees.
          </p>
          <p className="mt-6 text-sm">
            Need something else?{' '}
            <Link href="/auth/sign-in" className="font-medium text-primary-text hover:underline">
              Contact the registrar
            </Link>
            .
          </p>
        </div>
        <ul className="divide-y border-y" aria-label="Document fees">
          {documents.map(({ name, code, category, price, description }) => (
            <li key={code}>
              <Link
                href="/auth/sign-in"
                className="group flex items-center gap-3 py-4 focus-visible:outline-2 focus-visible:outline-ring sm:gap-6"
              >
                <span className="flex-1">
                  <span className="block font-semibold group-hover:text-primary-text">{name}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {description} · {category} · {code}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">₱{price}</span>
                <ArrowUpRight
                  aria-hidden
                  className="size-4 text-muted-foreground group-hover:text-primary-text"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
