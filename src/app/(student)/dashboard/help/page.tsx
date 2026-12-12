import type { Metadata } from 'next';

import { isHelpGuideId } from '@/app/help/guide-data';
import { HelpGuides } from '@/app/help/help-guides';

export const metadata: Metadata = { title: 'Help' };

export default async function DashboardHelpPage({
  searchParams,
}: {
  searchParams: Promise<{ guide?: string | string[] }>;
}) {
  const { guide: rawGuide } = await searchParams;
  const guide = isHelpGuideId(rawGuide) ? rawGuide : undefined;

  return <HelpGuides initialGuide={guide} />;
}
