import Link from "next/link";
import {
  FileText,
  Award,
  ShieldCheck,
  GraduationCap,
  ClipboardList,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Document {
  name: string;
  code: string;
  icon: React.ElementType;
  category: string;
}

const documents: Document[] = [
  { name: "Transcript of Records (TOR)", code: "DOC-01", icon: FileText, category: "Academic Records" },
  { name: "Certificate of Grades", code: "DOC-05", icon: ClipboardList, category: "Academic Records" },
  { name: "Certificate of Enrollment", code: "DOC-04", icon: GraduationCap, category: "Academic Records" },
  { name: "Diploma", code: "DOC-02", icon: Award, category: "Credentials" },
  { name: "Certificate of Good Moral Character", code: "DOC-03", icon: ShieldCheck, category: "Credentials" },
  { name: "Honorable Dismissal", code: "DOC-06", icon: UserCheck, category: "Credentials" },
];

const categories = [...new Set(documents.map((d) => d.category))];

function DocumentCard({ document }: { document: Document }) {
  const Icon = document.icon;
  return (
    <li className="group relative">
      <button
        className={cn(
          "w-full flex items-center justify-between gap-3 px-4 py-4 rounded-xl border border-border/60 bg-card",
          "transition-all duration-200 hover:border-primary/30 hover:bg-muted/30 hover:shadow-md",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-2",
          "text-left"
        )}
        aria-label={`View details for ${document.name}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
            <Icon className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-medium text-foreground truncate">
              {document.name}
            </span>
            <span className="block font-mono text-xs tabular-nums text-muted-foreground">
              {document.code}
            </span>
          </div>
        </div>
        <span className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-primary-text" aria-hidden="true">
          →
        </span>
      </button>
    </li>
  );
}

export function DocumentsSection() {
  return (
    <section className="w-full border-b border-border/70 bg-background py-16 md:py-20" aria-labelledby="documents-heading">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 space-y-2">
          <p className="font-mono text-xs font-medium tracking-wider uppercase text-primary-text">
            Catalog
          </p>
          <h2 id="documents-heading" className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Available academic documents
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Request official registrar-issued credentials individually or
            combine multiple copies into a single order.
          </p>
        </div>
        <div className="space-y-8">
          {categories.map((category) => (
            <div key={category}>
              <h3 className="mb-3 text-sm font-semibold tracking-wider uppercase text-muted-foreground">
                {category}
              </h3>
              <ul
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                role="list"
                aria-label={`${category} documents`}
              >
                {documents
                  .filter((d) => d.category === category)
                  .map((doc) => (
                    <DocumentCard key={doc.code} document={doc} />
                  ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Don&apos;t see what you need?{" "}
          <Link href="/auth/sign-in" className="font-medium text-primary-text hover:underline">
            Contact the registrar
          </Link>{" "}
          for special requests.
        </p>
      </div>
    </section>
  );
}