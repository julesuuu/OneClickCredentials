import type { Metadata } from 'next';

import { HelpGuides } from '@/app/help/help-guides';

export const metadata: Metadata = { title: 'Help' };

export default function DashboardHelpPage() {
  return <HelpGuides />;
}
