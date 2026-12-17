import Link from "next/link";

interface Document {
  name: string;
  code: string;
  category: string;
}

const documents: Document[] = [
  { name: "Transcript of Records (TOR)", code: "DOC-01", category: "Academic Records" },
  { name: "Certificate of Grades", code: "DOC-05", category: "Academic Records" },
  { name: "Certificate of Enrollment", code: "DOC-04", category: "Academic Records" },
  { name: "Diploma", code: "DOC-02", category: "Credentials" },
  { name: "Certificate of Good Moral Character", code: "DOC-03", category: "Credentials" },
  { name: "Honorable Dismissal", code: "DOC-06", category: "Credentials" },
];

function DocumentCard({ document }: { document: Document }) {
  return (
    <li>
      <Link
        href="/auth/sign-in"
        className="group w-full flex min-h-11 cursor-pointer flex-col gap-0.5 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label={`View details for ${document.name}`}
      >
        <span className="block text-[0.9375rem] leading-snug font-medium text-foreground underline-offset-4 group-hover:text-primary-text group-hover:underline">
          {document.name}
        </span>
        <span className="mt-[3px] block text-[0.8125rem] text-muted-foreground">
          {document.category} ·{" "}
          <span className="font-mono text-xs tabular-nums">{document.code}</span>
        </span>
      </Link>
    </li>
  );
}

export function DocumentsSection() {
  return (
    <section
      id="documents"
      className="w-full border-b border-border/70 bg-background pt-14 pb-16 md:pt-[72px] md:pb-20"
      aria-labelledby="documents-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2
          id="documents-heading"
          className="mb-7 text-[clamp(1.75rem,4vw,2.25rem)] leading-[1.11] font-bold tracking-[-0.025em] text-balance"
        >
          Available academic documents
        </h2>
        <ul
          className="grid gap-x-11 gap-y-1 sm:grid-cols-2 lg:grid-cols-3"
          role="list"
          aria-label="Available documents"
        >
          {documents.map((doc) => (
            <DocumentCard key={doc.code} document={doc} />
          ))}
        </ul>
        <p className="mt-7 text-sm text-muted-foreground">
          Need something else?{" "}
          <Link
            href="/auth/sign-in"
            className="font-medium text-primary-text underline-offset-[3px] hover:underline"
          >
            Contact the registrar
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
