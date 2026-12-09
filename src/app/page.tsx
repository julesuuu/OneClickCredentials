import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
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
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session?.user) {
    redirect(session.user.role === "admin" ? "/admin" : "/dashboard");
  }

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
