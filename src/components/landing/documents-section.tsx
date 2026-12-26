import Link from "next/link";

const examples = [
  "Transcript of Records (TOR)",
  "Certificate of Grades",
  "Certificate of Enrollment",
  "Diploma",
  "Certificate of Good Moral Character",
  "Honorable Dismissal",
];

export function DocumentsSection() {
  return (
    <section
      id="documents"
      className="w-full scroll-mt-20 border-b border-border/70 bg-background pt-14 pb-16 md:pt-[72px] md:pb-20"
      aria-labelledby="documents-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2
          id="documents-heading"
          className="mb-2.5 text-[clamp(1.75rem,4vw,2.25rem)] leading-[1.11] font-bold tracking-[-0.025em] text-balance"
        >
          Documents you can request
        </h2>
        <p className="mb-5 text-muted-foreground">Examples of school documents:</p>
        <ul
          className="grid gap-x-8 border-y border-border py-2 sm:grid-cols-3"
          role="list"
          aria-label="Document examples"
        >
          {examples.map((name) => (
            <li key={name} className="py-2 text-sm font-medium text-foreground">
              {name}
            </li>
          ))}
        </ul>
        <p id="pricing" className="mt-5 max-w-[65ch] scroll-mt-24 text-sm leading-relaxed text-muted-foreground">
          <Link
            href="/dashboard/requests/new"
            prefetch={false}
            className="rounded-sm font-medium text-primary-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
          >
            Open the request form
          </Link>
          {" "}to see currently available documents and fees. You’ll need to sign in
          and complete your student profile. You can review your total before confirming.
        </p>
      </div>
    </section>
  );
}
