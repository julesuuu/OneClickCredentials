import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

export default function setup(project: TestProject) {
  const { connection, cleanup } = startTestDatabase();
  try {
    project.provide('testDatabaseUrl', connection);
    return cleanup;
  } catch (error) {
    cleanup();
    throw error;
  }
}

export function startTestDatabase() {
  const root = mkdtempSync(join(tmpdir(), "occ-db-"));
  const data = join(root, "data");
  const pg = (command: string, args: string[]) =>
    execFileSync(join(process.env.PG_BIN ?? "", command), args, { stdio: "inherit" });

  function cleanup() {
    process.off('exit', cleanup);
    // A signal can interrupt pg_ctl after it starts the server.
    if (existsSync(join(data, 'postmaster.pid'))) {
      pg('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    }
    rmSync(root, { recursive: true, force: true });
  }

  process.once('exit', cleanup);
  try {
    pg("initdb", ["-D", data, "-U", "occ", "-A", "trust", "-E", "UTF8", "--locale=C"]);
    // Only the current OS user can access the socket in mkdtemp's private directory.
    appendFileSync(
      join(data, "postgresql.conf"),
      `\nlisten_addresses = ''\nport = 5432\nunix_socket_directories = '${root.replaceAll("'", "''")}'\n`,
    );
    pg("pg_ctl", ["-D", data, "-l", join(root, "postgres.log"), "-w", "start"]);

    const url = new URL("postgresql://occ@localhost:5432/postgres");
    url.searchParams.set("host", root);
    const connection = url.href;
    execFileSync("prisma", ["migrate", "deploy"], {
      env: {
        ...process.env,
        VERCEL_ENV: undefined,
        DATABASE_MODE: undefined,
        DATABASE_TARGET: "testing",
        DIRECT_URL: connection,
        PG_DATABASE_URL: connection,
      },
      stdio: "inherit",
    });
    return { connection, root, cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}
