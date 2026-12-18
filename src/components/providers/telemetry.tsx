"use client";

import dynamic from "next/dynamic";

// Telemetry has no server-rendered UI. Load it after hydration to keep its
// route-aware Suspense boundaries out of the streamed root document.
const SpeedInsights = dynamic(
  () => import("@vercel/speed-insights/next").then((module) => module.SpeedInsights),
  { ssr: false },
);
const Analytics = dynamic(
  () => import("@vercel/analytics/next").then((module) => module.Analytics),
  { ssr: false },
);

export function Telemetry() {
  return (
    <>
      <SpeedInsights />
      <Analytics />
    </>
  );
}
