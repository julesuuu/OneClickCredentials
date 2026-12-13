import Link from "next/link";
import { Button } from "@/components/ui/button";

export function PrivacyPolicy({
  basePath = "",
}: {
  basePath?: "" | "/dashboard" | "/admin";
}) {
  const embedded = basePath !== "";
  const backLabel =
    basePath === "/admin"
      ? "Back to Admin Dashboard"
      : embedded
        ? "Back to Dashboard"
        : "Back to Home";
  return (
    <div className={embedded ? "py-4" : "min-h-screen bg-background px-4 py-12"}>
      <article className="mx-auto max-w-2xl leading-relaxed text-foreground/80 wrap-anywhere">
        <div className="mb-10 border-b pb-8">
          <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-3 text-muted-foreground">
            Last updated: March 2026
          </p>
        </div>

        <div className="space-y-10">
          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Overview
            </h2>
            <p>
              This Privacy Policy is a legal notice that explains how OneClick
              Credentials handles your personal information. It satisfies
              transparency requirements under the{" "}
              <strong>Data Privacy Act of 2012 (Republic Act No. 10173)</strong>{" "}
              of the Philippines, as well as other applicable laws such as the
              GDPR (General Data Protection Regulation) and CCPA (California
              Consumer Privacy Act). This document answers your questions about:
              what data we collect, how we use it, who we share it with, and
              what rights you have over your data.
            </p>
            <p className="mt-4">
              OneClick Credentials is registered as a Personal Information
              Controller (PIC) under the National Privacy Commission (NPC). We
              are committed to protecting your fundamental right to privacy as
              guaranteed under the Philippine Constitution and RA 10173.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Your Consent
            </h2>
            <p className="mb-4">
              By using OneClick Credentials, you acknowledge and agree to
              the collection and use of your personal information as
              described in this Privacy Policy. If you do not agree with
              these terms, please do not use our platform.
            </p>
            <p>
              We may update this policy from time to time. Continued use of
              our service after changes constitutes acceptance of the
              updated policy.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              What Information We Collect
            </h2>
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Information You Provide Directly
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    Full name (for document requests and identification)
                  </li>
                  <li>
                    Email address (for account creation and notifications)
                  </li>
                  <li>
                    Phone number (for contact about your requests)
                  </li>
                  <li>
                    Student number and learner reference number (for your
                    student profile)
                  </li>
                  <li>Date of birth (for your student profile)</li>
                  <li>
                    Current address (for document delivery if applicable)
                  </li>
                  <li>
                    Academic information (enrollment status, program, year
                    level)
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Payment Information
                </h3>
                <p>
                  Payment data is processed directly through Xendit. We do not
                  store your credit card or banking details on our servers. We
                  only receive transaction confirmation and history from
                  Xendit.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Automatically Collected Information
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>IP address and approximate location</li>
                  <li>Browser type and version</li>
                  <li>Device type and operating system</li>
                  <li>Pages visited and time spent on platform</li>
                  <li>Cookies and similar tracking technologies</li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              How We Use Your Information
            </h2>
            <p className="mb-4">
              We use your personal information for the following purposes:
            </p>
            <ol className="list-decimal space-y-3 pl-5 marker:text-muted-foreground">
              <li>
                <strong>Request Processing</strong> - To process and
                fulfill your document requests with the school registrar
              </li>
              <li>
                <strong>Student Profile</strong> - To keep your school and
                contact details available when you apply for documents
              </li>
              <li>
                <strong>Notifications</strong> - To send you email and SMS
                updates about your request status
              </li>
              <li>
                <strong>Payment Processing</strong> - To process payments
                through Xendit and maintain transaction records
              </li>
              <li>
                <strong>Customer Support</strong> - To respond to your
                inquiries and provide assistance
              </li>
              <li>
                <strong>Service Improvement</strong> - To analyze usage
                patterns and improve our platform
              </li>
              <li>
                <strong>Legal Compliance</strong> - To comply with
                applicable laws and regulations
              </li>
            </ol>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Data Sharing & Third Parties
            </h2>
            <div className="space-y-6">
              <p>
                We may share your personal information with the following
                third parties:
              </p>
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    School Registrar&apos;s Office
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Your academic information and document requests are shared
                    directly with the school registrar to process and fulfill
                    your requests. This is necessary for the core
                    functionality of our service.
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    Xendit (Payment Processor)
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Payment transactions are processed through Xendit. They
                    collect and process your payment information directly. We
                    only receive confirmation of successful payments.
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    Email & SMS Service Providers
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    We use third-party services to deliver email and SMS
                    notifications about your request status.
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    Legal Authorities
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    We may disclose your information when required by law,
                    court order, or government regulation, or when necessary
                    to protect our rights, safety, or property.
                  </p>
                </div>
              </div>
              <p className="mt-4">
                <strong>We do not sell your personal information</strong> to
                third parties for marketing purposes.
              </p>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Your Rights Under RA 10173, GDPR & CCPA
            </h2>
            <p className="mb-4">
              Depending on your location and applicable law, you may have
              the following rights. Under the
              <strong> Data Privacy Act of 2012 (RA 10173)</strong>, as a
              data subject in the Philippines, you have the following
              rights:
            </p>
            <div className="mb-6 space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to be Informed (Sec. 16a)
                </h3>
                <p className="text-sm text-muted-foreground">
                  You have the right to know whether personal information
                  pertaining to you is being, has been, or will be
                  processed.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Access (Sec. 16c)
                </h3>
                <p className="text-sm text-muted-foreground">
                  You have the reasonable access to the contents of your
                  personal information and how it was processed.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Rectification (Sec. 16d)
                </h3>
                <p className="text-sm text-muted-foreground">
                  You have the right to dispute the inaccuracy or error in
                  your personal information and have it corrected.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Erasure / Blocking (Sec. 16e)
                </h3>
                <p className="text-sm text-muted-foreground">
                  You have the right to suspend, withdraw, or order the
                  blocking, removal, or destruction of your personal
                  information.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Data Portability (Sec. 18)
                </h3>
                <p className="text-sm text-muted-foreground">
                  You have the right to obtain a copy of your personal data
                  in an electronic or structured format.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Damages (Sec. 16f)
                </h3>
                <p className="text-sm text-muted-foreground">
                  You have the right to be indemnified for any damages
                  sustained due to unlawful use of your data.
                </p>
              </div>
            </div>
            <h3 className="mb-4 font-semibold text-foreground">Additional Rights Under GDPR & CCPA:</h3>
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Withdraw Consent
                </h3>
                <p className="text-sm text-muted-foreground">
                  You can withdraw your consent for data processing at any
                  time.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Opt-Out (CCPA)
                </h3>
                <p className="text-sm text-muted-foreground">
                  California residents can opt-out of the sale of their
                  personal information.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Cookies & Tracking Technologies
            </h2>
            <p className="mb-4">
              We use cookies and similar tracking technologies to:
            </p>
            <ul className="mb-4 list-disc space-y-2 pl-5">
              <li>Keep you logged in to your account</li>
              <li>Remember your preferences and settings</li>
              <li>Analyze how our platform is used</li>
              <li>Improve our services based on user behavior</li>
            </ul>
            <p>
              You can control cookies through your browser settings.
              However, disabling cookies may affect the functionality of our
              service.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Data Retention
            </h2>
            <p>
              We retain your personal information only for as long as
              necessary to fulfill the purposes for which we collected it.
              Specifically:
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5">
              <li>
                <strong>Active accounts:</strong> Data is retained as long
                as your account is active
              </li>
              <li>
                <strong>After account deletion:</strong> Data is retained
                for up to 30 days before permanent deletion
              </li>
              <li>
                <strong>Transaction records:</strong> Retained for 7 years
                for legal and accounting purposes
              </li>
              <li>
                <strong>Log files:</strong> Retained for 12 months for
                security and analytics
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Children&apos;s Privacy
            </h2>
            <p>
              Our service is intended for students and alumni of educational
              institutions, typically aged 18 and above. We do not knowingly
              collect personal information from children under 13 years of
              age. If you are a parent or guardian and believe we have
              collected information from a child under 13, please contact us
              immediately so we can delete such information.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Changes to This Policy
            </h2>
            <p>
              We may update this Privacy Policy from time to time to reflect
              changes in our practices or for operational, legal, or
              regulatory reasons. When we make material changes, we will
              post the updated policy on this page and update the &quot;Last
              updated&quot; date. We encourage you to review this policy
              periodically to stay informed about how we protect your
              privacy.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Contact Us
            </h2>
            <p className="mb-4">
              If you have any questions, concerns, or requests regarding
              this Privacy Policy or our data practices, please contact us:
            </p>
            <ul className="mb-6 list-disc space-y-2 pl-5">
              <li>
                <a
                href="mailto:support@oneclickcredentials.com"
                className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3"
                >
                support@oneclickcredentials.com
                </a>
              </li>
              <li>+63 (XXX) XXX-XXXX</li>
              <li>OneClick Credentials, [Address]</li>
            </ul>
            <div className="rounded-lg border bg-muted/50 p-4">
              <h3 className="mb-2 font-semibold text-foreground">
                Complaints with the National Privacy Commission
              </h3>
              <p className="text-sm text-muted-foreground">
                If you believe your rights under RA 10173 have been
                violated, you may file a complaint with the National Privacy
                Commission (NPC). Visit{" "}
                <a
                  href="https://privacy.gov.ph"
                  target="_blank"
                  rel="noopener"
                  className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3"
                >
                  privacy.gov.ph
                </a>{" "}
                or contact the NPC at{" "}
                <strong>
                  <a
                    href="mailto:complaints@privacy.gov.ph"
                    className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3"
                  >
                    complaints@privacy.gov.ph
                  </a>
                </strong>.
              </p>
            </div>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t">
          <div className="flex flex-col sm:flex-row flex-wrap gap-4 justify-center">
            <Button variant="outline" asChild>
              <Link href={`${basePath}/data-protection`}>Data Protection Policy</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`${basePath}/terms-of-service`}>Terms of Service</Link>
            </Button>
            <Button asChild>
              <Link href={basePath || "/"}>{backLabel}</Link>
            </Button>
          </div>
        </div>
      </article>
    </div>
  );
}
