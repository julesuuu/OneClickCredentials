import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { appendFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { Pool } from 'pg';
import { startTestDatabase } from '../database/postgres';

// Browser request interception cannot see fetch calls made by Server Actions.
function stubProviders(origin: string, root: string) {
  const localFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    if (url.href === `${origin}/mail/emails`) {
      const { to, subject } = await new Request(input, init).json();
      appendFileSync(join(root, 'receipts.jsonl'), JSON.stringify({ to, subject }) + '\n');
      return Response.json({ id: randomUUID() });
    }
    if (url.href === 'https://api.xendit.co/sessions') {
      const { reference_id, amount, currency } = await new Request(input, init).json();
      return Response.json({
        reference_id,
        amount,
        currency,
        payment_session_id: `test-${reference_id}`,
        payment_link_url: `https://checkout.example.test/${reference_id}`,
        payment_id: null,
        status: 'ACTIVE',
      });
    }
    if (url.origin !== origin) throw new Error(`Unexpected server fetch: ${url.origin}`);
    return localFetch(input, init);
  };
}

async function start() {
  // Playwright can stop the server before migrations finish.
  process.once('SIGTERM', () => process.exit(0));
  process.once('SIGINT', () => process.exit(0));
  const { root, connection } = startTestDatabase();

  const pool = new Pool({ connectionString: connection });
  await pool.query(`
    INSERT INTO "documentType" (id, name, price, "updatedAt") VALUES
      ('certificate', 'Certificate of Enrollment', 150, NOW()),
      ('transcript', 'Transcript of Records', 300, NOW()),
      ('large', 'Certified archive', 110000, NOW())
  `);
  await pool.end();

  const hostname = '127.0.0.1';
  const server = createServer();
  server.listen(0, hostname);
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing local port');
  const origin = `http://${hostname}:${address.port}`;
  const secret = randomBytes(32).toString('hex');
  delete process.env.VERCEL_ENV;
  Object.assign(process.env, {
    NODE_ENV: 'development',
    NEXT_TELEMETRY_DISABLED: '1',
    DATABASE_TARGET: 'testing',
    DATABASE_MODE: 'postgres',
    PG_DATABASE_URL: connection,
    DIRECT_URL: connection,
    BETTER_AUTH_SECRET: secret,
    BETTER_AUTH_URL: origin,
    NEXT_PUBLIC_BASE_URL: origin,
    RESEND_BASE_URL: `${origin}/mail`,
    RESEND_API_KEY: 're_browser_test',
    EMAIL_SENDER_ADDRESS: 'registrar@example.test',
    EMAIL_TRANSACTIONAL_DOMAIN: 'example.test',
    XENDIT_SECRET_KEY: 'xnd_development_test',
    GOOGLE_CLIENT_ID: 'browser-test',
    GOOGLE_CLIENT_SECRET: 'browser-test',
  });
  stubProviders(origin, root);

  const { default: next } = await import('next');
  const app = next({ dev: true, hostname, port: address.port, httpServer: server });
  await app.prepare();
  server.on('request', app.getRequestHandler());
  writeFileSync(join(root, 'receipts.jsonl'), '');
  writeFileSync(join(root, 'browser.json'), JSON.stringify({ connection, origin, secret }));
  console.log(`Student test server ready: ${root}`);
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
