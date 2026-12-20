'use client';

import { UserRound } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { UserButton } from '@daveyplate/better-auth-ui';
import { Button } from '@/components/ui/button';

export function PublicHeader({ landing = false }: { landing?: boolean }) {
  return (
    <header
      className={`sticky top-0 z-50 w-full shrink-0 border-b border-border/80 pt-[env(safe-area-inset-top)] ${landing ? 'bg-card dark:bg-background' : 'bg-background'}`}
    >
      <div
        className={`mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-2 px-3 sm:px-6 ${landing ? 'max-lg:pt-2' : 'gap-y-2'}`}
      >
        <Link
          href="/"
          className="flex min-w-28 flex-1 items-center gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2"
          aria-label="OneClick Credentials home"
        >
          <Image
            src="/icon.svg"
            alt=""
            width={28}
            height={29}
            loading="eager"
            className="h-7 w-auto"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold leading-tight tracking-tight text-foreground min-[360px]:text-base sm:text-lg">
            OneClick Credentials
          </span>
        </Link>
        {landing && (
          <nav
            aria-label="On this page"
            className="order-last flex w-full justify-between text-[0.8125rem] font-medium sm:justify-center sm:gap-7 sm:text-sm lg:order-none lg:w-auto"
          >
            {[
              ['How it works', 'how-it-works'],
              ['Documents', 'documents'],
              ['Features', 'features'],
              ['FAQ', 'faq'],
            ].map(([label, id]) => (
              <a
                key={id}
                href={`#${id}`}
                className="flex min-h-11 items-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {label}
              </a>
            ))}
          </nav>
        )}
        <nav
          className={`ml-auto flex items-center gap-1 sm:gap-2 ${landing ? 'lg:flex-1 lg:justify-end' : ''}`}
          aria-label="Main navigation"
        >
          <ThemeToggle className="sm:size-11" />
          <UserButton
            size="icon"
            trigger={
              <Button variant="ghost" size="icon" className="sm:size-11" aria-label="Account menu">
                <span className="flex size-8 items-center justify-center rounded-full bg-muted">
                  <UserRound aria-hidden className="size-4" />
                </span>
              </Button>
            }
          />
        </nav>
      </div>
    </header>
  );
}
