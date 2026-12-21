import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch as matches } from 'next/experimental/testing/server';
import { expect, it, vi } from 'vitest';
import { resolveAuthDestination } from '@/lib/auth-guards';
import { config, proxy } from './proxy';

vi.mock('@/lib/auth-guards', () => ({ resolveAuthDestination: vi.fn() }));

const origin = 'https://example.org';

it.each(['/', '/cookies', '/privacy-policy', '/terms-of-service', '/data-protection'])(
  'only checks sessions on %s when a token is present',
  (url) => {
    expect(matches({ config, url })).toBe(false);
    for (const prefix of ['', '__Secure-']) {
      const cookies = { [`${prefix}better-auth.session_token`]: 'test' };
      expect(matches({ config, url, cookies })).toBe(true);
      expect(matches({ config, url: '/admin', cookies })).toBe(false);
    }
  },
);

it.each([
  ['/', '/superadmin', '/superadmin'],
  ['/', '/auth/sign-in', '/auth/sign-in'],
  ['/privacy-policy', '/admin', '/admin/privacy-policy'],
  ['/terms-of-service', '/dashboard', '/dashboard/terms-of-service'],
  ['/cookies', '/superadmin', null],
  ['/data-protection', '/auth/sign-in', null],
  ['/', null, null],
] as const)('routes %s for destination %s', async (path, home, target) => {
  vi.mocked(resolveAuthDestination).mockResolvedValueOnce(home);
  const request = new NextRequest(origin + path + '?extra=1', {
    headers: { cookie: '__Secure-better-auth.session_token=test' },
  });
  const response = await proxy(request);
  expect(resolveAuthDestination).toHaveBeenCalledWith(request.headers);
  expect(response.headers.get('location')).toBe(target ? origin + target : null);
  if (target) expect(response.headers.get('cache-control')).toContain('no-store');
});
