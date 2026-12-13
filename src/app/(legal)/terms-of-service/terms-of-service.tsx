import Link from "next/link";
import { Button } from "@/components/ui/button";

export function TermsOfService({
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
            Terms of Service
          </h1>
          <p className="mt-3 text-muted-foreground">
            Last updated: March 2026
          </p>
        </div>

        <div className="space-y-10">
          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Agreement to Terms
            </h2>
            <p>
              By accessing and using OneClick Credentials, you accept and agree
              to be bound by the terms and provisions of this agreement. If you
              do not agree to these Terms of Service, you should not use our
              platform to request academic credentials and documents.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Description of Service
            </h2>
            <p className="mb-4">
              OneClick Credentials is an online platform that allows
              students and alumni to request academic documents from
              educational institutions. Our service includes:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Online submission of document requests</li>
              <li>
                Hybrid payment options (online via Xendit or cash on
                pickup)
              </li>
              <li>Real-time request status tracking</li>
              <li>Scheduled pickup at a designated time</li>
              <li>Email notifications for request updates</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              User Eligibility
            </h2>
            <p className="mb-4">
              To use our service, you must:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Be currently enrolled to our institution</li>
              <li>Be at least 18 years of age</li>
              <li>
                Provide accurate and complete information during
                registration and request submission
              </li>
              <li>
                Maintain the security of your account credentials
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Document Request Terms
            </h2>
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Request Processing
                </h3>
                <p>
                  Document requests are processed within 5-7 business days
                  from the date of confirmation. Processing times may vary
                  depending on the type of document requested and the policies
                  of the issuing institution.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Payment
                </h3>
                <p>
                  All document fees must be paid at the time of request
                  submission. We accept payments via Xendit (GCash, Maya, or
                  QR Ph) or cash on pickup. Additional fees may apply for
                  expedited processing.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Document Pickup
                </h3>
                <p>
                  Requested documents must be picked up within 30 days from
                  the notification date. Unclaimed documents may be returned
                  to the institution. A valid identification is required for
                  pickup.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Cancellations and Refunds
                </h3>
                <p>
                  Requests may be cancelled before processing begins. Refunds
                  are subject to the refund policy of the respective
                  educational institution. Contact support for cancellation
                  requests.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              User Obligations
            </h2>
            <p className="mb-4">
              When using our platform, you agree NOT to:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Submit false or fraudulent information</li>
              <li>
                Request documents for unauthorized third parties
              </li>
              <li>
                Use the service for any illegal or unauthorized purpose
              </li>
              <li>
                Attempt to gain unauthorized access to our systems
              </li>
              <li>
                Post or transmit harmful code, viruses, or malware
              </li>
              <li>Harass, abuse, or harm other users</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Intellectual Property
            </h2>
            <p>
              The OneClick Credentials platform, including its design,
              logos, content, and functionality, is protected by
              intellectual property rights. You may not reproduce,
              distribute, modify, or create derivative works from our
              platform without express written permission.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Disclaimer of Warranties
            </h2>
            <p className="mb-4">
              Our service is provided &quot;as is&quot; and &quot;as
              available&quot; without warranties of any kind, either express
              or implied, including but not limited to:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Warranties of merchantability</li>
              <li>Fitness for a particular purpose</li>
              <li>Non-infringement</li>
            </ul>
            <p className="mt-4">
              We do not guarantee that the service will be uninterrupted,
              timely, secure, or error-free.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Limitation of Liability
            </h2>
            <p>
              OneClick Credentials shall not be liable for any indirect,
              incidental, special, consequential, or punitive damages
              resulting from your use of or inability to use the service.
              This includes damages for errors, omissions, interruptions,
              deletion of files, defects, delays in operation, or any
              failure of performance.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Indemnification
            </h2>
            <p>
              You agree to indemnify, defend, and hold harmless OneClick
              Credentials and its officers, directors, employees, and agents
              from any claims, damages, losses, liabilities, costs, or
              expenses arising out of your use of the service or violation
              of these Terms of Service.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Termination
            </h2>
            <p className="mb-4">
              We reserve the right to terminate or suspend your account and
              access to the service at our sole discretion, without notice,
              for:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Violation of these Terms of Service</li>
              <li>Fraudulent or illegal activity</li>
              <li>Non-payment of applicable fees</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Governing Law
            </h2>
            <p>
              These Terms of Service shall be governed by and construed in
              accordance with the laws of the Philippines. Any disputes
              arising from these terms shall be resolved in the courts of
              the Philippines.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Changes to Terms
            </h2>
            <p>
              We may update these Terms of Service from time to time. We
              will notify you of any material changes by posting the new
              terms on this page. Your continued use of the service after
              such changes constitutes acceptance of the new terms.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Contact Information
            </h2>
            <p className="mb-4">
              If you have any questions about these Terms of Service, please
              contact us:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Email:{" "}
                <a
                href="mailto:support@oneclickcredentials.com"
                className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-3"
                >
                support@oneclickcredentials.com
                </a>
              </li>
              <li>Phone: +63 (XXX) XXX-XXXX</li>
            </ul>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t">
          <div className="flex flex-col sm:flex-row flex-wrap gap-4 justify-center">
            <Button variant="outline" asChild>
              <Link href={`${basePath}/privacy-policy`}>Privacy Policy</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`${basePath}/data-protection`}>Data Protection</Link>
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
