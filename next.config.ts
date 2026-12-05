import type { NextConfig } from "next";
import path from "path";

// Vercel reserves the TZ environment variable and runs the build in UTC.
// Pickup dates are stored as Manila-local midnight, so pin the build process
// too; the server runtime is pinned in src/instrumentation.ts.
process.env.TZ = "Asia/Manila";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
