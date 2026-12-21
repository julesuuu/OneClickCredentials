import { config } from "zod/v4/core";

// Run before client schemas are constructed. Zod otherwise probes Function(),
// which triggers a CSP violation even though it catches the exception.
if (typeof window !== "undefined") config({ jitless: true });
