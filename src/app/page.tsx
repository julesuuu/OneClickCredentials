import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveAuthDestination } from "@/lib/auth-guards";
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
      <Link
        href="/help"
        aria-label="Help"
        title="Help"
        className="group fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:right-5 sm:bottom-5"
      >
        <span className="grid size-9 place-items-center rounded-full bg-foreground text-lg font-semibold text-background shadow-md transition-colors group-hover:bg-foreground/90">
          ?
        </span>
      </Link>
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
