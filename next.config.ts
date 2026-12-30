import type { NextConfig } from "next";
import path from "path";
import { contentSecurityPolicy } from "./src/lib/content-security-policy";
import { photoProvider } from "./src/lib/photo-provider";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_PREVIEW_AUTH: String(process.env.VERCEL_ENV === "preview"),
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Content-Security-Policy",
          value: contentSecurityPolicy(process.env.NODE_ENV === "development"),
        },
      ],
    }];
  },
  images: {
    qualities: [75, 90],
    remotePatterns: photoProvider() === "uploadthing"
      ? [{ protocol: "https", hostname: "*.ufs.sh" }]
      : [],
  },
  async redirects() {
    return [
      {
        source: "/dashboard/applications",
        destination: "/dashboard/requests/new",
        permanent: true,
      },
      {
        source: "/dashboard/applications/:segment",
        destination: "/dashboard/requests/:segment",
        permanent: true,
      },
    ];
  },
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
