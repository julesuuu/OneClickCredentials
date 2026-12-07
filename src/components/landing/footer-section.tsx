import Image from "next/image";
import Link from "next/link";
import { Mail, Phone, Shield, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export function FooterSection() {
  return (
    <footer className="w-full border-t border-border/80 bg-muted/30 py-12">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 grid gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/icon.svg"
                alt="OneClick Credentials"
                width={26}
                height={26}
                className="size-6"
              />
              <span className="text-base font-semibold tracking-tight">
                OneClick Credentials
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Online registrar credential requests, transparent payments, and
              scheduled campus pickup.
            </p>
            <div className="flex gap-2 pt-1">
              <Badge variant="outline" className="gap-1 text-xs">
                <Shield className="h-3 w-3" /> Secure
              </Badge>
              <Badge variant="outline" className="gap-1 text-xs">
                <Zap className="h-3 w-3" /> Tracked
              </Badge>
            </div>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Quick Links
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/auth/sign-in"
                  className="text-foreground/80 transition-colors hover:text-primary"
                >
                  Login
                </Link>
              </li>
              <li>
                <Link
                  href="/auth/sign-up"
                  className="text-foreground/80 transition-colors hover:text-primary"
                >
                  Sign Up
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard"
                  className="text-foreground/80 transition-colors hover:text-primary"
                >
                  Dashboard
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Support
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-4 w-4 shrink-0" />
                <a
                  href="mailto:support@oneclick.edu"
                  className="transition-colors hover:text-primary"
                >
                  support@oneclick.edu
                </a>
              </li>
              <li className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-4 w-4 shrink-0" />
                <a
                  href="tel:+1234567890"
                  className="font-mono text-xs tabular-nums transition-colors hover:text-primary"
                >
                  +1 (234) 567-890
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Legal
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/privacy-policy"
                  className="text-foreground/80 transition-colors hover:text-primary"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms-of-service"
                  className="text-foreground/80 transition-colors hover:text-primary"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/data-protection"
                  className="text-foreground/80 transition-colors hover:text-primary"
                >
                  Data Protection
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <Separator className="mb-6" />
        <p className="text-center text-xs text-muted-foreground">
          &copy; 2026 OneClick Credentials. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
