import { redirect } from 'next/navigation';
import { resolveAuthDestination } from '@/lib/auth-guards';
import { HelpButton } from '@/components/help-button';
import { PublicHeader } from '@/components/public-header';
import {
  FeaturesSection,
  DocumentsSection,
  HowItWorksSection,
  FAQSection,
  FooterSection,
  HeroSection,
} from '@/components/landing';
import './workspace-theme.css';

export default async function Landing() {
  // Null means unauthenticated/deleted-user: show the public landing page.
  // Banned/unknown sessions resolve to sign-in inside the helper, and
  // non-auth infrastructure errors are rethrown by it (logged there).
  const destination = await resolveAuthDestination();
  if (destination) redirect(destination);

  return (
    <>
      <PublicHeader landing />
      <main
        id="main-content"
        data-landing-theme=""
        className="min-h-screen bg-card wrap-anywhere dark:bg-background [&_section]:scroll-mt-28 lg:[&_section]:scroll-mt-16"
      >
        <HeroSection />
        <HowItWorksSection />
        <DocumentsSection />
        <FeaturesSection />
        <FAQSection />
        <HelpButton />
      </main>
      <FooterSection />
    </>
  );
}
