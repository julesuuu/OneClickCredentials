import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
import { HelpButton } from "@/components/help-button";
import { PublicHeader } from "@/components/public-header";
import {
  FeaturesSection,
  DocumentsSection,
  PricingSection,
  HowItWorksSection,
  FAQSection,
  FooterSection,
  HeroSection,
} from "@/components/landing";

export default async function Landing() {
  // Null means unauthenticated/deleted-user: show the public landing page.
  // Banned/unknown sessions resolve to sign-in inside the helper, and
  // non-auth infrastructure errors are rethrown by it (logged there).
  const destination = await resolveAuthDestination();
  if (destination) redirect(destination);

  return (
    <>
      <PublicHeader />
      <HelpButton />
      <main id="main-content" className="min-h-screen w-full bg-background overflow-x-hidden">
        {/* Hero Section */}
        <HeroSection />

        {/* Features Section */}
        <FeaturesSection />

        {/* Available Documents Section */}
        <DocumentsSection />

        {/* Pricing Section */}
        <PricingSection />

        {/* How It Works Section */}
        <HowItWorksSection />

        {/* FAQ Section */}
        <FAQSection />

        {/* Footer */}
        <FooterSection />
      </main>
    </>
  );
}
