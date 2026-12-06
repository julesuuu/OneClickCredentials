import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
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
