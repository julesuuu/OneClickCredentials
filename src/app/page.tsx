import { HelpButton } from "@/components/help-button";
import { PublicHeader } from "@/components/public-header";
import {
  FeaturesSection,
  DocumentsSection,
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

        {/* How It Works Section */}
        <HowItWorksSection />

        {/* Document Examples */}
        <DocumentsSection />

        {/* FAQ Section */}
        <FAQSection />

        {/* Features Section */}
        <FeaturesSection />
        <HelpButton />
      </main>
      <FooterSection />
    </>
  );
}
