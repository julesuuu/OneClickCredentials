import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    env: {
      XENDIT_SECRET_KEY: "xnd_development_test",
      PROFILE_PHOTO_PROVIDER: "uploadthing",
      CLOUDINARY_URL: "",
    },
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
