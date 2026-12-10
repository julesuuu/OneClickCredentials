"use client";

import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserButton } from "@daveyplate/better-auth-ui";

export function PublicHeader() {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-4 focus:bg-background focus:text-primary-text"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="container mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="OneClick Credentials home">
            <Image
              src="/icon.svg"
              alt=""
              width={28}
              height={29}
              loading="eager"
              className="h-7 w-auto"
              aria-hidden="true"
            />
            <span className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
              OneClick Credentials
            </span>
          </Link>
          <nav className="flex items-center gap-2" aria-label="Main navigation">
            <ThemeToggle />
            <UserButton size="icon" />
          </nav>
        </div>
      </header>
    </>
  );
}
