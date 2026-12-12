import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { PublicHeader } from '@/components/public-header';
import { resolveAuthDestination } from '@/lib/auth-guards';

import { HelpContent } from './help-content';

export const metadata: Metadata = { title: 'Help' };

export default async function HelpPage() {
  if ((await resolveAuthDestination()) === '/dashboard') {
    redirect('/dashboard/help');
  }

  return (
    <>
      <PublicHeader />
      <main id="main-content" className="px-4 py-8 sm:px-6 sm:py-14">
        <HelpContent />
      </main>
    </>
  );
}
