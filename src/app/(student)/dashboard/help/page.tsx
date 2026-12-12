import type { Metadata } from 'next';

import { HelpContent } from '@/app/help/help-content';

export const metadata: Metadata = { title: 'Help' };

export default function DashboardHelpPage() {
  return <HelpContent />;
}
