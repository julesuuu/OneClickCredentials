import Image from "next/image";
import Link from "next/link";

const footerLinks = {
  product: [
    { label: "Features", href: "#features" },
    { label: "Pricing", href: "#pricing" },
    { label: "Documents", href: "#documents" },
    { label: "How It Works", href: "#how-it-works" },
  ],
  support: [
    { label: "Help", href: "/help" },
    { label: "Contact Us", href: "mailto:support@oneclick.edu" },
    { label: "System Status", href: "/status" },
    { label: "Feedback", href: "/feedback" },
  ],
  legal: [
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms of Service", href: "/terms-of-service" },
    { label: "Data Protection", href: "/data-protection" },
    { label: "Cookie Policy", href: "/cookies" },
  ],
};

const linkFocus =
  "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3";

export function FooterSection() {
  return (
    <footer
      className="w-full border-t border-border/80 bg-muted/30 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pt-8"
      role="contentinfo"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-[1.1fr_1.9fr] lg:gap-12">
          <div className="flex flex-col gap-3.5">
            <Link
              href="/"
              className={`flex w-fit items-center gap-2.5 ${linkFocus}`}
              aria-label="OneClick Credentials home"
            >
              <Image
                src="/icon.svg"
                alt=""
                width={28}
                height={29}
                className="h-7 w-auto"
                aria-hidden="true"
              />
              <span className="text-lg font-semibold tracking-[-0.01em]">
                OneClick Credentials
              </span>
            </Link>
            <p className="max-w-[22rem] text-sm leading-relaxed text-muted-foreground">
              Online registrar credential requests, transparent payments, and
              scheduled campus pickup. Built for students, by students.
            </p>
            <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
              <a
                href="mailto:support@oneclick.edu"
                className={`w-fit font-medium text-foreground transition-colors hover:text-primary-text ${linkFocus}`}
              >
                support@oneclick.edu
              </a>
              <a
                href="tel:+1234567890"
                className={`w-fit font-mono text-xs tabular-nums transition-colors hover:text-primary-text ${linkFocus}`}
              >
                +1 (234) 567-890
              </a>
              <p className="mt-1 border-t border-border pt-2.5 font-mono text-xs leading-[1.7] text-muted-foreground tabular-nums">
                Mon–Fri: 8:00 AM – 5:00 PM
                <br />
                Sat: 9:00 AM – 12:00 PM
                <br />
                Sun: Closed
              </p>
            </div>
          </div>

          <div>
            <div className="grid grid-cols-2 gap-7 lg:grid-cols-3">
              <nav aria-label="Product links">
                <h4 className="mb-3 text-xs font-semibold tracking-[0.08em] text-foreground uppercase">
                  Product
                </h4>
                <ul className="flex flex-col gap-2 text-sm">
                  {footerLinks.product.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className={`text-foreground/75 transition-colors hover:text-primary-text ${linkFocus}`}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <nav aria-label="Support links">
                <h4 className="mb-3 text-xs font-semibold tracking-[0.08em] text-foreground uppercase">
                  Support
                </h4>
                <ul className="flex flex-col gap-2 text-sm">
                  {footerLinks.support.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className={`text-foreground/75 transition-colors hover:text-primary-text ${linkFocus}`}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <nav aria-label="Legal links">
                <h4 className="mb-3 text-xs font-semibold tracking-[0.08em] text-foreground uppercase">
                  Legal
                </h4>
                <ul className="flex flex-col gap-2 text-sm">
                  {footerLinks.legal.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className={`text-foreground/75 transition-colors hover:text-primary-text ${linkFocus}`}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-center text-xs text-foreground/60 sm:text-left">
            &copy; {new Date().getFullYear()} OneClick Credentials. All rights
            reserved.
          </p>
          <div className="flex items-center justify-center gap-4 text-xs">
            <Link
              href="/privacy-policy"
              className={`font-medium text-foreground/70 transition-colors hover:text-primary-text ${linkFocus}`}
            >
              Privacy
            </Link>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <Link
              href="/terms-of-service"
              className={`font-medium text-foreground/70 transition-colors hover:text-primary-text ${linkFocus}`}
            >
              Terms
            </Link>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <Link
              href="/cookies"
              className={`font-medium text-foreground/70 transition-colors hover:text-primary-text ${linkFocus}`}
            >
              Cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
