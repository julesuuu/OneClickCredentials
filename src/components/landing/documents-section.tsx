import { CheckCircle2 } from "lucide-react";

const documents = [
  { name: "Transcript of Records (TOR)", code: "DOC-01" },
  { name: "Diploma", code: "DOC-02" },
  { name: "Certificate of Good Moral Character", code: "DOC-03" },
  { name: "Certificate of Enrollment", code: "DOC-04" },
  { name: "Certificate of Grades", code: "DOC-05" },
  { name: "Honorable Dismissal", code: "DOC-06" },
];

export function DocumentsSection() {
  return (
    <section className="w-full border-b border-border/70 bg-background py-16 md:py-20">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <div className="space-y-2">
            <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary">
              Catalog
            </p>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Available academic documents
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Request official registrar-issued credentials individually or
              combine multiple copies into a single order.
            </p>
          </div>
          <ul className="grid divide-y overflow-hidden rounded-xl border border-border/80 bg-card sm:grid-cols-2 sm:divide-x">
            {documents.map((doc) => (
              <li
                key={doc.code}
                className="flex items-center justify-between gap-3 px-4 py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <CheckCircle2 className="size-4" />
                  </span>
                  <span className="text-sm font-medium text-foreground">
                    {doc.name}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                  {doc.code}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
