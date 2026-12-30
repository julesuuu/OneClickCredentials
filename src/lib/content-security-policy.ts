import { photoProvider } from "./photo-provider";

export function contentSecurityPolicy(development: boolean) {
  const legacy = photoProvider() === "uploadthing";
  // Prerendered Next.js pages and next-themes embed inline bootstrap scripts.
  // A per-request nonce would require dynamic rendering for those documents.
  const devScripts = development
    ? " 'unsafe-eval' https://va.vercel-scripts.com"
    : "";
  const devConnections = development
    ? " ws://localhost:* ws://127.0.0.1:*"
    : "";

  return [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    `script-src 'self' 'unsafe-inline'${devScripts}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    `img-src 'self' data: blob: https://lh3.googleusercontent.com${legacy ? " https://*.ufs.sh" : ""}`,
    `connect-src 'self'${legacy ? " https://*.ingest.uploadthing.com" : ""}${devConnections}`,
    // The local checkout POST responds with a 303 to the hosted payment page.
    "form-action 'self' https://checkout.xendit.co",
  ].join("; ");
}
