import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { PublicHeader } from '@/components/public-header';
import { resolveAuthDestination } from '@/lib/auth-guards';

import { isHelpGuideId } from './guide-data';
import { HelpGuides } from './help-guides';

export const metadata: Metadata = { title: 'Help' };

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ guide?: string | string[] }>;
}) {
  const { guide: rawGuide } = await searchParams;
  const guide = isHelpGuideId(rawGuide) ? rawGuide : undefined;

  if ((await resolveAuthDestination()) === '/dashboard') {
    redirect(guide ? `/dashboard/help?guide=${guide}` : '/dashboard/help');
  }

  return (
    <>
      <PublicHeader />
      <main id="main-content" className="px-4 py-8 sm:px-6 sm:py-14">
        <HelpGuides initialGuide={guide} />
      </main>
    </>
  );
}
