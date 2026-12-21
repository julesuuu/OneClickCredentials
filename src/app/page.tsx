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

export default function Landing() {
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="min-h-screen w-full bg-background wrap-anywhere">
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
        <HelpButton />
      </main>
      <FooterSection />
    </>
  );
}
