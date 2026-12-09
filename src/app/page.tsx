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
  CTASection,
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
      <div className="min-h-screen w-full bg-background overflow-x-hidden">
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

        {/* CTA Section */}
        <CTASection />

        {/* Footer */}
        <FooterSection />
      </div>
    </>
  );
}
