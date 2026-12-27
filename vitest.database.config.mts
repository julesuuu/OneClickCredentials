import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/database/**/*.test.ts"],
    globalSetup: ["./tests/database/postgres.ts"],
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
