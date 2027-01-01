const USAGE =
  "Usage: npm run bootstrap:superadmin -- --email someone@example.com";

/**
 * Parses `--email <value>` / `--email=<value>` only. Returns null for any
 * missing, blank, duplicated, or unknown argument so the CLI can fail with
 * usage and a nonzero exit code instead of guessing.
 */
function parseEmailArg(argv: string[]): string | null {
  let email: string | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === "--email") {
      const value = argv[i + 1];
      if (email !== null || !value || value.startsWith("-")) return null;
      email = value;
      i += 1;
      continue;
    }

    if (arg.startsWith("--email=")) {
      const value = arg.slice("--email=".length);
      if (email !== null || !value.trim()) return null;
      email = value;
      continue;
    }

    return null;
  }

  return email?.trim() ? email : null;
}

async function main(): Promise<void> {
  // Parse before importing the Prisma-backed bootstrap module: importing it
  // constructs the Prisma client, which requires PG_DATABASE_URL to be set.
  // Usage failures must report usage regardless of environment.
  const email = parseEmailArg(process.argv.slice(2));
  if (!email) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const [{ BootstrapSuperadminError, bootstrapSuperadmin }, prismaModule] =
    await Promise.all([
      import("../src/lib/bootstrap-superadmin"),
      import("../src/lib/prisma"),
    ]);

  try {
    const outcome = await bootstrapSuperadmin(email);
    console.log(outcome);
  } catch (error) {
    if (error instanceof BootstrapSuperadminError) {
      console.error(`refused: ${error.message}`);
    } else {
      // Unexpected failures (e.g. database errors) may embed connection
      // details in their message; print only a safe generic refusal.
      console.error("refused: bootstrap failed");
    }
    process.exitCode = 1;
  } finally {
    await prismaModule.default.$disconnect();
  }
}

main().catch(() => {
  console.error("refused: bootstrap failed");
  process.exitCode = 1;
});
