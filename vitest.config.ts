import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Booking rules assume Manila-local dates; keep tests deterministic on
    // CI hosts that default to UTC.
    env: { TZ: "Asia/Manila" },
  },
});
