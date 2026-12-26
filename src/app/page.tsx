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
      <PublicHeader showMobileHelp />
      <main id="main-content" className="min-h-screen w-full bg-background wrap-anywhere">
        {/* Hero Section */}
        <HeroSection />

        {/* Document Examples */}
        <DocumentsSection />

        {/* How It Works Section */}
        <HowItWorksSection />

        {/* Features Section */}
        <FeaturesSection />

        {/* FAQ Section */}
        <FAQSection />
        <div className="hidden lg:block">
          <HelpButton />
        </div>
      </main>
      <FooterSection />
    </>
  );
}
