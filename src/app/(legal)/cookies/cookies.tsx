export function CookiePolicy({
  basePath = "",
}: {
  basePath?: "" | "/dashboard" | "/admin";
}) {
  const embedded = basePath !== "";
  return (
    <div className={embedded ? "py-4" : "min-h-screen bg-background px-4 py-12"}>
      <article className="mx-auto max-w-2xl leading-relaxed text-foreground/80 wrap-anywhere">
        <div className="mb-10 border-b pb-8">
          <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Cookie Policy
          </h1>
          <p className="mt-3 text-muted-foreground">
            Last updated: December 2026
          </p>
        </div>

        <div className="space-y-10">
          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Overview
            </h2>
            <p>
              This Cookie Policy explains how OneClick Credentials uses
              cookies and similar technologies on our platform. Cookies are
              small text files stored on your device by your browser. They
              help us keep you signed in, remember your preferences, and
              understand how our platform is used. This policy should be
              read together with our Privacy Policy and Data Protection
              Policy.
            </p>
            <p className="mt-4">
              We only set cookies that are strictly necessary for the
              platform to work, plus a small number of functional cookies
              that remember choices you make. We do not use advertising,
              marketing, or cross-site tracking cookies, and we do not sell
              information collected through cookies.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Cookies We Use
            </h2>
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Strictly Necessary Cookies
                </h3>
                <p className="mb-4">
                  These cookies are essential for the platform to function.
                  Without them, you cannot sign in or use authenticated
                  features such as submitting and tracking document
                  requests.
                </p>
                <ul className="list-disc space-y-3 pl-5">
                  <li>
                    <strong>Authentication session</strong> (
                    <code>better-auth.session_token</code>, prefixed with{" "}
                    <code>__Secure-</code> in production) - Keeps you signed
                    in to your account and identifies your session. Sessions
                    expire after 1 hour of inactivity and are refreshed
                    while you use the platform.
                  </li>
                  <li>
                    <strong>Session cache</strong> (
                    <code>better-auth.session_data</code>) - A short-lived,
                    signed cache of your session used to verify that you are
                    signed in without querying the database on every
                    request. It lasts up to 5 minutes.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-2">
                  Functional Cookies
                </h3>
                <p className="mb-4">
                  These cookies remember preferences you set so the platform
                  works the way you left it. They do not identify you for
                  advertising purposes.
                </p>
                <ul className="list-disc space-y-3 pl-5">
                  <li>
                    <strong>Sidebar state</strong> (
                    <code>sidebar_state</code>) - Remembers whether the
                    dashboard sidebar is expanded or collapsed. Stored for
                    7 days.
                  </li>
                  <li>
                    <strong>Help language</strong>{" "}
                    (<code>help-language</code>) - Remembers the language
                    (English or Filipino) you selected in the Help Center.
                    Stored for 1 year.
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Third-Party Services
            </h2>
            <p className="mb-4">
              Some services we rely on may set their own cookies when you
              interact with them. These are governed by the third
              party&apos;s own policies, not this one:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Payment processing (Xendit)</strong> - When you are
                redirected to complete a payment, Xendit processes your
                payment on its own pages and may set cookies there.
              </li>
              <li>
                <strong>Sign-in with Google</strong> - When you sign in
                using your Google account, Google may set cookies on its
                own pages during authentication.
              </li>
              <li>
                <strong>Hosting and analytics (Vercel)</strong> - We use
                Vercel to host the platform and measure aggregate usage and
                performance so we can improve the service.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Managing Cookies
            </h2>
            <p className="mb-4">
              You can control and delete cookies at any time through your
              browser settings. Please note:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Blocking strictly necessary cookies will sign you out and
                prevent you from using features that require an account.
              </li>
              <li>
                Blocking functional cookies resets the related preference
                (for example, your sidebar layout or Help Center language)
                to its default on your next visit.
              </li>
              <li>
                Signing out clears your authentication session cookies.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Changes to This Policy
            </h2>
            <p>
              We may update this Cookie Policy from time to time to reflect
              changes in the cookies we use or for legal and regulatory
              reasons. When we make material changes, we will post the
              updated policy on this page and update the &quot;Last
              updated&quot; date.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-foreground">
              Contact Us
            </h2>
            <p className="mb-4">
              If you have any questions about this Cookie Policy or how we
              use cookies, please contact us:
            </p>
            <ul className="list-disc space-y-2 pl-5">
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
          </section>
        </div>
      </article>
    </div>
  );
}
