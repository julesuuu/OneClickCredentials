import Link from "next/link";
import { Button } from "@/components/ui/button";

export function DataProtection({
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
            Data Protection Policy
          </h1>
          <p className="mt-3 text-muted-foreground">
            Last updated: March 2026
          </p>
        </div>

        <div className="space-y-10">
          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Introduction
            </h2>
            <p>
              OneClick Credentials is committed to protecting your personal
              information and your right to privacy. This Data Protection Policy
              explains the technical and organizational measures we implement to
              safeguard your data in compliance with the{" "}
              <strong>Data Privacy Act of 2012 (Republic Act No. 10173)</strong>{" "}
              of the Philippines, specifically{" "}
              <strong>Section 20 (Security of Personal Information)</strong> and{" "}
              <strong>Section 21 (Principle of Accountability)</strong>.
            </p>
            <p className="mt-4">
              As a Personal Information Controller (PIC) registered with the
              National Privacy Commission (NPC), we are committed to ensuring
              the confidentiality, integrity, and security of your personal
              information.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Information We Collect
            </h2>
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Personal Information
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Full name</li>
                  <li>Email address</li>
                  <li>Phone number</li>
                  <li>Student ID number</li>
                  <li>Date of birth</li>
                  <li>Current address</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Academic Information
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Enrollment history</li>
                  <li>Program/course information</li>
                  <li>Academic records and grades</li>
                  <li>Requested document types</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Payment Information
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    Payment method details (processed securely via Xendit)
                  </li>
                  <li>Transaction history</li>
                  <li>Billing address (for payment verification)</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Technical Data
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>IP address</li>
                  <li>Browser type and version</li>
                  <li>Device information</li>
                  <li>Cookies and usage data</li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              How We Use Your Information
            </h2>
            <ul className="list-disc space-y-3 pl-5">
              <li>To process and fulfill your document requests</li>
              <li>
                To communicate with you about your request status
              </li>
              <li>To send email notifications</li>
              <li>To process payments securely</li>
              <li>To maintain your student profile</li>
              <li>To improve our services and user experience</li>
              <li>To comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Data Sharing & Disclosure
            </h2>
            <div className="space-y-6">
              <p>
                We may share your information with the following parties:
              </p>
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    School Registrar
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Your academic information is shared with the school
                    registrar to process and verify document requests.
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    Payment Processors
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Payment data is processed securely by Xendit. We do not
                    store your complete payment details.
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    Service Providers
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Third-party vendors who help us operate our platform
                    (hosting, email delivery, SMS services).
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    Legal Requirements
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    When required by law or to protect our rights, safety, or
                    property.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Data Security (RA 10173 Sec. 20)
            </h2>
            <p className="mb-4">
              In compliance with Section 20 of the Data Privacy Act of 2012,
              we implement reasonable and appropriate organizational,
              physical, and technical measures to protect personal
              information against accidental or unlawful destruction,
              alteration, disclosure, as well as against any other unlawful
              processing.
            </p>
            <ul className="list-disc space-y-3 pl-5">
              <li>
                <strong>Encryption</strong> - SSL/TLS encryption for data
                in transit; encrypted storage for sensitive data at rest
              </li>
              <li>
                <strong>Access Controls</strong> - Role-based access
                control (RBAC) with need-to-know principle
              </li>
              <li>
                <strong>Secure Infrastructure</strong> - Firewalls,
                intrusion detection/prevention systems (IDS/IPS)
              </li>
              <li>
                <strong>Vulnerability Management</strong> - Regular
                security assessments, penetration testing, and patch
                management
              </li>
              <li>
                <strong>Employee Confidentiality</strong> - All employees
                sign confidentiality agreements; mandatory data privacy
                training
              </li>
              <li>
                <strong>Secure Development</strong> - Secure coding
                practices and code review processes
              </li>
              <li>
                <strong>PCI-DSS Compliance</strong> - Secure payment
                processing via Xendit (PCI-DSS Level 1 compliant)
              </li>
              <li>
                <strong>Backup & Disaster Recovery</strong> - Regular
                automated backups with tested restore procedures
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Data Breach Notification (RA 10173 Sec. 20(f))
            </h2>
            <p className="mb-4">
              In compliance with Section 20(f) of the Data Privacy Act of
              2012, we have established procedures for handling personal
              data breaches:
            </p>
            <ol className="list-decimal space-y-3 pl-5 marker:text-muted-foreground">
              <li>
                <strong>Detection & Assessment</strong> - We monitor for
                security incidents and assess potential breaches promptly
              </li>
              <li>
                <strong>NPC Notification</strong> - We will notify the
                National Privacy Commission within 72 hours of discovering
                a breach
              </li>
              <li>
                <strong>Data Subject Notification</strong> - Affected
                individuals will be notified without undue delay when the
                breach is likely to result in serious harm
              </li>
              <li>
                <strong>Remediation</strong> - We will take immediate
                action to mitigate the breach and prevent future incidents
              </li>
            </ol>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Accountability (RA 10173 Sec. 21)
            </h2>
            <p className="mb-4">
              In compliance with Section 21 of the Data Privacy Act of 2012:
            </p>
            <ul className="list-disc space-y-3 pl-5">
              <li>
                We are accountable for personal information under our
                control or custody, including information transferred to
                third parties for processing
              </li>
              <li>
                We use contractual means to ensure third-party processors
                provide comparable protection
              </li>
              <li>
                We have designated a Data Protection Officer (DPO)
                responsible for compliance
              </li>
              <li>
                Our privacy practices are documented and subject to
                regular review
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Your Rights
            </h2>
            <p className="mb-4">
              Under applicable data protection laws, you have the following
              rights:
            </p>
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Access
                </h3>
                <p className="text-sm text-muted-foreground">
                  You can request a copy of the personal data we hold about
                  you.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Correction
                </h3>
                <p className="text-sm text-muted-foreground">
                  You can request correction of inaccurate personal data.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Deletion
                </h3>
                <p className="text-sm text-muted-foreground">
                  You can request deletion of your personal data (subject to
                  legal requirements).
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Right to Data Portability
                </h3>
                <p className="text-sm text-muted-foreground">
                  You can request your data in a structured,
                  machine-readable format.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Data Retention
            </h2>
            <p>
              We retain your personal information only for as long as
              necessary to fulfill the purposes for which we collected it,
              including for the purposes of satisfying any legal,
              accounting, or reporting requirements. After this period, your
              data will be securely deleted.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">Cookies</h2>
            <p>
              We use cookies and similar tracking technologies to enhance
              your experience on our platform. You can control cookies
              through your browser settings. Disabling cookies may affect
              the functionality of our service.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Children&apos;s Privacy
            </h2>
            <p>
              Our service is intended for students and alumni of educational
              institutions. We do not knowingly collect personal information
              from children under 13 years of age. If you believe we have
              collected information from a child under 13, please contact us
              immediately.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Changes to This Policy
            </h2>
            <p>
              We may update this Data Protection Policy from time to time.
              We will notify you of any changes by posting the new policy on
              this page and updating the &quot;Last updated&quot; date. You
              are advised to review this policy periodically for any
              changes.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Contact Us & Data Protection Officer
            </h2>
            <p className="mb-4">
              If you have any questions or concerns about this Data
              Protection Policy or our data practices, please contact our
              Data Protection Officer (DPO):
            </p>
            <ul className="mb-6 list-disc space-y-2 pl-5">
              <li>
                <a
                href="mailto:dpo@oneclickcredentials.com"
                className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3"
                >
                dpo@oneclickcredentials.com
                </a>
              </li>
              <li>+63 (XXX) XXX-XXXX</li>
              <li>OneClick Credentials, [Address]</li>
            </ul>
            <div className="rounded-lg border bg-muted/50 p-4">
              <h3 className="mb-2 font-semibold text-foreground">
                National Privacy Commission
              </h3>
              <p className="text-sm text-muted-foreground">
                For complaints regarding potential data privacy violations,
                you may also contact the NPC:
                <br />
                <strong>Website:</strong>{" "}
                <a
                  href="https://privacy.gov.ph"
                  target="_blank"
                  rel="noopener"
                  className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3"
                >
                  privacy.gov.ph
                </a>
                <br />
                <strong>Email:</strong>{" "}
                <a
                  href="mailto:complaints@privacy.gov.ph"
                  className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3"
                >
                  complaints@privacy.gov.ph
                </a>
                <br />
                <strong>Hotline:</strong> (02) 8-234-4567
              </p>
            </div>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t">
          <div className="flex flex-col sm:flex-row flex-wrap gap-4 justify-center">
            <Button variant="outline" asChild>
              <Link href={`${basePath}/privacy-policy`}>Privacy Policy</Link>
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
