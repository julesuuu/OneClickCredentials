"use client";

import Image from "next/image";
import Link from "next/link";
import { Mail, Phone, Shield, Zap, ArrowRight, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";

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
  company: [
    { label: "About Us", href: "/about" },
    { label: "Careers", href: "/careers" },
    { label: "Blog", href: "/blog" },
    { label: "Press", href: "/press" },
  ],
};

export function FooterSection() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email && !subscribed) {
      setSubscribed(true);
      setEmail("");
    }
  };

  return (
    <footer className="w-full border-t border-border/80 bg-muted/30 pt-10 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pt-14" role="contentinfo">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 grid gap-8 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2.5" aria-label="OneClick Credentials home">
              <Image
                src="/icon.svg"
                alt=""
                width={28}
                height={29}
                className="h-7 w-auto"
                aria-hidden="true"
              />
              <span className="text-base font-semibold tracking-tight">
                OneClick Credentials
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-muted-foreground max-w-xs">
              Online registrar credential requests, transparent payments, and
              scheduled campus pickup. Built for students, by students.
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="gap-1 text-xs">
                <Shield className="h-3 w-3" /> Secure
              </Badge>
              <Badge variant="outline" className="gap-1 text-xs">
                <Zap className="h-3 w-3" /> Tracked
              </Badge>
            </div>
          </div>

          <nav aria-label="Product links">
            <h4 className="mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Product
            </h4>
            <ul className="space-y-2 text-sm">
              {footerLinks.product.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-foreground/80 transition-colors hover:text-primary-text"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Support links">
            <h4 className="mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Support
            </h4>
            <ul className="space-y-2 text-sm">
              {footerLinks.support.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-foreground/80 transition-colors hover:text-primary-text"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Legal links">
            <h4 className="mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Legal
            </h4>
            <ul className="space-y-2 text-sm">
              {footerLinks.legal.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-foreground/80 transition-colors hover:text-primary-text"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Separator className="mb-6" />

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-3">
            <h4 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Contact
            </h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <a
                  href="mailto:support@oneclick.edu"
                  className="transition-colors hover:text-primary-text"
                >
                  support@oneclick.edu
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <a
                  href="tel:+1234567890"
                  className="font-mono text-xs tabular-nums transition-colors hover:text-primary-text"
                >
                  +1 (234) 567-890
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Office Hours
            </h4>
            <ul className="space-y-1 text-sm text-muted-foreground font-mono">
              <li>Mon–Fri: 8:00 AM – 5:00 PM</li>
              <li>Sat: 9:00 AM – 12:00 PM</li>
              <li>Sun: Closed</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Stay Updated
            </h4>
            <p className="text-sm text-muted-foreground">
              Get product updates and tips for smoother registrar requests.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2" aria-label="Newsletter signup">
              <label htmlFor="footer-email" className="sr-only">Email address</label>
              <Input
                id="footer-email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={subscribed}
                className="flex-1 min-w-0"
                aria-label="Email address for newsletter"
              />
              <Button type="submit" disabled={subscribed || !email} className="shrink-0">
                {subscribed ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">Subscribed</span>
                  </>
                ) : (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </form>
            {subscribed && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400" role="status">
                Thanks for subscribing!
              </p>
            )}
          </div>
        </div>

        <Separator className="my-6" />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-center text-xs text-muted-foreground sm:text-left">
            &copy; {new Date().getFullYear()} OneClick Credentials. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link href="/privacy-policy" className="hover:text-primary-text transition-colors">
              Privacy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms-of-service" className="hover:text-primary-text transition-colors">
              Terms
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/cookies" className="hover:text-primary-text transition-colors">
              Cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
