import { redirect } from "next/navigation";
import { requireFreshSession } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";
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
  let destination: string | null = null;
  try {
    const session = await requireFreshSession();
    const role = normalizeRole(session.user.role);
    // Unknown persisted roles have no home; sign-in avoids redirect loops
    // between this page and the role layouts below.
    destination = role ? getRoleHome(role) : "/auth/sign-in";
  } catch (error) {
    // Banned sessions are forbidden everywhere; unauthenticated visitors
    // simply see the public landing page below.
    if (error instanceof Error && error.message === "Forbidden") {
      destination = "/auth/sign-in";
    }
  }
  if (destination) redirect(destination);

  return (
    <>
      <PublicHeader />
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
