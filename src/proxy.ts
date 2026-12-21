import { NextResponse, type NextRequest } from 'next/server';
import { resolveAuthDestination } from '@/lib/auth-guards';

// Only session-bearing requests need a lookup. The cookie is a routing hint;
// the existing guard still checks the persisted session and effective role.
export const config = {
  matcher: [
    {
      source: '/:page(privacy-policy|terms-of-service|cookies|data-protection)?',
      has: [{ type: 'cookie', key: '__Secure-better-auth.session_token' }],
    },
    {
      source: '/:page(privacy-policy|terms-of-service|cookies|data-protection)?',
      has: [{ type: 'cookie', key: 'better-auth.session_token' }],
    },
  ],
};

export async function proxy(request: NextRequest) {
  const home = await resolveAuthDestination(request.headers);
  const { pathname } = request.nextUrl;
  if (!home || (pathname !== '/' && home !== '/dashboard' && home !== '/admin')) {
    return NextResponse.next();
  }

  const target = pathname === '/' ? home : home + pathname;
  return NextResponse.redirect(new URL(target, request.url), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
